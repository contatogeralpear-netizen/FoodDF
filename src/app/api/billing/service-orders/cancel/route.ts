import { isUuid, readJson } from '@/lib/server/billing';
import { checkOrigin, jsonError, rateLimit } from '@/lib/server/http';
import { masterFromRequest } from '@/lib/server/master-auth';
import { MercadoPagoError, canUseMercadoPago, refundPayment } from '@/lib/server/mercadopago';
import { database } from '@/lib/server/supabase';

export const runtime = 'nodejs';

type OrderInfo = {
  id: string;
  offer_kind: 'service' | 'plan';
  status: string;
  purchase: { id: string; amount: number; status: string; mp_payment_id: string | null } | null;
} | null;

/**
 * Master marca um serviço pago como CANCELADO: estorna o pagamento no Mercado Pago e só então
 * cancela o pedido (o botão do restaurante volta para "ADQUIRIR"). Sem pagamento online, só cancela.
 */
export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  if (!process.env.SUPABASE_SECRET_KEY) return jsonError('Indisponível no momento.', 503);
  const body = await readJson(request);
  const orderId = String(body?.orderId || '');
  if (!isUuid(orderId)) return jsonError('Pedido inválido.');
  try {
    if (!(await rateLimit(request, 'service-order-cancel', 10))) return jsonError('Muitas tentativas. Aguarde um minuto.', 429);
    const master = await masterFromRequest(request);
    if (!master) return jsonError('Acesso permitido só para a conta master.', 401);

    const db = database(true);
    const info = await db.rpc('fooddf_billing_service_order_info', { p_order_id: orderId });
    if (info.error) throw info.error;
    const order = info.data as OrderInfo;
    if (!order || order.offer_kind !== 'service' || (order.status !== 'requested' && order.status !== 'active')) {
      return jsonError('Este pedido já foi concluído ou cancelado.', 409);
    }

    let refunded = false;
    const purchase = order.purchase;
    if (purchase && purchase.status === 'approved' && purchase.amount > 0 && purchase.mp_payment_id) {
      if (!canUseMercadoPago()) return jsonError('Estorno indisponível: Mercado Pago não configurado.', 503);
      try {
        const refund = await refundPayment(purchase.mp_payment_id);
        if (refund.status === 'rejected') return jsonError('O Mercado Pago recusou o estorno. Confira o pagamento no painel do Mercado Pago.', 502);
        refunded = true;
      } catch (error) {
        const status = error instanceof MercadoPagoError ? error.status : 0;
        const message =
          status === 400
            ? 'O Mercado Pago não aceitou o estorno (pagamento já estornado, fora do prazo ou sem saldo disponível). Confira no painel do Mercado Pago.'
            : 'Não foi possível falar com o Mercado Pago agora. O pedido não foi cancelado; tente de novo.';
        return jsonError(message, 502);
      }
    }

    const cancelled = await db.rpc('fooddf_billing_cancel_service_order', { p_order_id: orderId });
    if (cancelled.error) throw cancelled.error;
    return Response.json({ ok: true, refunded }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return jsonError('Não foi possível cancelar agora. Tente novamente.', 502);
  }
}
