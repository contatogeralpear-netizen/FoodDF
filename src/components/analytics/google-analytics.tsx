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

  // Eventos de conversão (GA4): cliques que levam ao cadastro, ao login, ao cardápio de exemplo
  // e ao WhatsApp, e o primeiro uso da calculadora de comissão em cada página.
  useEffect(() => {
    if (!gaMeasurementId) return;
    const send = (name: string, params: Record<string, string>) => {
      if (!isPublicPage(window.location.pathname)) return;
      gtag('event', name, { page_path: window.location.pathname, ...params });
    };

    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      const href = link.getAttribute('href') || '';
      const text = (link.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (link.dataset.track === 'selo-cardapio') send('clique_selo_cardapio', { texto_link: text });
      else if (href.includes('/painel?cadastro=1')) send('clique_cadastro', { texto_link: text });
      else if (/^\/painel\/?$/.test(href)) send('clique_entrar', { texto_link: text });
      else if (href.startsWith('/restaurantes/brasa-burger')) send('ver_cardapio_exemplo', { texto_link: text });
      else if (href.startsWith('https://wa.me/') || href.startsWith('https://api.whatsapp.com/')) send('clique_whatsapp', { texto_link: text });
    };

    const usedCalculator = new Set<string>();
    const onInput = (event: Event) => {
      if (!(event.target as Element | null)?.closest?.('[data-track="calculadora-comissao"]')) return;
      const path = window.location.pathname;
      if (usedCalculator.has(path)) return;
      usedCalculator.add(path);
      send('uso_calculadora', {});
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('input', onInput, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('input', onInput, true);
    };
  }, []);

  return null;
}
