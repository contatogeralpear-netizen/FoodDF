import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { EMAIL_LIMITS, renderEmail } from '@/lib/email-layout';
import { canSendEmail, sendBatch } from '@/lib/server/email';
import { checkOrigin, jsonError } from '@/lib/server/http';
import { masterFromRequest } from '@/lib/server/master-auth';
import { database } from '@/lib/server/supabase';
import { siteOrigin } from '@/lib/seo';

export const runtime = 'nodejs';

const input = z.object({
  draftId: z.string().uuid().nullable().optional(),
  audience: z.enum(['all', 'individual']),
  restaurantId: z.string().max(100).nullable().optional(),
  templateKey: z.string().max(60).nullable().optional(),
  subject: z.string().trim().min(3).max(EMAIL_LIMITS.subject),
  heading: z.string().trim().min(2).max(EMAIL_LIMITS.heading),
  body: z.string().trim().min(10).max(EMAIL_LIMITS.body),
  ctaLabel: z.string().trim().max(EMAIL_LIMITS.ctaLabel).nullable().optional(),
  ctaUrl: z.string().trim().max(EMAIL_LIMITS.ctaUrl).nullable().optional(),
}).strict().refine(v => v.audience === 'all' || Boolean(v.restaurantId), { message: 'Escolha o restaurante destinatário.' });

type Recipient = { restaurant_id: string; restaurant_name: string; email: string };

export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  const master = await masterFromRequest(request);
  if (!master) return jsonError('Acesso restrito à conta master.', 403);
  if (!canSendEmail() || !process.env.SUPABASE_SECRET_KEY) return jsonError('Envio de e-mails ainda não configurado (RESEND_API_KEY).', 503);

  let parsed;
  try { parsed = input.safeParse(await request.json()); } catch { return jsonError('Dados inválidos.'); }
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || 'Confira os dados do e-mail.');
  const message = parsed.data;

  // Destinatários vêm do banco com a sessão do master (a RPC repete a checagem de permissão).
  const { data: list, error: listError } = await master.client.rpc('fooddf_master_email_recipients');
  if (listError || !Array.isArray(list)) return jsonError('Não foi possível carregar os destinatários.', 503);
  const unique = new Map<string, Recipient>();
  for (const r of list as Recipient[]) {
    if (message.audience === 'individual' && r.restaurant_id !== message.restaurantId) continue;
    if (r.email && !unique.has(r.email)) unique.set(r.email, r);
  }
  const recipients = [...unique.values()];
  if (!recipients.length) return jsonError('Nenhum destinatário com e-mail confirmado.', 409);
  if (recipients.length > 500) return jsonError('Limite de 500 destinatários por envio.', 413);

  const results: { email: string; restaurant_id: string; restaurant_name: string; status: 'sent' | 'failed'; id?: string }[] = [];
  const batchId = message.draftId || randomUUID();
  for (let i = 0; i < recipients.length; i += 100) {
    const chunk = recipients.slice(i, i + 100);
    const emails = chunk.map(r => ({ to: r.email, ...renderEmail(message, { restaurante: r.restaurant_name, email: r.email, siteUrl: siteOrigin }) }));
    try {
      const sent = await sendBatch(emails, `master-${batchId}-${i}`);
      chunk.forEach((r, index) => results.push({ ...r, status: sent[index]?.id ? 'sent' : 'failed', id: sent[index]?.id }));
    } catch {
      chunk.forEach(r => results.push({ ...r, status: 'failed' }));
    }
  }

  const sentCount = results.filter(r => r.status === 'sent').length;
  const failedCount = results.length - sentCount;
  const status = failedCount === 0 ? 'sent' : sentCount === 0 ? 'failed' : 'partial';
  const { data: logId } = await database(true).rpc('fooddf_email_log', {
    p_id: message.draftId || null,
    p_status: status,
    p_audience: message.audience,
    p_template_key: message.templateKey || null,
    p_subject: message.subject,
    p_heading: message.heading,
    p_body: message.body,
    p_cta_label: message.ctaLabel || null,
    p_cta_url: message.ctaUrl || null,
    p_recipients: results,
    p_sent_count: sentCount,
    p_failed_count: failedCount,
    p_created_by: master.user.id,
  });

  if (sentCount === 0) return jsonError('Nenhum e-mail foi aceito pelo Resend. Confira o domínio e a chave de envio.', 502);
  return Response.json({ id: logId, status, sentCount, failedCount }, { headers: { 'Cache-Control': 'no-store' } });
}
