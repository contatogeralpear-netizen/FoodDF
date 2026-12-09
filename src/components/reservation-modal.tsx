'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CalendarCheck, CalendarDays, CheckCircle2, Clock, Info, Minus, PartyPopper, Phone, Plus, Users, X } from 'lucide-react';
import type { Restaurant } from '@/lib/domain';
import { formatReservationDate, OCCASIONS, partyLabel, reservationDays, reservationTimes } from '@/lib/reservations';

type Step = 'when' | 'details' | 'done';

/** Popup "Realizar reserva": pessoas, dia e horário → dados → obrigado. */
export function ReservationModal({ restaurant, onClose }: { restaurant: Restaurant; onClose: () => void }) {
  const days = useMemo(() => reservationDays(restaurant.openingHours), [restaurant.openingHours]);
  const [step, setStep] = useState<Step>('when');
  const [people, setPeople] = useState(2);
  const [date, setDate] = useState(() => days.find(d => d.open && reservationTimes(restaurant.openingHours, d.date).length)?.date || days[0].date);
  const [time, setTime] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [occasion, setOccasion] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef<string | null>(null);
  const times = useMemo(() => reservationTimes(restaurant.openingHours, date), [restaurant.openingHours, date]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('fooddf-reservation-contact') || 'null');
      if (saved && typeof saved.name === 'string') setName(saved.name);
      if (saved && typeof saved.phone === 'string') setPhone(saved.phone);
    } catch {}
  }, []);

  const summary = `${partyLabel(people)} · ${formatReservationDate(date, { weekday: 'short', day: '2-digit', month: 'short' })}${time ? ` · ${time}` : ''}`;

  async function submit() {
    setError('');
    if (name.trim().length < 2) return setError('Informe seu nome.');
    if (!/^(?:55)?[1-9]{2}\d{8,9}$/.test(phone.replace(/\D/g, ''))) return setError('Informe um WhatsApp válido com DDD.');
    setBusy(true);
    try {
      requestId.current ??= crypto.randomUUID();
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: requestId.current, restaurantId: restaurant.id, name: name.trim(), phone, email: email.trim(), partySize: people, date, time, occasion, notes: notes.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Não foi possível registrar a reserva. Tente novamente.');
      try {
        localStorage.setItem('fooddf-reservation-contact', JSON.stringify({ name: name.trim(), phone }));
      } catch {}
      setStep('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível registrar a reserva.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal reservation-modal" role="dialog" aria-modal="true" aria-labelledby="reservation-title" onClick={e => e.stopPropagation()}>
        <button className="modal-close icon-button" autoFocus aria-label="Fechar reserva" onClick={onClose}>
          <X />
        </button>

        {step !== 'done' && (
          <header className="reservation-head">
            <span className="reservation-head-icon" aria-hidden="true">
              <CalendarCheck size={22} />
            </span>
            <div>
              <small>Reserva de mesa</small>
              <h2 id="reservation-title">{restaurant.name}</h2>
            </div>
          </header>
        )}

        {step !== 'done' && (
          <ol className="reservation-steps" aria-label="Etapas da reserva">
            <li className={step === 'when' ? 'active' : 'done'}>1. Quando</li>
            <li className={step === 'details' ? 'active' : ''}>2. Seus dados</li>
          </ol>
        )}

        {step === 'when' && (
          <>
            <div className="reservation-block">
              <h3>
                <Users size={16} /> Quantas pessoas?
              </h3>
              <div className="reservation-people">
                <button type="button" aria-label="Menos pessoas" disabled={people <= 1} onClick={() => setPeople(p => Math.max(1, p - 1))}>
                  <Minus size={18} />
                </button>
                <strong aria-live="polite">{partyLabel(people)}</strong>
                <button type="button" aria-label="Mais pessoas" disabled={people >= 50} onClick={() => setPeople(p => Math.min(50, p + 1))}>
                  <Plus size={18} />
                </button>
              </div>
            </div>

            <div className="reservation-block">
              <h3>
                <CalendarDays size={16} /> Escolha o dia
              </h3>
              <div className="reservation-days" role="radiogroup" aria-label="Dia da reserva">
                {days.map(d => (
                  <button
                    key={d.date}
                    type="button"
                    role="radio"
                    aria-checked={date === d.date}
                    disabled={!d.open}
                    className={date === d.date ? 'selected' : ''}
                    title={d.open ? undefined : 'Fechado neste dia'}
                    onClick={() => {
                      setDate(d.date);
                      setTime('');
                    }}
                  >
                    <small>{d.weekday}</small>
                    <b>{d.day}</b>
                    <small>{d.open ? d.month : 'Fechado'}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="reservation-block">
              <h3>
                <Clock size={16} /> Horário
              </h3>
              {times.length ? (
                <div className="reservation-times" role="radiogroup" aria-label="Horário da reserva">
                  {times.map(t => (
                    <button key={t} type="button" role="radio" aria-checked={time === t} className={time === t ? 'selected' : ''} onClick={() => setTime(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="reservation-empty">Não há horários disponíveis neste dia. Escolha outra data.</p>
              )}
            </div>

            {(restaurant.reservationInfo || restaurant.reservationContact) && (
              <div className="reservation-info">
                <Info size={16} />
                <div>
                  {restaurant.reservationInfo && <p>{restaurant.reservationInfo}</p>}
                  {restaurant.reservationContact && (
                    <p>
                      <Phone size={13} /> Dúvidas: <strong>{restaurant.reservationContact}</strong>
                    </p>
                  )}
                </div>
              </div>
            )}

            <button className="button primary wide" disabled={!time} onClick={() => setStep('details')}>
              {time ? `Continuar · ${summary}` : 'Escolha um horário'}
            </button>
          </>
        )}

        {step === 'details' && (
          <>
            <div className="reservation-summary">
              <button type="button" className="text-button" onClick={() => setStep('when')}>
                <ArrowLeft size={15} /> Alterar
              </button>
              <strong>{summary}</strong>
            </div>
            <div className="reservation-fields">
              <label className="field">
                <span>Nome completo</span>
                <input value={name} maxLength={100} autoComplete="name" onChange={e => setName(e.target.value)} placeholder="Como devemos chamar você?" />
              </label>
              <label className="field">
                <span>WhatsApp</span>
                <input value={phone} inputMode="tel" autoComplete="tel" maxLength={20} onChange={e => setPhone(e.target.value)} placeholder="(61) 99999-9999" />
              </label>
              <label className="field">
                <span>E-mail (opcional)</span>
                <input value={email} type="email" autoComplete="email" maxLength={200} onChange={e => setEmail(e.target.value)} placeholder="voce@email.com" />
              </label>
            </div>
            <div className="reservation-block">
              <h3>
                <PartyPopper size={16} /> É uma ocasião especial? (opcional)
              </h3>
              <div className="reservation-occasions">
                {OCCASIONS.map(o => (
                  <button key={o} type="button" aria-pressed={occasion === o} className={occasion === o ? 'selected' : ''} onClick={() => setOccasion(occasion === o ? '' : o)}>
                    {o}
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              <span>Observações (opcional)</span>
              <textarea rows={2} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ex.: cadeira para bebê, mesa na área externa…" />
            </label>
            {error && (
              <p className="reservation-error" role="alert">
                {error}
              </p>
            )}
            <button className="button primary wide" disabled={busy} onClick={() => void submit()}>
              {busy ? 'Enviando reserva…' : 'Confirmar reserva'}
            </button>
          </>
        )}

        {step === 'done' && (
          <div className="reservation-done" role="status">
            <span className="reservation-done-icon" aria-hidden="true">
              <CheckCircle2 size={44} />
            </span>
            <h2 id="reservation-title">Obrigado, {name.trim().split(/\s+/)[0]}!</h2>
            <p className="reservation-done-lead">Sua reserva foi recebida pelo {restaurant.name}.</p>
            <div className="reservation-done-card">
              <strong>{summary}</strong>
              {occasion && <small>{occasion}</small>}
            </div>
            <p>
              Até <strong>1 hora antes</strong> do horário agendado, vamos enviar uma mensagem no seu WhatsApp para confirmar a reserva.
            </p>
            <p className="reservation-done-thanks">Obrigado pela preferência. Estamos esperando por você! 🧡</p>
            <button className="button primary wide" onClick={onClose}>
              Voltar ao cardápio
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
