'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CalendarCheck, CalendarDays, CalendarX2, CheckCircle2, Clock, Info, Lock, Minus, PartyPopper, Phone, Plus, Users, X } from 'lucide-react';
import type { Restaurant } from '@/lib/domain';
import {
  formatReservationDate,
  OCCASIONS,
  partyLabel,
  remainingSpots,
  reservationDays,
  reservationTimes,
  RESERVATIONS_FULL_MESSAGE,
  RESERVATIONS_PAUSED_MESSAGE,
  type ReservationAvailability,
  usesTables,
  maxTableSeats,
} from '@/lib/reservations';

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
  const [av, setAv] = useState<ReservationAvailability | null>(null);
  const [fullNotice, setFullNotice] = useState('');
  const paused = av ? av.paused || !av.enabled : Boolean(restaurant.reservationsPaused);

  const loadAvailability = useCallback(async () => {
    try {
      const res = await fetch(`/api/reservations?restaurantId=${encodeURIComponent(restaurant.id)}`, { cache: 'no-store' });
      if (res.ok) setAv((await res.json()) as ReservationAvailability);
    } catch {}
  }, [restaurant.id]);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  // Dia lotado (limite por dia) ou sem nenhum horário com vaga.
  const dayFull = useCallback(
    (d: string) => {
      if (!av) return false;
      const { day } = remainingSpots(av, d);
      if (day === 0) return true;
      if (av.slotLimit > 0 || usesTables(av)) {
        const list = reservationTimes(restaurant.openingHours, d);
        return list.length > 0 && list.every(t => remainingSpots(av, d, t, people).slot === 0);
      }
      return false;
    },
    [av, restaurant.openingHours, people]
  );
  const maxSeats = maxTableSeats(av);

  // Mesas menores que o grupo escolhido: ajusta o grupo à maior mesa e solta um horário que lotou.
  useEffect(() => {
    if (maxSeats > 0 && people > maxSeats) setPeople(maxSeats);
  }, [maxSeats, people]);
  useEffect(() => {
    if (time && remainingSpots(av, date, time, people).slot === 0) setTime('');
  }, [av, date, time, people]);

  // Quando as vagas chegam, sai de um dia lotado para o próximo com vaga.
  useEffect(() => {
    if (!av || !dayFull(date)) return;
    const next = days.find(d => d.open && !dayFull(d.date) && reservationTimes(restaurant.openingHours, d.date).length);
    if (next) {
      setDate(next.date);
      setTime('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [av]);

  const spots = remainingSpots(av, date, time || undefined, people);
  const selectedDayFull = dayFull(date);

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
      if (!res.ok && (data.code === 'full' || data.code === 'paused')) {
        // Alguém pegou a última vaga (ou as reservas foram travadas) enquanto o cliente preenchia.
        setFullNotice(data.code === 'full' ? data.error || RESERVATIONS_FULL_MESSAGE : '');
        setTime('');
        setStep('when');
        void loadAvailability();
        return;
      }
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

        {paused && step !== 'done' && (
          <div className="reservation-closed" role="status">
            <span className="reservation-closed-icon" aria-hidden="true">
              <Lock size={30} />
            </span>
            <h3>{RESERVATIONS_PAUSED_MESSAGE}</h3>
            <p>Tente novamente mais tarde.{restaurant.reservationContact ? ' Se preferir, fale com o restaurante:' : ''}</p>
            {restaurant.reservationContact && (
              <p>
                <Phone size={13} /> <strong>{restaurant.reservationContact}</strong>
              </p>
            )}
            <button className="button primary wide" onClick={onClose}>
              Voltar ao cardápio
            </button>
          </div>
        )}

        {!paused && step !== 'done' && (
          <ol className="reservation-steps" aria-label="Etapas da reserva">
            <li className={step === 'when' ? 'active' : 'done'}>1. Quando</li>
            <li className={step === 'details' ? 'active' : ''}>2. Seus dados</li>
          </ol>
        )}

        {!paused && step === 'when' && (
          <>
            {fullNotice && (
              <p className="reservation-error" role="alert">
                {fullNotice}
              </p>
            )}
            <div className="reservation-block">
              <h3>
                <Users size={16} /> Quantas pessoas?
              </h3>
              <div className="reservation-people">
                <button type="button" aria-label="Menos pessoas" disabled={people <= 1} onClick={() => setPeople(p => Math.max(1, p - 1))}>
                  <Minus size={18} />
                </button>
                <strong aria-live="polite">{partyLabel(people)}</strong>
                <button
                  type="button"
                  aria-label="Mais pessoas"
                  disabled={people >= (maxSeats || 50)}
                  onClick={() => setPeople(p => Math.min(maxSeats || 50, p + 1))}
                >
                  <Plus size={18} />
                </button>
              </div>
              {maxSeats > 0 && people >= maxSeats && (
                <p className="reservation-people-hint">
                  Nossas mesas são para até {partyLabel(maxSeats)}. Para grupos maiores, fale com o restaurante.
                </p>
              )}
            </div>

            <div className="reservation-block">
              <h3>
                <CalendarDays size={16} /> Escolha o dia
              </h3>
              <div className="reservation-days" role="radiogroup" aria-label="Dia da reserva">
                {days.map(d => {
                  const full = d.open && dayFull(d.date);
                  return (
                  <button
                    key={d.date}
                    type="button"
                    role="radio"
                    aria-checked={date === d.date}
                    disabled={!d.open || full}
                    className={`${date === d.date ? 'selected' : ''} ${full ? 'is-full' : ''}`}
                    title={!d.open ? 'Fechado neste dia' : full ? 'Sem vagas neste dia' : undefined}
                    onClick={() => {
                      setDate(d.date);
                      setTime('');
                      setFullNotice('');
                    }}
                  >
                    <small>{d.weekday}</small>
                    <b>{d.day}</b>
                    <small>{!d.open ? 'Fechado' : full ? 'Lotado' : d.month}</small>
                  </button>
                  );
                })}
              </div>
            </div>

            <div className="reservation-block">
              <h3>
                <Clock size={16} /> Horário
                {spots.day !== null && !selectedDayFull && (
                  <span className="reservation-spots">
                    {spots.day === 1 ? 'Resta 1 vaga neste dia' : `Restam ${spots.day} vagas neste dia`}
                  </span>
                )}
              </h3>
              {times.length && selectedDayFull ? (
                <div className="reservation-full">
                  <CalendarX2 size={20} />
                  <p>{RESERVATIONS_FULL_MESSAGE}</p>
                </div>
              ) : times.length ? (
                <div className="reservation-times" role="radiogroup" aria-label="Horário da reserva">
                  {times.map(t => {
                    const left = remainingSpots(av, date, t, people).slot;
                    return (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={time === t}
                        disabled={left === 0}
                        className={`${time === t ? 'selected' : ''} ${left === 0 ? 'is-full' : ''}`}
                        title={left === 0 ? 'Sem vagas neste horário' : left !== null ? `${left} ${left === 1 ? 'vaga' : 'vagas'}` : undefined}
                        onClick={() => {
                          setTime(t);
                          setFullNotice('');
                        }}
                      >
                        {t}
                        {left === 0 ? <small>Esgotado</small> : left !== null && left <= 3 ? <small>{left === 1 ? '1 vaga' : `${left} vagas`}</small> : null}
                      </button>
                    );
                  })}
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

        {!paused && step === 'details' && (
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
