import { OFFER_IDS, readJson, type Quote } from '@/lib/server/billing';
import { checkOrigin, jsonError, rateLimit } from '@/lib/server/http';
import { restaurantManagerFromRequest } from '@/lib/server/restaurant-auth';
import { database } from '@/lib/server/supabase';

export const runtime = 'nodejs';

// Calcula o preço final (com cupom) antes de ir para o Mercado Pago.
export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  if (!process.env.SUPABASE_SECRET_KEY) return jsonError('Pagamentos indisponíveis no momento.', 503);
  const body = await readJson(request);
  const restaurantId = String(body?.restaurantId || '');
  const offerId = String(body?.offerId || '');
  const couponCode = String(body?.couponCode || '').slice(0, 30);
  if (!(OFFER_IDS as readonly string[]).includes(offerId)) return jsonError('Serviço ou plano inválido.');
  try {
    if (!(await rateLimit(request, 'billing-quote', 20))) return jsonError('Muitas tentativas. Aguarde um minuto.', 429);
    const auth = await restaurantManagerFromRequest(request, restaurantId);
    if (!auth) return jsonError('Entre na conta do restaurante para continuar.', 401);
    const { data, error } = await database(true).rpc('fooddf_billing_quote', { p_restaurant_id: restaurantId, p_offer_id: offerId, p_coupon_code: couponCode });
    if (error) throw error;
    const quote = data as Quote;
    if (quote.error) return jsonError(quote.error, 400);
    return Response.json(quote, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return jsonError('Não foi possível calcular o valor agora.', 503);
  }
}
