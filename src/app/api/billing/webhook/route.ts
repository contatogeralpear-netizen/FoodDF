import { isUuid, toCents } from '@/lib/server/billing';
import { MercadoPagoError, canUseMercadoPago, cancelPreapproval, getAuthorizedPayment, getPayment, getPreapproval, verifyWebhookSignature } from '@/lib/server/mercadopago';
import { database } from '@/lib/server/supabase';

export const runtime = 'nodejs';

const ok = () => Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });

// Notificações do Mercado Pago. Nada do corpo é confiado: o recurso é sempre consultado na API
// com o Access Token antes de alterar o banco.
export async function POST(request: Request) {
  const url = new URL(request.url);
  let body: { type?: string; action?: string; data?: { id?: string | number } } = {};
  try { body = JSON.parse((await request.text()).slice(0, 10000) || '{}'); } catch { body = {}; }
  const type = String(body.type || url.searchParams.get('type') || url.searchParams.get('topic') || '');
  const id = String(url.searchParams.get('data.id') || body.data?.id || url.searchParams.get('id') || '');

  const signature = verifyWebhookSignature(request, url.searchParams.get('data.id') || id || null);
  if (signature === false) {
    console.warn('[mp-webhook] assinatura inválida', { type });
    return Response.json({ error: 'assinatura inválida' }, { status: 401 });
  }
  console.info('[mp-webhook] recebido', { type, signed: signature === true });
  if (!id || !/^[A-Za-z0-9-]{1,64}$/.test(id) || !canUseMercadoPago() || !process.env.SUPABASE_SECRET_KEY) return ok();

  try {
    const db = database(true);
    if (type === 'payment') {
      const pay = await getPayment(id);
      const subscriptionId = pay.metadata?.preapproval_id || pay.point_of_interaction?.transaction_data?.subscription_id;
      if (subscriptionId) {
        await db.rpc('fooddf_billing_record_subscription_payment', {
          p_preapproval_id: subscriptionId, p_mp_payment_id: String(pay.id), p_mp_status: pay.status,
          p_amount: toCents(pay.transaction_amount), p_paid_at: pay.date_approved || null,
        });
      } else if (isUuid(pay.external_reference)) {
        const res = await db.rpc('fooddf_billing_apply_payment', {
          p_purchase_id: pay.external_reference, p_mp_payment_id: String(pay.id), p_mp_status: pay.status,
          p_amount: toCents(pay.transaction_amount), p_paid_at: pay.date_approved || null,
        });
        if (res.error) throw res.error;
      }
    } else if (type === 'subscription_preapproval' || type === 'preapproval') {
      const pre = await getPreapproval(id);
      const res = await db.rpc('fooddf_billing_apply_preapproval', {
        p_purchase_id: isUuid(pre.external_reference) ? pre.external_reference : null,
        p_preapproval_id: pre.id, p_mp_status: pre.status, p_next_payment: pre.next_payment_date || null,
      });
      if (res.error) throw res.error;
      // Troca de plano: cancela no Mercado Pago a assinatura antiga para não cobrar duas vezes.
      for (const old of ((res.data as { cancel?: string[] } | null)?.cancel || [])) {
        if (old && old !== pre.id) await cancelPreapproval(old).catch(() => undefined);
      }
    } else if (type === 'subscription_authorized_payment' || type === 'authorized_payment') {
      const charge = await getAuthorizedPayment(id);
      await db.rpc('fooddf_billing_record_subscription_payment', {
        p_preapproval_id: charge.preapproval_id, p_mp_payment_id: String(charge.payment?.id || `ap-${charge.id}`),
        p_mp_status: charge.payment?.status || charge.status, p_amount: toCents(charge.transaction_amount), p_paid_at: charge.debit_date || null,
      });
    }
    return ok();
  } catch (error) {
    // Recurso inexistente (ex.: "Simular notificação" do painel): nada a fazer, não pede reenvio.
    if (error instanceof MercadoPagoError && error.status === 404) {
      console.info('[mp-webhook] recurso inexistente no Mercado Pago, ignorado', { type });
      return ok();
    }
    console.error('[mp-webhook] falha ao processar', { type, error: error instanceof Error ? error.message : 'erro' });
    // 500 faz o Mercado Pago reenviar a notificação mais tarde.
    return Response.json({ error: 'falha temporária' }, { status: 500 });
  }
}
