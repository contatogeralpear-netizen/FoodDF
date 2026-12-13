'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  CalendarCheck,
  CalendarDays,
  Check,
  Clock,
  Lock,
  LockOpen,
  MessageCircle,
  Pencil,
  PartyPopper,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Ticket,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { adminClient, type AdminRestaurant } from '@/lib/admin';
import {
  confirmationDeadline,
  DEFAULT_RESERVATION_MESSAGE,
  formatReservationDate,
  hhmm,
  partyLabel,
  renderReservationMessage,
  RESERVATION_STATUS,
  whatsappLink,
  type Reservation,
  type ReservationStatus,
} from '@/lib/reservations';
import { formatPhone } from '@/lib/domain';
import { PremiumLock, RESERVATIONS_LOCK } from './premium-lock';

type Filter = 'upcoming' | 'today' | 'past' | 'all';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'upcoming', label: 'Próximas' },
  { id: 'today', label: 'Hoje' },
  { id: 'past', label: 'Passadas' },
  { id: 'all', label: 'Todas' },
];

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const reservationAt = (r: Reservation) => new Date(`${r.reserved_date}T${hhmm(r.reserved_time)}:00-03:00`);
const timeOf = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function ReservationsPanel({
  restaurant,
  unlimited,
  onUpgrade,
  onRestaurantSaved,
}: {
  restaurant: AdminRestaurant;
  unlimited: boolean;
  onUpgrade: () => void;
  onRestaurantSaved: (r: AdminRestaurant) => void;
}) {
  const [items, setItems] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<Filter>('upcoming');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [messaging, setMessaging] = useState<{ r: Reservation; text: string } | null>(null);
  const [deleting, setDeleting] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [settings, setSettings] = useState({
    reservations_enabled: restaurant.reservations_enabled !== false,
    reservation_info: restaurant.reservation_info || '',
    reservation_contact: restaurant.reservation_contact || '',
    reservation_message: restaurant.reservation_message || DEFAULT_RESERVATION_MESSAGE,
    reservation_daily_limit: restaurant.reservation_daily_limit || 0,
    reservation_slot_limit: restaurant.reservation_slot_limit || 0,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [paused, setPaused] = useState(restaurant.reservations_paused === true);
  const [savingPause, setSavingPause] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error } = await adminClient()
      .from('reservations')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .order('reserved_date', { ascending: true })
      .order('reserved_time', { ascending: true })
      .limit(500);
    if (error) setError('Não foi possível carregar as reservas. Tente atualizar.');
    else setItems((data || []) as Reservation[]);
    setLoading(false);
  }, [restaurant.id]);

  useEffect(() => {
    if (unlimited) void load();
  }, [unlimited, load]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const today = todayIso();
  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('pt-BR');
    const list = items.filter(r => {
      const at = reservationAt(r);
      if (filter === 'today' && r.reserved_date !== today) return false;
      if (filter === 'upcoming' && at.getTime() < now.getTime() - 2 * 60 * 60 * 1000) return false;
      if (filter === 'past' && at.getTime() >= now.getTime()) return false;
      return !q || `${r.customer_name} ${r.customer_phone}`.toLocaleLowerCase('pt-BR').includes(q);
    });
    return filter === 'past' ? list.reverse() : list;
  }, [items, filter, search, today, now]);

  const counts = useMemo(
    () => ({
      today: items.filter(r => r.reserved_date === today && r.status !== 'cancelled').length,
      pending: items.filter(r => r.status === 'pending' && reservationAt(r) > now).length,
      guests: items.filter(r => r.reserved_date === today && r.status !== 'cancelled').reduce((s, r) => s + r.party_size, 0),
    }),
    [items, today, now]
  );

  if (!unlimited) return <PremiumLock {...RESERVATIONS_LOCK} onUpgrade={onUpgrade} />;

  async function patch(id: string, values: Partial<Reservation>, msg: string) {
    const { data, error } = await adminClient()
      .from('reservations')
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('restaurant_id', restaurant.id)
      .select()
      .single();
    if (error) {
      setError('Não foi possível salvar a reserva. Tente novamente.');
      return false;
    }
    setItems(old => old.map(r => (r.id === id ? (data as Reservation) : r)));
    flash(msg);
    return true;
  }

  async function remove(id: string) {
    const { error } = await adminClient().from('reservations').delete().eq('id', id).eq('restaurant_id', restaurant.id);
    if (error) return setError('Não foi possível excluir a reserva.');
    setItems(old => old.filter(r => r.id !== id));
    setDeleting('');
    flash('Reserva excluída.');
  }

  async function togglePause() {
    setSavingPause(true);
    setError('');
    const next = !paused;
    const { data, error } = await adminClient().from('restaurants').update({ reservations_paused: next }).eq('id', restaurant.id).select().single();
    setSavingPause(false);
    if (error) return setError('Não foi possível alterar a trava das reservas. Tente novamente.');
    setPaused(next);
    onRestaurantSaved(data as AdminRestaurant);
    flash(next ? 'Reservas travadas. O cardápio não aceita novas reservas.' : 'Reservas liberadas novamente.');
  }

  async function saveSettings() {
    setSavingSettings(true);
    setError('');
    const limit = (n: number) => (Number.isFinite(n) ? Math.min(1000, Math.max(0, Math.floor(n))) : 0);
    const payload = {
      ...settings,
      reservation_daily_limit: limit(settings.reservation_daily_limit),
      reservation_slot_limit: limit(settings.reservation_slot_limit),
      reservation_info: settings.reservation_info.trim(),
      reservation_contact: settings.reservation_contact.trim(),
      reservation_message: settings.reservation_message.trim(),
    };
    const { data, error } = await adminClient().from('restaurants').update(payload).eq('id', restaurant.id).select().single();
    setSavingSettings(false);
    if (error) return setError('Não foi possível salvar as configurações de reserva.');
    onRestaurantSaved(data as AdminRestaurant);
    flash('Configurações de reserva salvas.');
  }

  const openMessage = (r: Reservation) =>
    setMessaging({ r, text: renderReservationMessage(settings.reservation_message, r, restaurant.name) });

  return (
    <div className="reservations-panel">
      {notice && (
        <div className="reservations-notice" role="status">
          <Check size={17} /> {notice}
        </div>
      )}
      {error && (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      )}

      {paused && (
        <div className="reservations-paused-banner" role="status">
          <Lock size={20} />
          <p>
            <strong>Reservas travadas.</strong> Quem clicar em &quot;Realizar reserva&quot; vê a mensagem &quot;No momento as reservas estão
            indisponíveis&quot;.
          </p>
          <button type="button" className="button outline small" disabled={savingPause} onClick={() => void togglePause()}>
            <LockOpen size={15} /> Destravar
          </button>
        </div>
      )}

      <div className="reservations-stats">
        <span>
          <CalendarCheck size={20} />
          <b>{counts.today}</b>
          {settings.reservation_daily_limit > 0
            ? ` de ${settings.reservation_daily_limit} ${settings.reservation_daily_limit === 1 ? 'reserva' : 'reservas'} hoje`
            : ' reservas hoje'}
        </span>
        <span>
          <Users size={20} />
          <b>{counts.guests}</b> pessoas esperadas hoje
        </span>
        <span className={counts.pending ? 'is-alert' : ''}>
          <AlarmClock size={20} />
          <b>{counts.pending}</b> aguardando confirmação
        </span>
        {settings.reservation_daily_limit > 0 && (
          <span className={counts.today >= settings.reservation_daily_limit ? 'is-alert' : ''}>
            <Ticket size={20} />
            <b>{Math.max(0, settings.reservation_daily_limit - counts.today)}</b> vagas livres hoje
          </span>
        )}
      </div>

      <div className="reservations-tip">
        <AlarmClock size={18} />
        <p>
          <strong>Confirme 1h antes:</strong> até 1 hora antes de cada reserva, envie a mensagem de confirmação pelo WhatsApp (botão
          &quot;Enviar mensagem&quot;). O cliente já foi avisado que vai receber essa mensagem. Reservas confirmadas faltam muito menos.
        </p>
      </div>

      <div className="reservations-layout">
        <section className="admin-card reservations-list-card">
          <div className="reservations-toolbar">
            <div className="admin-category-tabs">
              {FILTERS.map(f => (
                <button key={f.id} className={filter === f.id ? 'active' : ''} onClick={() => setFilter(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
            <label className="reservations-search">
              <Search size={17} />
              <input placeholder="Buscar nome ou WhatsApp" aria-label="Buscar reserva" value={search} onChange={e => setSearch(e.target.value)} />
            </label>
            <button type="button" className="icon-button" aria-label="Atualizar reservas" onClick={() => void load()} disabled={loading}>
              <RefreshCw size={17} />
            </button>
          </div>

          {loading ? (
            <p className="admin-muted">Carregando reservas…</p>
          ) : !filtered.length ? (
            <div className="admin-empty-small">
              <CalendarDays size={27} />
              <h3>{items.length ? 'Nenhuma reserva neste filtro' : 'Nenhuma reserva ainda'}</h3>
              <p>{items.length ? 'Escolha outro filtro ou busque pelo nome.' : 'Quando um cliente reservar pelo seu cardápio, ela aparece aqui.'}</p>
            </div>
          ) : (
            <ul className="reservations-list">
              {filtered.map(r => {
                const at = reservationAt(r);
                const deadline = confirmationDeadline(r);
                const upcoming = at > now;
                const timeToConfirm = r.status === 'pending' && upcoming && now.getTime() >= deadline.getTime() - 3 * 60 * 60 * 1000;
                return (
                  <li key={r.id} className={`reservation-item is-${r.status}`}>
                    <div className="reservation-item-when">
                      <b>{hhmm(r.reserved_time)}</b>
                      <small>{formatReservationDate(r.reserved_date, { weekday: 'short', day: '2-digit', month: 'short' })}</small>
                    </div>
                    <div className="reservation-item-info">
                      <div className="reservation-item-title">
                        <strong>{r.customer_name}</strong>
                        <span className={`reservation-status is-${r.status}`}>{RESERVATION_STATUS[r.status]}</span>
                      </div>
                      <p>
                        <span>
                          <Users size={14} /> {partyLabel(r.party_size)}
                        </span>
                        <a href={`tel:+${r.customer_phone.startsWith('55') ? r.customer_phone : `55${r.customer_phone}`}`}>
                          <Phone size={14} /> {formatPhone(r.customer_phone.replace(/^55(?=\d{10,11}$)/, ''))}
                        </a>
                        {r.occasion && (
                          <span>
                            <PartyPopper size={14} /> {r.occasion}
                          </span>
                        )}
                      </p>
                      {r.customer_email && <small>{r.customer_email}</small>}
                      {r.notes && <small className="reservation-item-notes">“{r.notes}”</small>}
                      {r.status === 'pending' && upcoming && (
                        <small className={`reservation-deadline ${timeToConfirm ? 'is-now' : ''}`}>
                          <Clock size={13} /> {timeToConfirm ? 'Hora de confirmar! ' : ''}Envie a confirmação até {timeOf(deadline)}
                          {deadline.toDateString() !== now.toDateString() ? ` de ${deadline.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : ''}
                        </small>
                      )}
                    </div>
                    <div className="reservation-item-actions">
                      <button type="button" className="button primary small" onClick={() => openMessage(r)}>
                        <MessageCircle size={15} /> Enviar mensagem
                      </button>
                      {r.status !== 'confirmed' && (
                        <button type="button" className="button outline small" onClick={() => void patch(r.id, { status: 'confirmed' }, 'Reserva confirmada.')}>
                          <Check size={15} /> Confirmar
                        </button>
                      )}
                      <button type="button" className="icon-button" aria-label={`Editar reserva de ${r.customer_name}`} onClick={() => setEditing(r)}>
                        <Pencil size={16} />
                      </button>
                      {deleting === r.id ? (
                        <span className="reservation-delete-confirm">
                          <button type="button" className="button small reservation-delete-btn" onClick={() => void remove(r.id)}>
                            Excluir
                          </button>
                          <button type="button" className="icon-button" aria-label="Manter reserva" onClick={() => setDeleting('')}>
                            <X size={16} />
                          </button>
                        </span>
                      ) : (
                        <button type="button" className="icon-button" aria-label={`Excluir reserva de ${r.customer_name}`} onClick={() => setDeleting(r.id)}>
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="admin-card reservations-settings">
          <h2>Configurações de reserva</h2>
          <div className={`reservations-lock ${paused ? 'is-paused' : ''}`}>
            <span>
              {paused ? <Lock size={18} /> : <LockOpen size={18} />}
              <span>
                <strong>{paused ? 'Reservas travadas' : 'Reservas liberadas'}</strong>
                <small>
                  {paused
                    ? 'Ninguém consegue reservar até você destravar.'
                    : 'Trave para parar de receber reservas na hora, sem esconder o botão.'}
                </small>
              </span>
            </span>
            <button type="button" className={`button small ${paused ? 'primary' : 'outline'}`} disabled={savingPause} onClick={() => void togglePause()}>
              {paused ? (
                <>
                  <LockOpen size={15} /> Destravar
                </>
              ) : (
                <>
                  <Lock size={15} /> Travar reservas
                </>
              )}
            </button>
          </div>
          <label className="reservations-toggle">
            <input
              type="checkbox"
              checked={settings.reservations_enabled}
              onChange={e => setSettings(s => ({ ...s, reservations_enabled: e.target.checked }))}
            />
            <span>
              <strong>Receber reservas pelo cardápio</strong>
              <small>Mostra o botão &quot;Realizar reserva&quot; ao lado de &quot;Favoritar&quot;.</small>
            </span>
          </label>
          <div className="reservations-limits">
            <h3>
              <Ticket size={16} /> Limite de vagas
            </h3>
            <p className="admin-muted">
              Conforme os clientes reservam, as vagas diminuem. Quando acabam, o cliente vê: &quot;Não temos vagas disponíveis. Volte mais tarde
              ou escolha outro dia ou outro horário&quot;. Deixe 0 para não limitar. Reservas canceladas liberam a vaga.
            </p>
            <div className="admin-fields two">
              <label className="field">
                <span>Reservas por dia</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  inputMode="numeric"
                  value={settings.reservation_daily_limit || ''}
                  placeholder="Sem limite"
                  onChange={e => setSettings(s => ({ ...s, reservation_daily_limit: Number(e.target.value) || 0 }))}
                />
              </label>
              <label className="field">
                <span>Reservas por horário</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  inputMode="numeric"
                  value={settings.reservation_slot_limit || ''}
                  placeholder="Sem limite"
                  onChange={e => setSettings(s => ({ ...s, reservation_slot_limit: Number(e.target.value) || 0 }))}
                />
              </label>
            </div>
          </div>
          <label className="field">
            <span>Informações exibidas ao cliente</span>
            <textarea
              rows={3}
              maxLength={1000}
              value={settings.reservation_info}
              onChange={e => setSettings(s => ({ ...s, reservation_info: e.target.value }))}
              placeholder="Ex.: Tolerância de 15 minutos. Mesas para grupos acima de 10 pessoas, fale com a gente."
            />
          </label>
          <label className="field">
            <span>Contato para dúvidas</span>
            <input
              maxLength={120}
              value={settings.reservation_contact}
              onChange={e => setSettings(s => ({ ...s, reservation_contact: e.target.value }))}
              placeholder="Ex.: (61) 99999-9999"
            />
          </label>
          <label className="field">
            <span>Modelo da mensagem de confirmação</span>
            <textarea
              rows={8}
              maxLength={1000}
              value={settings.reservation_message}
              onChange={e => setSettings(s => ({ ...s, reservation_message: e.target.value }))}
            />
          </label>
          <p className="admin-muted reservations-placeholders">
            Use <code>{'{nome}'}</code>, <code>{'{data}'}</code>, <code>{'{hora}'}</code>, <code>{'{pessoas}'}</code> e <code>{'{restaurante}'}</code>: eles são trocados pelos dados de cada reserva.
          </p>
          <div className="reservations-settings-actions">
            <button type="button" className="text-button" onClick={() => setSettings(s => ({ ...s, reservation_message: DEFAULT_RESERVATION_MESSAGE }))}>
              <RotateCcw size={14} /> Restaurar modelo
            </button>
            <button type="button" className="button primary" disabled={savingSettings} onClick={() => void saveSettings()}>
              <Save size={16} /> {savingSettings ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </aside>
      </div>

      {editing && (
        <EditReservationModal
          value={editing}
          onClose={() => setEditing(null)}
          onSave={async v => {
            const ok = await patch(
              v.id,
              {
                customer_name: v.customer_name.trim(),
                customer_phone: v.customer_phone.replace(/\D/g, ''),
                customer_email: v.customer_email.trim(),
                party_size: v.party_size,
                reserved_date: v.reserved_date,
                reserved_time: hhmm(v.reserved_time),
                occasion: v.occasion.trim(),
                notes: v.notes.trim(),
                status: v.status,
              },
              'Reserva atualizada.'
            );
            if (ok) setEditing(null);
          }}
        />
      )}

      {messaging && (
        <div className="modal-backdrop" onClick={() => setMessaging(null)}>
          <section className="modal reservation-message-modal" role="dialog" aria-modal="true" aria-labelledby="reservation-message-title" onClick={e => e.stopPropagation()}>
            <button className="modal-close icon-button" autoFocus aria-label="Fechar" onClick={() => setMessaging(null)}>
              <X />
            </button>
            <h2 id="reservation-message-title">Mensagem para {messaging.r.customer_name}</h2>
            <p className="admin-muted">Revise o texto antes de enviar. Ele abre no WhatsApp pronto para mandar.</p>
            <textarea rows={9} maxLength={1500} value={messaging.text} onChange={e => setMessaging(m => (m ? { ...m, text: e.target.value } : m))} />
            <a
              className="button primary wide"
              href={whatsappLink(messaging.r.customer_phone, messaging.text)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMessaging(null)}
            >
              <MessageCircle size={17} /> Abrir no WhatsApp
            </a>
          </section>
        </div>
      )}
    </div>
  );
}

function EditReservationModal({ value, onClose, onSave }: { value: Reservation; onClose: () => void; onSave: (v: Reservation) => Promise<void> }) {
  const [v, setV] = useState<Reservation>({ ...value, reserved_time: hhmm(value.reserved_time) });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = <K extends keyof Reservation>(k: K, val: Reservation[K]) => setV(old => ({ ...old, [k]: val }));
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal reservation-edit-modal" role="dialog" aria-modal="true" aria-labelledby="reservation-edit-title" onClick={e => e.stopPropagation()}>
        <button className="modal-close icon-button" autoFocus aria-label="Fechar" onClick={onClose}>
          <X />
        </button>
        <h2 id="reservation-edit-title">Editar reserva</h2>
        <div className="admin-fields two">
          <label className="field">
            <span>Nome</span>
            <input value={v.customer_name} maxLength={100} onChange={e => set('customer_name', e.target.value)} />
          </label>
          <label className="field">
            <span>WhatsApp</span>
            <input value={v.customer_phone} maxLength={20} onChange={e => set('customer_phone', e.target.value)} />
          </label>
          <label className="field">
            <span>Data</span>
            <input type="date" value={v.reserved_date} onChange={e => set('reserved_date', e.target.value)} />
          </label>
          <label className="field">
            <span>Horário</span>
            <input type="time" value={v.reserved_time} onChange={e => set('reserved_time', e.target.value)} />
          </label>
          <label className="field">
            <span>Pessoas</span>
            <input type="number" min={1} max={50} value={v.party_size} onChange={e => set('party_size', Number(e.target.value))} />
          </label>
          <label className="field">
            <span>Situação</span>
            <select value={v.status} onChange={e => set('status', e.target.value as ReservationStatus)}>
              {(Object.keys(RESERVATION_STATUS) as ReservationStatus[]).map(s => (
                <option key={s} value={s}>
                  {RESERVATION_STATUS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>E-mail</span>
            <input value={v.customer_email} maxLength={200} onChange={e => set('customer_email', e.target.value)} />
          </label>
          <label className="field">
            <span>Ocasião</span>
            <input value={v.occasion} maxLength={60} onChange={e => set('occasion', e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Observações</span>
          <textarea rows={2} maxLength={500} value={v.notes} onChange={e => set('notes', e.target.value)} />
        </label>
        {err && (
          <p className="reservation-error" role="alert">
            {err}
          </p>
        )}
        <button
          className="button primary wide"
          disabled={busy}
          onClick={async () => {
            setErr('');
            if (v.customer_name.trim().length < 2) return setErr('Informe o nome.');
            if (!/^(?:55)?[1-9]{2}\d{8,9}$/.test(v.customer_phone.replace(/\D/g, ''))) return setErr('Informe um WhatsApp válido com DDD.');
            if (!v.reserved_date || !/^\d{2}:\d{2}$/.test(v.reserved_time)) return setErr('Informe data e horário.');
            if (!Number.isInteger(v.party_size) || v.party_size < 1 || v.party_size > 50) return setErr('Pessoas: de 1 a 50.');
            setBusy(true);
            await onSave(v);
            setBusy(false);
          }}
        >
          <Save size={16} /> Salvar alterações
        </button>
      </section>
    </div>
  );
}
