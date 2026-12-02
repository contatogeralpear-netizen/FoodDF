'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { CONSENT_CHANGED_EVENT, readCookieConsent } from '@/components/cookie-consent';
import { adsAllowedOn, adsenseClient, adsenseEnabled } from '@/lib/ads';
import { loadScriptOnce, updateConsent } from '@/lib/consent-mode';

/**
 * Carrega o script do AdSense somente quando: anúncios ativados nas variáveis de ambiente,
 * página pública (nunca nos painéis) e a pessoa aceitou os cookies de publicidade.
 */
export default function AdSenseLoader() {
  const pathname = usePathname();

  useEffect(() => {
    if (!adsenseEnabled || !adsAllowedOn(pathname)) return;

    const apply = () => {
      const consent = readCookieConsent();
      updateConsent({ analytics: consent?.analytics === true, ads: consent?.ads === true });
      if (consent?.ads !== true) return;
      loadScriptOnce('adsbygoogle-js', `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`, 'anonymous');
    };

    apply();
    window.addEventListener(CONSENT_CHANGED_EVENT, apply);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, apply);
  }, [pathname]);

  return null;
}
