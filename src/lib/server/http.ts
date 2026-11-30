import 'server-only';
import { createHash, createHmac } from 'node:crypto';
import { database } from './supabase';

export function tokenHash(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function checkOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return !origin || origin === new URL(request.url).origin || origin === process.env.FOODDF_SITE_URL;
}

export function bearerToken(request: Request) {
  return request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] || null;
}

export function clientIp(request: Request) {
  return request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

/** Chave do limite de requisições: só o servidor consegue gerá-la, porque depende de SUPABASE_SECRET_KEY. */
export function requestBucket(scope: string, ip: string) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('SUPABASE_SECRET_KEY not configured');
  return createHmac('sha256', secret).update(`${scope}:${ip}`).digest('hex');
}

export async function rateLimit(request: Request, scope: string, limit = 10) {
  const key = requestBucket(scope, clientIp(request));
  const { data, error } = await database(true).rpc('fooddf_allow_request', { bucket_key: key, max_requests: limit });
  if (error) throw new Error('Rate limiter unavailable');
  return data === true;
}
