import 'server-only';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { checkOrigin, jsonError, rateLimit, tokenHash } from './http';
import { database } from './supabase';

/**
 * Sessão da equipe (garçom e monitor da cozinha). Não usa o Supabase Auth: o token aleatório fica
 * só no cookie httpOnly (restrito à API da equipe) e o banco guarda apenas o hash SHA-256.
 * As RPCs da equipe só aceitam a chave secreta (service_role), então o navegador nunca fala
 * direto com o banco usando a sessão do garçom.
 */
export type StaffRole = 'waiter' | 'kitchen';

const COOKIE: Record<StaffRole, { name: string; path: string }> = {
  waiter: { name: 'fooddf_garcom', path: '/api/garcom' },
  kitchen: { name: 'fooddf_cozinha', path: '/api/cozinha' },
};

export class StaffAuthError extends Error {}

export function staffAvailable() {
  return Boolean(process.env.SUPABASE_SECRET_KEY && (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL));
}

export async function readStaffToken(role: StaffRole) {
  const value = (await cookies()).get(COOKIE[role].name)?.value || '';
  return /^[A-Za-z0-9_-]{40,64}$/.test(value) ? tokenHash(value) : null;
}

export async function setStaffCookie(role: StaffRole, token: string, expiresAt: string) {
  (await cookies()).set({
    name: COOKIE[role].name,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: COOKIE[role].path,
    expires: new Date(expiresAt),
  });
}

export async function clearStaffCookie(role: StaffRole) {
  (await cookies()).set({ name: COOKIE[role].name, value: '', httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: COOKIE[role].path, maxAge: 0 });
}

export function newStaffToken() {
  return randomBytes(32).toString('base64url');
}

/** Chama uma RPC da equipe com a chave secreta. Sessão inválida vira StaffAuthError (401). */
export async function staffRpc<T = unknown>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await database(true).rpc(name, args);
  if (error) {
    if (error.code === '28000') throw new StaffAuthError(error.message);
    throw new Error(error.message || 'Não foi possível concluir.');
  }
  return data as T;
}

export const noStore = { 'Cache-Control': 'no-store' };

export function ok(data: unknown) {
  return Response.json(data ?? {}, { headers: noStore });
}

/** Trata erros das rotas da equipe: sessão expirada limpa o cookie. */
export async function staffFailure(role: StaffRole, error: unknown) {
  if (error instanceof StaffAuthError) {
    await clearStaffCookie(role);
    return jsonError(error.message || 'Sessão expirada. Entre novamente.', 401);
  }
  const message = error instanceof Error ? error.message : '';
  // Mensagens das RPCs são escritas para o usuário; erros internos não vazam detalhes.
  const safe = message && !/violates|syntax|relation|column|function|permission denied|duplicate key/i.test(message);
  return jsonError(safe ? message : 'Não foi possível concluir. Tente novamente.', 409);
}

/** Validações comuns de toda escrita da equipe. */
export async function guardWrite(request: Request, scope: string, limit = 60) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  if (!staffAvailable()) return jsonError('O acesso da equipe ainda não está disponível neste servidor.', 503);
  if (!request.headers.get('content-type')?.includes('application/json')) return jsonError('Envie os dados em JSON.', 415);
  if (Number(request.headers.get('content-length')) > 65536) return jsonError('Envio muito grande.', 413);
  try {
    if (!(await rateLimit(request, scope, limit))) return jsonError('Muitas tentativas. Aguarde um minuto.', 429);
  } catch {
    return jsonError('Serviço indisponível. Tente novamente.', 503);
  }
  return null;
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (text.length > 65536) return null;
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}
