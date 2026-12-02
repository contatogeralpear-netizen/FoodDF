'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { CONSENT_CHANGED_EVENT, readCookieConsent } from '@/components/cookie-consent';
import { adsAllowedOn, adsenseClient, adsenseEnabled } from '@/lib/ads';

/**
 * Bloco de anúncio do Google AdSense. Fica 100% desligado (não renderiza nada) enquanto:
 * - NEXT_PUBLIC_ADSENSE_ENABLED não for "true" ou o ID de editor não for válido;
 * - a página for um painel (lista em src/lib/ads.ts);
 * - a pessoa não tiver aceitado "Publicidade" no aviso de cookies;
 * - não houver um `slot` real criado no AdSense.
 * Regras de posicionamento: só em páginas de conteúdo, longe de botões (sacola, "adicionar", WhatsApp).
 */
export function AdSlot({
  slot,
  format = 'auto',
  responsive = true,
  className = '',
}: {
  slot?: string;
  format?: 'auto' | 'fluid' | 'rectangle';
  responsive?: boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const [consented, setConsented] = useState(false);
  const pushed = useRef(false);

  useEffect(() => {
    const sync = () => setConsented(readCookieConsent()?.ads === true);
    sync();
    window.addEventListener(CONSENT_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, sync);
  }, []);

  const active = adsenseEnabled && Boolean(slot) && adsAllowedOn(pathname) && consented;

  useEffect(() => {
    if (!active || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // O AdSense ainda não carregou ou bloqueador de anúncios: o espaço fica vazio.
    }
  }, [active]);

  if (!active) return null;

  return (
    <aside
      className={`ad-slot-wrapper ${className}`}
      aria-label="Publicidade"
      style={{ margin: '32px auto', textAlign: 'center', minHeight: '100px', maxWidth: '100%', overflow: 'hidden' }}
    >
      <span
        style={{ display: 'block', fontSize: '10px', color: '#9c8094', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '6px' }}
      >
        Publicidade
      </span>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={adsenseClient}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={responsive ? 'true' : 'false'}
      />
    </aside>
  );
}

export default AdSlot;
