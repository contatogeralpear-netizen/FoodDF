/**
 * Configuração do Google AdSense. Tudo fica desligado até existirem as duas variáveis:
 *   NEXT_PUBLIC_ADSENSE_CLIENT  = ca-pub-XXXXXXXXXXXXXXXX (ID de editor do AdSense)
 *   NEXT_PUBLIC_ADSENSE_ENABLED = true
 */
const rawClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '';

export const adsenseClient = /^ca-pub-\d{16}$/.test(rawClient) ? rawClient : '';
export const adsenseEnabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLED === 'true' && Boolean(adsenseClient);

// Páginas sem conteúdo editorial próprio ou com dados pessoais: nunca exibem anúncios
// (política do AdSense: sem anúncios em telas de login, painéis e páginas de erro).
const NO_ADS_PREFIXES = ['/painel', '/paineladministativo', '/adminmaster'];

export function adsAllowedOn(pathname: string | null) {
  if (!pathname) return false;
  return !NO_ADS_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
