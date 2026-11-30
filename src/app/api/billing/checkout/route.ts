import { OFFER_IDS, readJson, type Quote } from '@/lib/server/billing';
import { checkOrigin, jsonError, rateLimit } from '@/lib/server/http';
import { canUseMercadoPago, createPreapproval, createPreference } from '@/lib/server/mercadopago';
import { restaurantManagerFromRequest } from '@/lib/server/restaurant-auth';
import { database } from '@/lib/server/supabase';
import { siteOrigin } from '@/lib/seo';

export const runtime = 'nodejs';

// Cria a compra e devolve o link do Mercado Pago (pagamento avulso ou assinatura mensal).
export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  if (!process.env.SUPABASE_SECRET_KEY) return jsonError('Pagamentos indisponíveis no momento.', 503);
  const body = await readJson(request);
  const restaurantId = String(body?.restaurantId || '');
  const offerId = String(body?.offerId || '');
  const couponCode = String(body?.couponCode || '').slice(0, 30);
  const payerEmail = String(body?.payerEmail || '').trim().toLowerCase().slice(0, 200);
  if (!(OFFER_IDS as readonly string[]).includes(offerId)) return jsonError('Serviço ou plano inválido.');
  if (payerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)) return jsonError('Informe um e-mail válido da conta Mercado Pago.');

  try {
    if (!(await rateLimit(request, 'billing-checkout', 10))) return jsonError('Muitas tentativas. Aguarde um minuto.', 429);
    const auth = await restaurantManagerFromRequest(request, restaurantId);
    if (!auth) return jsonError('Entre na conta do restaurante para continuar.', 401);
    const db = database(true);

    const preview = await db.rpc('fooddf_billing_quote', { p_restaurant_id: restaurantId, p_offer_id: offerId, p_coupon_code: couponCode });
    if (preview.error) throw preview.error;
    const quote = preview.data as Quote;
    if (quote.error) return jsonError(quote.error, 400);
    if (quote.amount > 0 && !canUseMercadoPago()) {
      return Response.json({ error: 'Pagamento online ainda não configurado.', code: 'not_configured' }, { status: 503 });
    }

    const email = payerEmail || auth.user.email || '';
    const created = await db.rpc('fooddf_billing_create_purchase', {
      p_restaurant_id: restaurantId, p_offer_id: offerId, p_coupon_code: couponCode, p_payer_email: email, p_created_by: auth.user.id,
    });
    if (created.error) throw created.error;
    const purchase = created.data as Quote;
    if (purchase.error || !purchase.purchase_id) return jsonError(purchase.error || 'Não foi possível iniciar a compra.', 400);

    // Cupom de 100%: libera sem passar pelo Mercado Pago.
    if (purchase.amount === 0) {
      const free = await db.rpc('fooddf_billing_activate_free', { p_purchase_id: purchase.purchase_id });
      if (free.error) throw free.error;
      return Response.json({ free: true }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (purchase.offer_kind === 'service') {
      const preference = await createPreference({ purchaseId: purchase.purchase_id, title: purchase.title, amount: purchase.amount, payerEmail: email, siteUrl: siteOrigin });
      await db.rpc('fooddf_billing_set_refs', { p_purchase_id: purchase.purchase_id, p_preference_id: preference.id, p_preapproval_id: null });
      return Response.json({ url: preference.init_point }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (!email) return jsonError('Informe o e-mail da sua conta Mercado Pago para a assinatura.');
    const preapproval = await createPreapproval({ purchaseId: purchase.purchase_id, title: purchase.title, amount: purchase.amount, payerEmail: email, siteUrl: siteOrigin });
    await db.rpc('fooddf_billing_set_refs', { p_purchase_id: purchase.purchase_id, p_preference_id: null, p_preapproval_id: preapproval.id });
    return Response.json({ url: preapproval.init_point }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return jsonError('Não foi possível abrir o Mercado Pago agora. Tente novamente em instantes.', 502);
  }
}
