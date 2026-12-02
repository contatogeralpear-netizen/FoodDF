'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { CONSENT_CHANGED_EVENT, readCookieConsent } from '@/components/cookie-consent';
import { adsAllowedOn, adsenseClient, adsenseEnabled } from '@/lib/ads';

declare global {
  interface Window {
    dataLayer?: unknown[];
    adsbygoogle?: unknown[];
  }
}

// Modo de consentimento do Google (Consent Mode v2): o gtag precisa receber o objeto `arguments`.
function gtag(..._args: unknown[]) {
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

let defaultsSent = false;

/**
 * Carrega o script do AdSense somente quando: anúncios ativados nas variáveis de ambiente,
 * página pública (nunca nos painéis) e a pessoa aceitou "Publicidade" no aviso de cookies.
 */
export default function AdSenseLoader() {
  const pathname = usePathname();

  useEffect(() => {
    if (!adsenseEnabled || !adsAllowedOn(pathname)) return;

    const apply = () => {
      if (!defaultsSent) {
        gtag('consent', 'default', {
          ad_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
          analytics_storage: 'denied',
        });
        defaultsSent = true;
      }
      const granted = readCookieConsent()?.ads === true;
      gtag('consent', 'update', {
        ad_storage: granted ? 'granted' : 'denied',
        ad_user_data: granted ? 'granted' : 'denied',
        ad_personalization: granted ? 'granted' : 'denied',
      });
      if (!granted || document.getElementById('adsbygoogle-js')) return;
      const script = document.createElement('script');
      script.id = 'adsbygoogle-js';
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`;
      document.head.appendChild(script);
    };

    apply();
    window.addEventListener(CONSENT_CHANGED_EVENT, apply);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, apply);
  }, [pathname]);

  return null;
}
