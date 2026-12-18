'use client';

import { useEffect, useState } from 'react';
import { AlarmClock, Gift, RefreshCw } from 'lucide-react';

const PLAN_NAMES: Record<string, string> = {
  'plano-20-itens': 'Plano até 20 itens',
  'plano-50-itens': 'Plano até 50 itens',
  'plano-ilimitado': 'Plano Ilimitado',
};

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

const two = (n: number) => String(n).padStart(2, '0');

function endLabel(endsAt: Date) {
  // O plano vale até o fim do último dia: mostra esse dia (23:59), não a meia-noite seguinte.
  const last = new Date(endsAt.getTime() - 1000);
  return last.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Contagem regressiva até o vencimento do plano (ou do teste grátis).
 * Não há cobrança automática: sem novo pagamento até o fim, o painel volta ao plano padrão.
 */
export function PlanCountdown({
  plan,
  endsAt,
  isTrial,
  variant,
  onRenew,
  onExpired,
}: {
  plan: string;
  endsAt: string | null;
  isTrial: boolean;
  variant: 'strip' | 'card';
  onRenew?: () => void;
  onExpired?: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const end = endsAt ? new Date(endsAt) : null;
  const endTime = end && !Number.isNaN(end.getTime()) ? end.getTime() : null;

  useEffect(() => {
    if (!endTime) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [endTime]);

  const left = endTime ? endTime - now : 0;
  useEffect(() => {
    if (endTime && left <= 0) onExpired?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endTime, left <= 0]);

  if (!endTime || !PLAN_NAMES[plan]) return null;
  const t = parts(left);
  const urgent = left < 3 * 86400000;
  const name = isTrial ? `Teste grátis do ${PLAN_NAMES[plan]}` : PLAN_NAMES[plan];
  const warning = isTrial
    ? 'Para continuar com todos os recursos, pague o plano por Pix ou cartão antes do fim do teste. Sem pagamento, o painel volta ao padrão (até 10 itens, sem Mesas, Reservas, Garçons e Cozinha).'
    : 'Não há cobrança automática. Se o pagamento não for feito até o vencimento, o painel volta ao padrão (até 10 itens, sem os recursos do plano). Nada é excluído: os itens excedentes ficam congelados.';
  const Icon = isTrial ? Gift : AlarmClock;

  if (variant === 'strip') {
    return (
      <div className={`plan-countdown-strip ${urgent ? 'is-urgent' : ''}`} role="status">
        <Icon size={16} aria-hidden="true" />
        <span>
          <strong>{name}</strong> vence em{' '}
          <b className="plan-countdown-inline">{t.days > 0 ? `${t.days}d ` : ''}{two(t.hours)}:{two(t.minutes)}:{two(t.seconds)}</b>
          <span className="plan-countdown-hint"> · sem pagamento, o painel volta ao padrão</span>
        </span>
        {onRenew && (
          <button type="button" className="plan-countdown-action" onClick={onRenew}>
            {isTrial ? 'Assinar plano' : 'Renovar'}
          </button>
        )}
      </div>
    );
  }

  return (
    <section className={`plan-countdown-card ${urgent ? 'is-urgent' : ''}`} aria-label="Tempo até o vencimento do plano">
      <div className="plan-countdown-head">
        <Icon size={20} aria-hidden="true" />
        <div>
          <strong>{name}</strong>
          <small>Vence em {endLabel(new Date(endTime))}</small>
        </div>
      </div>
      <div className="plan-countdown-clock" aria-live="off">
        {[
          [t.days, t.days === 1 ? 'dia' : 'dias'],
          [t.hours, 'horas'],
          [t.minutes, 'min'],
          [t.seconds, 'seg'],
        ].map(([value, label]) => (
          <div key={label as string}>
            <b>{two(value as number)}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <p>{warning}</p>
      {onRenew && (
        <button type="button" className="button primary" onClick={onRenew}>
          <RefreshCw size={15} /> {isTrial ? 'Pagar plano agora' : 'Renovar por mais 30 dias'}
        </button>
      )}
    </section>
  );
}
