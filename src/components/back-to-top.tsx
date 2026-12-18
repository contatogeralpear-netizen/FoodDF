'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp } from 'lucide-react';

/** Botão flutuante "voltar ao topo" (só no computador; o CSS o esconde em telas até 850px). */
export default function BackToTop() {
  const pathname = usePathname() || '';
  const [visible, setVisible] = useState(false);
  const hidden = pathname.startsWith('/painel') || pathname.startsWith('/adminmaster') || /^\/[^/]+\/(garcom|cozinha)\/?$/.test(pathname);

  useEffect(() => {
    if (hidden) return;
    const onScroll = () => setVisible(window.scrollY > 500);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [hidden]);

  if (hidden) return null;

  return (
    <button
      type="button"
      className={`back-to-top ${visible ? 'is-visible' : ''}`}
      aria-label="Voltar ao topo"
      title="Voltar ao topo"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      onClick={() => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      }}
    >
      <ArrowUp size={22} strokeWidth={2.6} />
    </button>
  );
}
