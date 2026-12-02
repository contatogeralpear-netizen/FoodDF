'use client';

/**
 * Modo de consentimento do Google (Consent Mode v2), compartilhado entre Google Analytics e AdSense.
 * Tudo começa negado; a escolha do aviso de cookies libera só o que a pessoa aceitou.
 */
declare global {
  interface Window {
    dataLayer?: unknown[];
    adsbygoogle?: unknown[];
  }
}

// O gtag precisa receber o objeto `arguments`, não um array.
export function gtag(..._args: unknown[]) {
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

let defaultsSent = false;

export function ensureConsentDefaults() {
  if (defaultsSent) return;
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
  defaultsSent = true;
}

export function updateConsent(choice: { analytics: boolean; ads: boolean }) {
  ensureConsentDefaults();
  gtag('consent', 'update', {
    analytics_storage: choice.analytics ? 'granted' : 'denied',
    ad_storage: choice.ads ? 'granted' : 'denied',
    ad_user_data: choice.ads ? 'granted' : 'denied',
    ad_personalization: choice.ads ? 'granted' : 'denied',
  });
}

/** Injeta um script externo uma única vez (pelo id). */
export function loadScriptOnce(id: string, src: string, crossOrigin?: 'anonymous') {
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  if (crossOrigin) script.crossOrigin = crossOrigin;
  script.src = src;
  document.head.appendChild(script);
}

// Páginas com dados pessoais ou sem conteúdo editorial: sem Analytics e sem anúncios.
const PRIVATE_PREFIXES = ['/painel', '/paineladministativo', '/adminmaster'];

export function isPublicPage(pathname: string | null) {
  if (!pathname) return false;
  return !PRIVATE_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
