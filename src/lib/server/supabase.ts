import 'server-only';
import { createClient } from '@supabase/supabase-js';

export function hasDatabase() {
  return Boolean((process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) && (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY));
}

// Pedidos e comprovantes só funcionam com a chave secreta: o RPC de pedidos é chamado pelo servidor.
export function canCreateOrders() {
  return Boolean(hasDatabase() && process.env.SUPABASE_SECRET_KEY && process.env.FOODDF_ACCEPT_ORDERS !== 'false');
}

export function database(privileged = false) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  // O cliente comum nunca cai para a chave secreta: isso ignoraria o RLS sem ninguém perceber.
  const key = privileged ? process.env.SUPABASE_SECRET_KEY : (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!url || !key) throw new Error('Database not configured');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
