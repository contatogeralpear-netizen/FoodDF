import { z } from 'zod';
import { jsonError } from '@/lib/server/http';
import { INGREDIENT_LIMITS } from '@/lib/ingredients';
import { priceOrder, type OrderInput, type PricedProduct } from '@/lib/server/order-validation';
import {
  clearStaffCookie,
  guardWrite,
  newStaffToken,
  ok,
  readJson,
  readStaffToken,
  setStaffCookie,
  staffAvailable,
  staffFailure,
  staffRpc,
  StaffAuthError,
} from '@/lib/server/staff-auth';
import { tokenHash } from '@/lib/server/http';
import { periodRange, type ItemDetails, type Period } from '@/lib/staff';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const uuid = z.string().uuid();

const itemSchema = z
  .object({
    productId: z.string().regex(/^[a-z0-9-]{1,80}$/),
    quantity: z.number().int().min(1).max(50),
    extraIds: z.array(z.string().max(80)).max(20).optional(),
    ingredients: z.array(z.object({ id: z.string().min(1).max(80), quantity: z.number().int().min(0).max(INGREDIENT_LIMITS.maxQuantity) }).strict()).max(INGREDIENT_LIMITS.maxIngredients).optional(),
    pizza: z.object({ size: z.enum(['P', 'M', 'G', 'GG']), halfWith: z.string().regex(/^[a-z0-9-]{1,80}$/).optional() }).strict().optional(),
    notes: z.string().trim().max(300).default(''),
  })
  .strict();

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('login'), slug: z.string().regex(/^[a-z0-9-]{1,100}$/), code: z.string().max(40) }).strict(),
  z.object({ action: z.literal('logout') }).strict(),
  z.object({ action: z.literal('open'), tableId: uuid, guests: z.number().int().min(1).max(99) }).strict(),
  z.object({ action: z.literal('send'), tabId: uuid, requestId: uuid, items: z.array(itemSchema).min(1).max(40), notes: z.string().trim().max(1000).default('') }).strict(),
  z.object({ action: z.literal('cancel_item'), itemId: uuid, reason: z.string().trim().min(3).max(200) }).strict(),
  z.object({ action: z.literal('served'), ticketId: uuid }).strict(),
  z.object({ action: z.literal('seen'), ticketIds: z.array(uuid).min(1).max(50) }).strict(),
  z.object({ action: z.literal('close'), tabId: uuid, payment: z.enum(['card', 'cash', 'pix']).nullable(), serviceFee: z.boolean(), split: z.number().int().min(1).max(50).nullable() }).strict(),
  z.object({ action: z.literal('release'), tabId: uuid }).strict(),
]);

type MenuProduct = PricedProduct & { category?: string };

/** Detalhes do item sem preços, para a cozinha e o histórico. */
function detailsOf(line: ReturnType<typeof priceOrder>['items'][number]): ItemDetails {
  const details: ItemDetails = {};
  if (line.extras.length) details.extras = line.extras.map(e => ({ name: e.name }));
  const changed = (line.ingredients || []).filter(i => i.quantity !== i.included).map(i => ({ name: i.name, quantity: i.quantity, included: i.included }));
  if (changed.length) details.ingredients = changed;
  if ('pizzaDetails' in line && line.pizzaDetails) {
    details.pizzaDetails = { sizeLabel: line.pizzaDetails.sizeLabel, flavors: line.pizzaDetails.flavors.map(f => ({ name: f.name })) };
  }
  return details;
}

export async function GET(request: Request) {
  if (!staffAvailable()) return jsonError('O acesso da equipe ainda não está disponível neste servidor.', 503);
  const url = new URL(request.url);
  const view = url.searchParams.get('view') || 'me';
  const token = await readStaffToken('waiter');
  if (!token) return jsonError('Entre com o seu código.', 401);
  try {
    if (view === 'me') return ok(await staffRpc('fooddf_staff_me', { p_token_hash: token, p_role: 'waiter' }));
    if (view === 'board') return ok(await staffRpc('fooddf_waiter_board', { p_token_hash: token }));
    if (view === 'menu') return ok(await staffRpc('fooddf_waiter_menu', { p_token_hash: token }));
    if (view === 'tab') {
      const id = uuid.safeParse(url.searchParams.get('id'));
      if (!id.success) return jsonError('Conta inválida.');
      return ok(await staffRpc('fooddf_waiter_tab', { p_token_hash: token, p_tab: id.data }));
    }
    if (view === 'stats') {
      const p = url.searchParams.get('period');
      const period: Period = p === 'week' || p === 'month' ? p : 'day';
      const range = periodRange(period);
      return ok(await staffRpc('fooddf_waiter_stats', { p_token_hash: token, p_from: range.from.toISOString(), p_to: range.to.toISOString() }));
    }
    return jsonError('Consulta inválida.');
  } catch (error) {
    return staffFailure('waiter', error);
  }
}

export async function POST(request: Request) {
  const raw = await readJson(request.clone());
  const isLogin = raw?.action === 'login';
  const blocked = await guardWrite(request, isLogin ? 'staff-login' : 'waiter', isLogin ? 10 : 90);
  if (blocked) return blocked;
  const parsed = actionSchema.safeParse(raw);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || 'Dados inválidos.');
  const input = parsed.data;

  try {
    if (input.action === 'login') {
      const token = newStaffToken();
      const result = await staffRpc<{ ok?: boolean; error?: string; expires_at?: string }>('fooddf_staff_login', {
        p_slug: input.slug,
        p_code: input.code,
        p_role: 'waiter',
        p_token_hash: tokenHash(token),
      });
      if (!result?.ok || !result.expires_at) return jsonError(result?.error || 'Código inválido.', 401);
      await setStaffCookie('waiter', token, result.expires_at);
      return ok({ ok: true });
    }

    const token = await readStaffToken('waiter');
    if (input.action === 'logout') {
      if (token) await staffRpc('fooddf_staff_logout', { p_token_hash: token }).catch(() => null);
      await clearStaffCookie('waiter');
      return ok({ ok: true });
    }
    if (!token) throw new StaffAuthError('Entre com o seu código.');

    switch (input.action) {
      case 'open':
        return ok(await staffRpc('fooddf_waiter_open_tab', { p_token_hash: token, p_table: input.tableId, p_guests: input.guests }));
      case 'send': {
        // Preço sempre calculado aqui, a partir do cardápio atual do restaurante da sessão.
        const menu = await staffRpc<{ products: MenuProduct[] }>('fooddf_waiter_menu', { p_token_hash: token });
        const fake = {
          requestId: input.requestId,
          accessToken: input.requestId,
          restaurantId: 'mesa',
          items: input.items.map(({ notes: _notes, ...item }) => item),
          customer: { name: 'Mesa', phone: '' },
          fulfillment: 'pickup',
          address: '',
          notes: '',
          paymentMethod: 'cash',
          changeFor: null,
        } as unknown as OrderInput;
        let priced;
        try {
          priced = priceOrder(fake, menu.products || [], 0);
        } catch (error) {
          return jsonError(error instanceof Error ? error.message : 'Não foi possível calcular os itens.', 409);
        }
        const items = priced.items.map((line, i) => ({
          product_id: line.productId,
          name: line.name,
          quantity: line.quantity,
          unit_price: line.unitPrice,
          details: detailsOf(line),
          notes: input.items[i].notes,
        }));
        return ok(await staffRpc('fooddf_waiter_send', { p_token_hash: token, p_tab: input.tabId, p_request: input.requestId, p_items: items, p_notes: input.notes }));
      }
      case 'cancel_item':
        return ok(await staffRpc('fooddf_waiter_cancel_item', { p_token_hash: token, p_item: input.itemId, p_reason: input.reason }));
      case 'served':
        await staffRpc('fooddf_waiter_ticket', { p_token_hash: token, p_ticket: input.ticketId, p_action: 'served' });
        return ok({ ok: true });
      case 'seen':
        await Promise.all(input.ticketIds.map(id => staffRpc('fooddf_waiter_ticket', { p_token_hash: token, p_ticket: id, p_action: 'seen' })));
        return ok({ ok: true });
      case 'close':
        return ok(await staffRpc('fooddf_waiter_close_tab', { p_token_hash: token, p_tab: input.tabId, p_payment: input.payment, p_service_fee: input.serviceFee, p_split: input.split }));
      case 'release':
        return ok(await staffRpc('fooddf_waiter_release_tab', { p_token_hash: token, p_tab: input.tabId }));
    }
  } catch (error) {
    return staffFailure('waiter', error);
  }
}
