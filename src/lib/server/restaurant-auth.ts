import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { bearerToken } from './http';

/**
 * Confere que o token é de um usuário que administra o restaurante: a leitura passa pelo RLS
 * (política owner_read → fooddf_private.can_manage), então só volta a linha para quem pode.
 */
export async function restaurantManagerFromRequest(request: Request, restaurantId: string, ownerOnly = false) {
  const token = bearerToken(request);
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key || !/^[a-z0-9-]{1,100}$/.test(restaurantId)) return null;
  const client = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: userData, error } = await client.auth.getUser(token);
  if (error || !userData.user || !userData.user.email_confirmed_at) return null;
  let restaurantQuery = client.from('restaurants').select('id,name').eq('id', restaurantId);
  if (ownerOnly) restaurantQuery = restaurantQuery.eq('owner_id', userData.user.id);
  const { data: row } = await restaurantQuery.maybeSingle();
  if (!row) return null;
  return { user: userData.user, restaurant: row as { id: string; name: string } };
}
