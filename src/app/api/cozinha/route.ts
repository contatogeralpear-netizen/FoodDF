import { z } from 'zod';
import { jsonError, tokenHash } from '@/lib/server/http';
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

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('login'), slug: z.string().regex(/^[a-z0-9-]{1,100}$/), code: z.string().max(40) }).strict(),
  z.object({ action: z.literal('logout') }).strict(),
  z.object({ action: z.literal('status'), ticketId: z.string().uuid(), status: z.enum(['queued', 'preparing', 'ready', 'done']) }).strict(),
]);

type Me = { restaurant: { id: string } };

export async function GET(request: Request) {
  if (!staffAvailable()) return jsonError('O monitor da cozinha ainda não está disponível neste servidor.', 503);
  const view = new URL(request.url).searchParams.get('view') || 'me';
  const token = await readStaffToken('kitchen');
  if (!token) return jsonError('Entre com o código da cozinha.', 401);
  try {
    const me = await staffRpc<Me>('fooddf_kitchen_me', { p_token_hash: token });
    if (view === 'me') return ok(me);
    if (view === 'queue') return ok(await staffRpc('fooddf_kitchen_queue', { rid: me.restaurant.id, p_token_hash: token }));
    return jsonError('Consulta inválida.');
  } catch (error) {
    return staffFailure('kitchen', error);
  }
}

export async function POST(request: Request) {
  const raw = await readJson(request.clone());
  const isLogin = raw?.action === 'login';
  const blocked = await guardWrite(request, isLogin ? 'staff-login' : 'kitchen', isLogin ? 10 : 100);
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
        p_role: 'kitchen',
        p_token_hash: tokenHash(token),
      });
      if (!result?.ok || !result.expires_at) return jsonError(result?.error || 'Código inválido.', 401);
      await setStaffCookie('kitchen', token, result.expires_at);
      return ok({ ok: true });
    }
    const token = await readStaffToken('kitchen');
    if (input.action === 'logout') {
      if (token) await staffRpc('fooddf_staff_logout', { p_token_hash: token }).catch(() => null);
      await clearStaffCookie('kitchen');
      return ok({ ok: true });
    }
    if (!token) throw new StaffAuthError('Entre com o código da cozinha.');
    const me = await staffRpc<Me>('fooddf_kitchen_me', { p_token_hash: token });
    return ok(await staffRpc('fooddf_kitchen_set_status', { rid: me.restaurant.id, p_ticket: input.ticketId, p_status: input.status, p_token_hash: token }));
  } catch (error) {
    return staffFailure('kitchen', error);
  }
}
