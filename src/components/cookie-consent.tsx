'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';

const STORAGE_KEY = 'fooddf_cookie_consent_v1';
export const CONSENT_CHANGED_EVENT = 'fooddf:consent-changed';
const CONSENT_OPEN_EVENT = 'fooddf:consent-open';

export type CookieConsentValue = { necessary: true; analytics: boolean; ads: boolean; date: string };

/** Lê a escolha salva. `null` = a pessoa ainda não respondeu ao aviso. */
export function readCookieConsent(): CookieConsentValue | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentValue>;
    return { necessary: true, analytics: Boolean(parsed.analytics), ads: parsed.ads === true, date: String(parsed.date || '') };
  } catch {
    return null;
  }
}

// "Aceitar todos" libera medição de audiência (Google Analytics) e publicidade (AdSense); "Apenas necessários" não libera nada.
function saveConsent(all: boolean) {
  const value: CookieConsentValue = { necessary: true, analytics: all, ads: all, date: new Date().toISOString() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {}
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: value }));
}

/** Botão da página de Cookies que reabre o aviso para a pessoa mudar a escolha. */
export function CookiePreferencesButton() {
  return (
    <button
      type="button"
      className="button outline"
      style={{ marginTop: 12 }}
      onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}
    >
      Gerenciar minhas preferências de cookies
    </button>
  );
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!readCookieConsent()) setVisible(true);
    const open = () => setVisible(true);
    window.addEventListener(CONSENT_OPEN_EVENT, open);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, open);
  }, []);

  const choose = (all: boolean) => {
    saveConsent(all);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      className="cookie-consent-banner"
      role="region"
      aria-label="Aviso de Privacidade e Cookies"
      style={{
        position: 'fixed',
        bottom: '20px',
        left: '20px',
        right: '20px',
        maxWidth: '560px',
        margin: '0 auto',
        background: '#ffffff',
        border: '1px solid #ebdcd5',
        borderRadius: '16px',
        padding: '20px',
        boxShadow: '0 12px 36px rgba(44, 18, 35, 0.16)',
        zIndex: 40,
        fontFamily: 'inherit',
        color: '#2c1223',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
        <div style={{ color: '#ff5900', flexShrink: 0, marginTop: '2px' }}>
          <ShieldCheck size={24} />
        </div>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: '15px', fontWeight: 800, margin: '0 0 6px', color: '#2c1223' }}>
            Sua privacidade é nossa prioridade
          </h2>
          <p style={{ fontSize: '12px', lineHeight: 1.5, color: '#553549', margin: '0 0 14px' }}>
            Usamos cookies necessários para a sacola de pedidos e o login. Se você aceitar, também usaremos cookies do Google
            para medir a audiência (Google Analytics) e, quando houver anúncios, para publicidade. Você pode mudar a escolha quando quiser. Veja a{' '}
            <a href="/privacidade" style={{ color: '#c2410c', fontWeight: 700, textDecoration: 'underline' }}>
              Política de Privacidade (LGPD)
            </a>{' '}
            e as{' '}
            <a href="/cookies" style={{ color: '#c2410c', fontWeight: 700, textDecoration: 'underline' }}>
              Preferências de Cookies
            </a>.
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => choose(true)}
              style={{
                background: '#cc4400',
                color: '#ffffff',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Aceitar todos
            </button>
            <button
              type="button"
              onClick={() => choose(false)}
              style={{
                background: '#f8f2eb',
                color: '#553549',
                border: '1px solid #ebdcd5',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Apenas necessários
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => choose(false)}
          aria-label="Fechar aviso"
          style={{ background: 'none', border: 'none', color: '#9c8094', cursor: 'pointer', padding: '4px' }}
        >
          <X size={18} />
        </button>
      </div>
    </aside>
  );
}

export default CookieConsent;
