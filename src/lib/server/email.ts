import 'server-only';

// Envio transacional pela API do Resend (https://resend.com/docs/api-reference/emails/send-email).
// RESEND_API_KEY fica só no servidor (variável Secret na Vercel, nunca NEXT_PUBLIC_).
export function canSendEmail() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail({ to, subject, html, text, idempotencyKey }: { to: string; subject: string; html: string; text: string; idempotencyKey?: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY not configured');
  const from = process.env.RESEND_FROM || 'FOODDF <nao-responda@fooddf.com.br>';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Resend responded ${response.status}`);
  return (await response.json()) as { id: string };
}

export type BatchEmail = { to: string; subject: string; html: string; text: string };

/** Envia até 100 e-mails por chamada (um destinatário por e-mail; ninguém vê o endereço dos outros). */
export async function sendBatch(emails: BatchEmail[], idempotencyKey: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY not configured');
  if (emails.length === 0 || emails.length > 100) throw new Error('Batch must have 1 to 100 emails');
  const from = process.env.RESEND_FROM || 'FOODDF <nao-responda@fooddf.com.br>';
  const response = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(emails.map(e => ({ from, to: [e.to], subject: e.subject, html: e.html, text: e.text }))),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Resend responded ${response.status}`);
  const json = (await response.json()) as { data?: { id: string }[] };
  return json.data || [];
}
