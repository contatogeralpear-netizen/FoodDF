'use client';

import { useId, useState } from 'react';
import { ArrowRight, Calculator } from 'lucide-react';
import { SIGNUP_HREF } from '@/lib/home-content';

const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

function clamp(raw: string, max: number) {
  const value = Number(raw.replace(',', '.'));
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, max);
}

/** Simulador de quanto a comissão de um app de delivery tira do caixa por mês e por ano. */
export default function CommissionCalculator() {
  const id = useId();
  const [orders, setOrders] = useState('300');
  const [ticket, setTicket] = useState('60');
  const [rate, setRate] = useState('20');

  const monthly = clamp(orders, 100000) * clamp(ticket, 10000) * (clamp(rate, 100) / 100);
  const yearly = monthly * 12;

  return (
    <div className="hl-calc" data-track="calculadora-comissao" aria-labelledby={`${id}-title`}>
      <div className="hl-calc-head">
        <span className="hl-calc-icon" aria-hidden="true"><Calculator size={22} /></span>
        <h3 id={`${id}-title`}>Quanto a comissão custa para você?</h3>
      </div>
      <div className="hl-calc-fields">
        <label className="hl-calc-field">
          <span>Pedidos por mês</span>
          <input inputMode="numeric" value={orders} onChange={e => setOrders(e.target.value.replace(/[^\d]/g, ''))} />
        </label>
        <label className="hl-calc-field">
          <span>Ticket médio (R$)</span>
          <input inputMode="decimal" value={ticket} onChange={e => setTicket(e.target.value.replace(/[^\d,.]/g, ''))} />
        </label>
        <label className="hl-calc-field">
          <span>Comissão do app (%)</span>
          <input inputMode="decimal" value={rate} onChange={e => setRate(e.target.value.replace(/[^\d,.]/g, ''))} />
        </label>
      </div>
      <div className="hl-calc-result" aria-live="polite">
        <p>Com comissão, saem do seu caixa</p>
        <strong>{brl(monthly)} <small>por mês</small></strong>
        <p className="hl-calc-year">{brl(yearly)} em um ano.</p>
      </div>
      <div className="hl-calc-fooddf">
        <span>No FOODDF</span>
        <strong>R$ 0 de comissão</strong>
      </div>
      <a className="hl-btn hl-btn-primary hl-btn-wide" href={SIGNUP_HREF}>
        Quero ficar com 100% das vendas <ArrowRight size={18} />
      </a>
      <p className="hl-calc-note">Simulação. Use os números do seu restaurante e a taxa que está no seu contrato.</p>
    </div>
  );
}
