import { readJson } from '@/lib/server/billing';
import { checkOrigin, jsonError, rateLimit } from '@/lib/server/http';
import { canUseMercadoPago, cancelPreapproval } from '@/lib/server/mercadopago';
import { restaurantManagerFromRequest } from '@/lib/server/restaurant-auth';
import { database } from '@/lib/server/supabase';

export const runtime = 'nodejs';

// Cancela a assinatura do plano: para a cobrança no Mercado Pago e volta ao plano padrão (10 itens),
// congelando os itens excedentes sem excluir nada.
export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  if (!process.env.SUPABASE_SECRET_KEY) return jsonError('Indisponível no momento.', 503);
  const body = await readJson(request);
  const restaurantId = String(body?.restaurantId || '');
  try {
    if (!(await rateLimit(request, 'billing-cancel', 5))) return jsonError('Muitas tentativas. Aguarde um minuto.', 429);
    const auth = await restaurantManagerFromRequest(request, restaurantId);
    if (!auth) return jsonError('Entre na conta do restaurante para continuar.', 401);
    const db = database(true);
    const subs = await db.rpc('fooddf_billing_active_subscriptions', { p_restaurant_id: restaurantId });
    if (subs.error) throw subs.error;
    const preapprovals = ((subs.data || []) as { preapproval_id: string | null }[]).map(s => s.preapproval_id).filter((id): id is string => Boolean(id));
    if (preapprovals.length && !canUseMercadoPago()) return jsonError('Cancelamento online indisponível. Fale com o suporte.', 503);
    // Primeiro para a cobrança no Mercado Pago; só depois libera o cancelamento local.
    for (const id of preapprovals) await cancelPreapproval(id);
    const cancelled = await db.rpc('fooddf_billing_cancel_plan', { p_restaurant_id: restaurantId });
    if (cancelled.error) throw cancelled.error;
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return jsonError('Não foi possível cancelar agora. Tente novamente ou fale com o suporte.', 502);
  }
}
