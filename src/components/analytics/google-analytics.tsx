'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { CONSENT_CHANGED_EVENT, readCookieConsent } from '@/components/cookie-consent';
import { gaMeasurementId } from '@/lib/ads';
import { gtag, isPublicPage, loadScriptOnce, updateConsent } from '@/lib/consent-mode';

let configured = false;

/**
 * Google Analytics 4 (LGPD): o gtag.js só é carregado depois que a pessoa escolhe "Aceitar todos"
 * no aviso de cookies, e nunca nos painéis. A navegação entre páginas é medida pela
 * "medição otimizada" do GA4 (mudanças de histórico), sem código extra.
 */
export default function GoogleAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (!gaMeasurementId || !isPublicPage(pathname)) return;

    const apply = () => {
      const consent = readCookieConsent();
      updateConsent({ analytics: consent?.analytics === true, ads: consent?.ads === true });
      if (consent?.analytics !== true) return;
      loadScriptOnce('gtag-js', `https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`);
      if (!configured) {
        gtag('js', new Date());
        gtag('config', gaMeasurementId, { allow_google_signals: false, allow_ad_personalization_signals: false });
        configured = true;
      }
    };

    apply();
    window.addEventListener(CONSENT_CHANGED_EVENT, apply);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, apply);
  }, [pathname]);

  return null;
}
