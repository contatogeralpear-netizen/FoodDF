import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { bearerToken } from './http';

/**
 * Confere no Supabase que o token da requisição é de uma conta master (fooddf_is_admin).
 * Devolve um cliente com a sessão do master: as RPCs fooddf_master_* repetem a checagem no banco.
 */
export async function masterFromRequest(request: Request) {
  const token = bearerToken(request);
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return null;
  const client = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: isMaster, error: rpcError } = await client.rpc('fooddf_is_admin');
  if (rpcError || isMaster !== true) return null;
  return { client, user: data.user };
}
