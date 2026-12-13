import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { canCreateOrders, database } from '@/lib/server/supabase';
import { bearerToken, checkOrigin, clientIp, jsonError, requestBucket, tokenHash } from '@/lib/server/http';

export const runtime = 'nodejs';

// Bate-papo do cardápio (plano Ilimitado). O cliente não tem login: recebe um código secreto
// ao iniciar a conversa e o envia em cada chamada. O banco guarda só o hash desse código.

const startSchema = z
  .object({
    action: z.literal('start'),
    restaurantId: z.string().regex(/^[a-z0-9-]{1,80}$/),
    name: z.string().trim().min(2, 'Informe seu nome.').max(100),
    phone: z
      .string()
      .transform(v => v.replace(/\D/g, ''))
      .refine(v => /^(?:55)?[1-9]{2}\d{8,9}$/.test(v), 'Informe um WhatsApp válido com DDD.'),
  })
  .strict();
const sendSchema = z.object({ action: z.literal('send'), body: z.string().trim().min(1, 'Escreva uma mensagem.').max(1000, 'Mensagem muito longa (máximo 1000 caracteres).') }).strict();
const bodySchema = z.discriminatedUnion('action', [startSchema, sendSchema]);

type RpcResult = { error?: string; status_code?: number; code?: string } & Record<string, unknown>;

function customerToken(request: Request) {
  const token = bearerToken(request);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

function reply(result: RpcResult, extra: Record<string, unknown> = {}) {
  if (result.error)
    return Response.json({ error: result.error, code: result.code }, { status: result.status_code || 409, headers: { 'Cache-Control': 'no-store' } });
  return Response.json({ ...result, ...extra }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  if (!canCreateOrders()) return jsonError('Conversa indisponível no momento.', 503);
  if (!request.headers.get('content-type')?.includes('application/json')) return jsonError('Envie a mensagem em JSON.', 415);
  let raw: unknown;
  try {
    const text = await request.text();
    if (text.length > 8192) return jsonError('Mensagem muito grande.', 413);
    raw = JSON.parse(text);
  } catch {
    return jsonError('Mensagem inválida.');
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || 'Confira os dados.');
  const input = parsed.data;
  const ip = clientIp(request);
  try {
    if (input.action === 'start') {
      // Retoma a conversa se o navegador já tiver o código deste restaurante.
      const token = customerToken(request) || randomBytes(32).toString('hex');
      const { data, error } = await database(true).rpc('fooddf_chat_start', {
        p_bucket_key: requestBucket('chat-start', ip),
        p_restaurant_id: input.restaurantId,
        p_name: input.name,
        p_phone: input.phone,
        p_token_hash: tokenHash(token),
      });
      if (error || !data) throw new Error('Chat start failed');
      return reply(data as RpcResult, (data as RpcResult).error ? {} : { token });
    }
    const token = customerToken(request);
    if (!token) return jsonError('Conversa não encontrada.', 401);
    const { data, error } = await database(true).rpc('fooddf_chat_send', {
      p_bucket_key: requestBucket('chat-send', ip),
      p_token_hash: tokenHash(token),
      p_body: input.body,
    });
    if (error || !data) throw new Error('Chat send failed');
    return reply(data as RpcResult);
  } catch {
    return jsonError('Não foi possível enviar. Tente novamente.', 503);
  }
}

/** Mensagens novas da conversa (?after=último id&read=1 quando a janela está aberta). */
export async function GET(request: Request) {
  if (!canCreateOrders()) return jsonError('Conversa indisponível no momento.', 503);
  const token = customerToken(request);
  if (!token) return jsonError('Conversa não encontrada.', 401);
  const url = new URL(request.url);
  const after = Number(url.searchParams.get('after') || 0);
  try {
    const { data, error } = await database(true).rpc('fooddf_chat_fetch', {
      p_bucket_key: requestBucket('chat-fetch', `${clientIp(request)}:${tokenHash(token).slice(0, 16)}`),
      p_token_hash: tokenHash(token),
      p_after: Number.isSafeInteger(after) && after > 0 ? after : 0,
      p_mark_read: url.searchParams.get('read') === '1',
    });
    if (error || !data) throw new Error('Chat fetch failed');
    return reply(data as RpcResult);
  } catch {
    return jsonError('Não foi possível carregar a conversa.', 503);
  }
}
