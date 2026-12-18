/**
 * Configuração do Google AdSense. Tudo fica desligado até existirem as duas variáveis:
 *   NEXT_PUBLIC_ADSENSE_CLIENT  = ca-pub-XXXXXXXXXXXXXXXX (ID de editor do AdSense)
 *   NEXT_PUBLIC_ADSENSE_ENABLED = true
 */
const rawClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '';

export const adsenseClient = /^ca-pub-\d{16}$/.test(rawClient) ? rawClient : '';
export const adsenseEnabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLED === 'true' && Boolean(adsenseClient);

/** Google Analytics 4: ID de medição (G-XXXXXXXXXX) na variável NEXT_PUBLIC_GA_ID. */
const rawGaId = process.env.NEXT_PUBLIC_GA_ID || '';
export const gaMeasurementId = /^G-[A-Z0-9]{6,12}$/.test(rawGaId) ? rawGaId : '';

// Painéis e telas com dados pessoais nunca exibem anúncios (política do AdSense).
const NO_ADS_PREFIXES = ['/painel', '/paineladministativo', '/adminmaster'];

export function adsAllowedOn(pathname: string | null) {
  if (!pathname) return false;
  // Telas da equipe (garçom e cozinha): sem anúncios.
  if (/^\/[^/]+\/(garcom|cozinha)\/?$/.test(pathname)) return false;
  return !NO_ADS_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
