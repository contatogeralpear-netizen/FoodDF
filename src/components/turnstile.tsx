'use client';

import { useEffect, useRef } from 'react';

// Verificação "não sou robô" da Cloudflare (Turnstile) nas telas de login e cadastro.
// O token vai para o Supabase Auth, que confere com a chave secreta cadastrada lá.
// Sem NEXT_PUBLIC_TURNSTILE_SITE_KEY o quadro não aparece e o login segue como antes.
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window { turnstile?: TurnstileApi }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile indisponível')));
    script.onerror = () => { scriptPromise = null; reject(new Error('Turnstile indisponível')); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/**
 * Mostra o quadro de verificação. `onToken` recebe o token (ou '' quando expira ou falha).
 * Mude `resetKey` depois de cada envio: o token só vale uma vez.
 */
export function Turnstile({ onToken, resetKey = 0, className }: { onToken: (token: string) => void; resetKey?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const callback = useRef(onToken);

  useEffect(() => { callback.current = onToken; }, [onToken]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !box.current) return;
    let cancelled = false;
    loadTurnstile()
      .then(api => {
        if (cancelled || !box.current) return;
        widget.current = api.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          language: 'pt-br',
          theme: 'auto',
          size: 'flexible',
          callback: (token: string) => callback.current(token),
          'expired-callback': () => callback.current(''),
          'error-callback': () => callback.current(''),
        });
      })
      .catch(() => callback.current(''));
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  useEffect(() => {
    if (resetKey && widget.current && window.turnstile) {
      callback.current('');
      window.turnstile.reset(widget.current);
    }
  }, [resetKey]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={box} className={className} style={{ minHeight: 65 }} />;
}
