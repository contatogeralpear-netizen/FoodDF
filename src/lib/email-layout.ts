// Layout dos e-mails do FOODDF (mesma identidade dos templates de Auth em supabase/templates).
// Módulo puro: usado na prévia do painel master (navegador) e no envio (servidor).

export type EmailContent = { subject: string; heading: string; body: string; ctaLabel?: string | null; ctaUrl?: string | null };
export type EmailVars = { restaurante?: string | null; email?: string | null; siteUrl: string };

export const EMAIL_VARIABLES = [
  ['{{restaurante}}', 'Nome do restaurante do destinatário'],
  ['{{email}}', 'E-mail do destinatário'],
  ['{{painel}}', 'Link do painel do restaurante'],
  ['{{site}}', 'Endereço do site FOODDF'],
] as const;

export const EMAIL_LIMITS = { subject: 150, heading: 120, body: 5000, ctaLabel: 40, ctaUrl: 300 } as const;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string);

function origin(siteUrl: string) {
  try { return new URL(siteUrl).origin; } catch { return 'https://fooddf.com.br'; }
}

function variables(vars: EmailVars) {
  const site = origin(vars.siteUrl);
  return {
    restaurante: (vars.restaurante || '').trim() || 'seu restaurante',
    email: (vars.email || '').trim(),
    painel: `${site}/painel`,
    site,
  };
}

/** Substitui {{variavel}} pelo valor; com escape para HTML quando o texto vai para o corpo do e-mail. */
export function fillVariables(text: string, vars: EmailVars, escape = false) {
  const values = variables(vars);
  return text.replace(/\{\{\s*(restaurante|email|painel|site)\s*\}\}/gi, (_, key: string) => {
    const value = values[key.toLowerCase() as keyof typeof values];
    return escape ? escapeHtml(value) : value;
  });
}

/** Só aceita links https (ou caminhos do próprio site); qualquer outro esquema é descartado. */
export function safeCtaUrl(url: string | null | undefined, vars: EmailVars) {
  const filled = fillVariables((url || '').trim(), vars);
  if (!filled) return null;
  if (filled.startsWith('/') && !filled.startsWith('//')) return `${variables(vars).site}${filled}`;
  try {
    const parsed = new URL(filled);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const inline = (escaped: string) =>
  escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:#2c1223;">$1</strong>')
    .replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" style="color:#ff5900;text-decoration:underline;">$1</a>');

/** Texto simples → HTML: parágrafos (linha em branco), listas "- " e "1. " e **negrito**. */
function bodyToHtml(body: string) {
  const blocks = body.replace(/\r\n/g, '\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  return blocks.map(block => {
    const lines = block.split('\n').map(l => l.trim());
    if (lines.every(l => /^[-•]\s+/.test(l))) {
      return `<ul style="margin:0 0 18px;padding-left:20px;font-size:15px;line-height:1.6;color:#553549;">${lines.map(l => `<li style="margin:0 0 6px;">${inline(l.replace(/^[-•]\s+/, ''))}</li>`).join('')}</ul>`;
    }
    if (lines.every(l => /^\d+[.)]\s+/.test(l))) {
      return `<ol style="margin:0 0 18px;padding-left:22px;font-size:15px;line-height:1.6;color:#553549;">${lines.map(l => `<li style="margin:0 0 8px;">${inline(l.replace(/^\d+[.)]\s+/, ''))}</li>`).join('')}</ol>`;
    }
    return `<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#553549;">${inline(lines.join('<br />'))}</p>`;
  }).join('\n');
}

export function renderEmail(content: EmailContent, vars: EmailVars) {
  const site = variables(vars).site;
  const host = site.replace(/^https?:\/\//, '');
  const subject = fillVariables(content.subject, vars).replace(/\s+/g, ' ').trim().slice(0, EMAIL_LIMITS.subject);
  const heading = fillVariables(escapeHtml(content.heading), vars, true);
  const bodyHtml = bodyToHtml(fillVariables(escapeHtml(content.body), vars, true));
  const ctaUrl = safeCtaUrl(content.ctaUrl, vars);
  const ctaLabel = (content.ctaLabel || '').trim();
  const cta = ctaUrl && ctaLabel ? `
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:4px 0 10px;">
                <tr>
                  <td align="center" style="border-radius:12px;background-color:#ff5900;">
                    <a href="${escapeHtml(ctaUrl)}" target="_blank" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:12px;">${escapeHtml(fillVariables(ctaLabel, vars))}</a>
                  </td>
                </tr>
              </table>` : '';

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#fffcf9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2c1223;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#fffcf9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #f0e7e2;border-radius:18px;overflow:hidden;box-shadow:0 8px 28px rgba(44,18,35,0.06);">
          <tr>
            <td style="background-color:#4f0b27;padding:24px 32px;">
              <img src="${site}/images/fooddf-logo-white-hd.png" alt="FOODDF" height="32" style="display:block;height:32px;width:auto;border:0;" />
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 24px;">
              <h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;font-weight:800;color:#2c1223;">${heading}</h1>
              ${bodyHtml}${cta}
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid #f0e7e2;background-color:#fffaf6;padding:18px 32px;text-align:center;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#897287;">
                <strong style="color:#4f0b27;">FOODDF</strong> · Cardápios digitais para restaurantes locais<br />
                <a href="${site}" style="color:#ff5900;text-decoration:none;">${host}</a>
              </p>
              <p style="margin:8px 0 0;font-size:11px;line-height:1.5;color:#a8949f;">Você recebe este e-mail porque tem uma conta de restaurante no FOODDF.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    fillVariables(content.heading, vars),
    '',
    fillVariables(content.body, vars).replace(/\*\*(.+?)\*\*/g, '$1'),
    ...(ctaUrl && ctaLabel ? ['', `${fillVariables(ctaLabel, vars)}: ${ctaUrl}`] : []),
    '',
    `FOODDF · Cardápios digitais para restaurantes locais · ${host}`,
  ].join('\n');

  return { subject, html, text };
}

/** Conteúdo padrão das boas-vindas (usado se o modelo do banco não estiver disponível). */
export const DEFAULT_WELCOME: EmailContent = {
  subject: 'Boas-vindas ao FOODDF! Seu cardápio digital começa agora',
  heading: 'Seu cardápio digital começa agora',
  body: [
    'Olá, equipe do {{restaurante}}! Sua conta no **FOODDF** está confirmada. Em poucos passos seu restaurante já recebe pedidos pelo WhatsApp:',
    '',
    '1. **Complete os dados do restaurante**: endereço, horários, bairros atendidos, entrega e retirada.',
    '2. **Monte seu cardápio**: categorias, fotos, preços, promoções e adicionais.',
    '3. **Configure WhatsApp e Pix**: os pedidos chegam no seu WhatsApp e o pagamento cai direto na sua conta.',
    '4. **Publique e compartilhe**: divulgue o link do seu cardápio nas redes sociais e no WhatsApp.',
    '',
    'Precisa de ajuda? Abra a aba **Suporte** no seu painel e fale com a equipe do FOODDF.',
  ].join('\n'),
  ctaLabel: 'Acessar meu painel',
  ctaUrl: '{{painel}}',
};
