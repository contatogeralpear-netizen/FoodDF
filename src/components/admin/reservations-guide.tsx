'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, Compass } from 'lucide-react';

export type GuideStep = {
  title: string;
  text: string;
  done: boolean;
  action?: { label: string; onClick: () => void };
};

/** Passo a passo curto para o restaurante configurar as reservas. Cada passo se marca sozinho quando fica pronto. */
export function ReservationsGuide({ restaurantId, steps }: { restaurantId: string; steps: GuideStep[] }) {
  const key = `fooddf-guia-reservas-${restaurantId}`;
  const doneCount = steps.filter(s => s.done).length;
  const allDone = doneCount === steps.length;
  const [open, setOpen] = useState(true);

  // Lembra se o restaurante fechou o guia neste aparelho; com tudo pronto, começa fechado.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(key);
    } catch {}
    setOpen(saved ? saved === 'open' : !allDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      window.localStorage.setItem(key, next ? 'open' : 'closed');
    } catch {}
  }

  const next = steps.findIndex(s => !s.done);

  return (
    <section className={`reservations-guide ${open ? 'is-open' : ''}`} aria-labelledby="reservations-guide-title">
      <button type="button" className="reservations-guide-head" aria-expanded={open} onClick={toggle}>
        <Compass size={19} />
        <span id="reservations-guide-title">
          <strong>Como configurar suas reservas</strong>
          <small>{allDone ? 'Tudo pronto. Abra quando quiser rever os passos.' : `${doneCount} de ${steps.length} passos prontos`}</small>
        </span>
        <span className="reservations-guide-bar" aria-hidden="true">
          <i style={{ width: `${(doneCount / steps.length) * 100}%` }} />
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && (
        <ol className="reservations-guide-steps">
          {steps.map((s, i) => (
            <li key={s.title} className={`${s.done ? 'is-done' : ''} ${i === next ? 'is-next' : ''}`}>
              <span className="reservations-guide-num" aria-hidden="true">
                {s.done ? <Check size={14} /> : i + 1}
              </span>
              <div>
                <strong>
                  {s.title}
                  {s.done && <span className="sr-only"> (pronto)</span>}
                </strong>
                <p>{s.text}</p>
                {s.action && !s.done && (
                  <button type="button" className="text-button" onClick={s.action.onClick}>
                    {s.action.label} <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
