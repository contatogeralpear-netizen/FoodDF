import { z } from 'zod';
import { canCreateOrders, database } from '@/lib/server/supabase';
import { checkOrigin, clientIp, jsonError, requestBucket } from '@/lib/server/http';

export const runtime = 'nodejs';

const reservationSchema = z
  .object({
    requestId: z.string().uuid(),
    restaurantId: z.string().regex(/^[a-z0-9-]{1,80}$/),
    name: z.string().trim().min(2, 'Informe seu nome.').max(100),
    phone: z
      .string()
      .transform(v => v.replace(/\D/g, ''))
      .refine(v => /^(?:55)?[1-9]{2}\d{8,9}$/.test(v), 'Informe um WhatsApp válido com DDD.'),
    email: z.union([z.literal(''), z.string().trim().email('Confira o e-mail.').max(200)]).default(''),
    partySize: z.number().int().min(1).max(50),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha a data.'),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Escolha o horário.'),
    occasion: z.string().trim().max(60).default(''),
    notes: z.string().trim().max(500).default(''),
  })
  .strict();

export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  if (!canCreateOrders()) return jsonError('Reservas indisponíveis no momento.', 503);
  if (!request.headers.get('content-type')?.includes('application/json')) return jsonError('Envie a reserva em JSON.', 415);
  let raw: unknown;
  try {
    const body = await request.text();
    if (body.length > 8192) return jsonError('Reserva muito grande.', 413);
    raw = JSON.parse(body);
  } catch {
    return jsonError('Reserva inválida.');
  }
  const parsed = reservationSchema.safeParse(raw);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || 'Confira os dados da reserva.');
  const r = parsed.data;
  try {
    // O banco confere plano, data futura e limite de tentativas; só o servidor chama esta função.
    const { data, error } = await database(true).rpc('fooddf_create_reservation', {
      p_bucket_key: requestBucket('reservations', clientIp(request)),
      p_request_id: r.requestId,
      p_restaurant_id: r.restaurantId,
      p_name: r.name,
      p_phone: r.phone,
      p_email: r.email,
      p_party_size: r.partySize,
      p_date: r.date,
      p_time: r.time,
      p_occasion: r.occasion,
      p_notes: r.notes,
    });
    if (error || !data) throw new Error('Reservation insert failed');
    const result = data as { id?: string; error?: string; status_code?: number; code?: string };
    if (result.error)
      return Response.json({ error: result.error, code: result.code }, { status: result.status_code || 409, headers: { 'Cache-Control': 'no-store' } });
    return Response.json({ id: result.id }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return jsonError('Não foi possível registrar a reserva. Tente novamente.', 503);
  }
}

/** Vagas ocupadas e trava das reservas, para o popup do cardápio. */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('restaurantId') || '';
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return jsonError('Restaurante inválido.');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  try {
    const { data, error } = await database().rpc('fooddf_reservation_availability', { rid: id, p_from: today, p_days: 31 });
    if (error || !data) throw new Error('Availability failed');
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return jsonError('Não foi possível consultar as vagas. Tente novamente.', 503);
  }
}
