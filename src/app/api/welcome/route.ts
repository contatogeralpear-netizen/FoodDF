import { DEFAULT_WELCOME, renderEmail, type EmailContent } from '@/lib/email-layout';
import { canSendEmail, sendEmail } from '@/lib/server/email';
import { bearerToken, checkOrigin, jsonError } from '@/lib/server/http';
import { database } from '@/lib/server/supabase';
import { siteOrigin } from '@/lib/seo';

export const runtime = 'nodejs';

// Só contas criadas recentemente recebem boas-vindas (evita enviar para contas antigas).
const WELCOME_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem não permitida.', 403);
  if (!canSendEmail() || !process.env.SUPABASE_SECRET_KEY) return done();

  const token = bearerToken(request);
  if (!token) return jsonError('Sessão inválida.', 401);

  try {
    const db = database(true);
    const { data, error } = await db.auth.getUser(token);
    const user = data?.user;
    if (error || !user?.email) return jsonError('Sessão inválida.', 401);
    if (!user.email_confirmed_at || Date.now() - Date.parse(user.created_at) > WELCOME_WINDOW_MS) return done();

    // Marca o envio antes de enviar: chamadas repetidas ou simultâneas não duplicam o e-mail.
    const claim = await db.rpc('fooddf_claim_welcome_email', { p_user_id: user.id });
    if (claim.error) return jsonError('Boas-vindas indisponível no momento.', 503);
    if (claim.data !== true) return done();

    // Modelo editável no painel master; se não houver, usa o padrão do código.
    const template = await db.rpc('fooddf_email_template', { p_key: 'welcome' });
    const t = template.data as { subject?: string; heading?: string; body?: string; cta_label?: string | null; cta_url?: string | null } | null;
    const content: EmailContent = t?.subject && t.heading && t.body
      ? { subject: t.subject, heading: t.heading, body: t.body, ctaLabel: t.cta_label, ctaUrl: t.cta_url }
      : DEFAULT_WELCOME;
    const signup = user.user_metadata?.fooddf_signup as { name?: unknown } | undefined;
    const restaurantName = typeof signup?.name === 'string' ? signup.name.trim().slice(0, 100) : '';
    const rendered = renderEmail(content, { restaurante: restaurantName, email: user.email, siteUrl: siteOrigin });

    let resendId: string | undefined;
    try {
      resendId = (await sendEmail({ to: user.email, ...rendered, idempotencyKey: `welcome-${user.id}` })).id;
    } catch {
      await db.rpc('fooddf_release_welcome_email', { p_user_id: user.id });
      return jsonError('Não foi possível enviar as boas-vindas agora.', 502);
    }

    // Registra na caixa de saída do painel master.
    await db.rpc('fooddf_email_log', {
      p_id: null,
      p_status: 'sent',
      p_audience: 'automatic',
      p_template_key: 'welcome',
      p_subject: rendered.subject,
      p_heading: content.heading,
      p_body: content.body,
      p_cta_label: content.ctaLabel || null,
      p_cta_url: content.ctaUrl || null,
      p_recipients: [{ email: user.email, restaurant_id: null, restaurant_name: restaurantName, status: 'sent', id: resendId }],
      p_sent_count: 1,
      p_failed_count: 0,
      p_created_by: null,
    });
    return done();
  } catch {
    return jsonError('Boas-vindas indisponível no momento.', 503);
  }
}
