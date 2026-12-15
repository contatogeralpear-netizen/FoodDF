'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  Armchair,
  BarChart3,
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
  UserCheck,
  UserX,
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
import { tableConflict, tableOptions, type RestaurantTable } from '@/lib/tables';
import { useTables } from './use-tables';
import { SeatModal, TablesPanel } from './tables-panel';
import { ReservationsGuide, type GuideStep } from './reservations-guide';

const RESERVATION_DURATIONS = [60, 90, 120, 150, 180, 240];
const durationLabel = (m: number) => (m % 60 ? `${Math.floor(m / 60)}h${m % 60}` : `${m / 60}h`) + (m === 120 ? ' (recomendado)' : '');
import { TablesHistory } from './tables-history';

type Tab = 'list' | 'tables' | 'history';
const TABS: { id: Tab; label: string; Icon: typeof CalendarCheck }[] = [
  { id: 'list', label: 'Reservas', Icon: CalendarCheck },
  { id: 'tables', label: 'Mesas', Icon: Armchair },
  { id: 'history', label: 'Ocupação', Icon: BarChart3 },
];
/** Carrega as reservas dos últimos 120 dias em diante (histórico de faltas e próximas). */
const LOAD_SINCE_DAYS = 120;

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
    reservation_auto_tables: restaurant.reservation_auto_tables !== false,
    reservation_duration: restaurant.reservation_duration || 120,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [paused, setPaused] = useState(restaurant.reservations_paused === true);
  const [savingPause, setSavingPause] = useState(false);
  const [tab, setTab] = useState<Tab>('list');
  const [arriving, setArriving] = useState<Reservation | null>(null);
  const tablesApi = useTables(restaurant.id);
  const loadTables = tablesApi.load;

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) {
        setLoading(true);
        setError('');
      }
      const since = new Date(Date.now() - LOAD_SINCE_DAYS * 86_400_000);
      const sinceIso = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
      const { data, error } = await adminClient()
        .from('reservations')
        .select('*')
        .eq('restaurant_id', restaurant.id)
        .gte('reserved_date', sinceIso)
        .order('reserved_date', { ascending: true })
        .order('reserved_time', { ascending: true })
        .limit(2000);
      if (error) {
        if (!quiet) setError('Não foi possível carregar as reservas. Tente atualizar.');
      } else setItems((data || []) as Reservation[]);
      if (!quiet) setLoading(false);
    },
    [restaurant.id]
  );

  useEffect(() => {
    if (!unlimited) return;
    void load();
    void loadTables().then(err => err && setError(err));
  }, [unlimited, load, loadTables]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Nas abas do salão, atualiza mesas e reservas a cada 30s (outro aparelho pode ter mudado).
  useEffect(() => {
    if (!unlimited || tab === 'list') return;
    const t = setInterval(() => {
      void loadTables(true);
      void load(true);
    }, 30_000);
    return () => clearInterval(t);
  }, [unlimited, tab, load, loadTables]);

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
      guests: items.filter(r => r.reserved_date === today && r.status !== 'cancelled' && r.status !== 'no_show').reduce((s, r) => s + r.party_size, 0),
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
      reservation_duration: Math.min(360, Math.max(30, Math.round(settings.reservation_duration || 120))),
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

  const tables = tablesApi.tables;
  const activeTables = tables.filter(t => t.active);
  const tablesMode = settings.reservation_auto_tables && activeTables.length > 0;
  const maxSeats = activeTables.reduce((m, t) => Math.max(m, t.seats), 0);
  const tableLabel = (id?: string | null) => tables.find(t => t.id === id)?.label;

  const markSeated = (reservationId: string, tableId: string | null) =>
    setItems(old => old.map(r => (r.id === reservationId ? { ...r, status: 'seated', table_id: tableId ?? r.table_id } : r)));

  function arrive(r: Reservation) {
    if (activeTables.length) setArriving(r);
    else void patch(r.id, { status: 'seated' }, `${r.customer_name.split(' ')[0]} chegou.`);
  }

  const assignTable = (r: Reservation, tableId: string) =>
    void patch(r.id, { table_id: tableId || null }, tableId ? `Reserva ligada à ${tableLabel(tableId)}.` : 'Reserva sem mesa.');

  // Abre as configurações (na aba Reservas) e rola até elas.
  const goToSettings = () => {
    setTab('list');
    window.setTimeout(() => document.getElementById('reservation-settings')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  const savedLimits =
    (restaurant.reservation_auto_tables !== false && activeTables.length > 0) ||
    (restaurant.reservation_daily_limit || 0) > 0 ||
    (restaurant.reservation_slot_limit || 0) > 0;
  const guideSteps: GuideStep[] = [
    {
      title: 'Ligue as reservas no cardápio',
      text: 'Em Configurações de reserva, marque "Receber reservas pelo cardápio" e salve. O botão "Realizar reserva" aparece no seu cardápio.',
      done: restaurant.reservations_enabled !== false,
      action: { label: 'Ir para as configurações', onClick: goToSettings },
    },
    {
      title: 'Cadastre suas mesas',
      text: 'Na aba Mesas, use "Criar várias" para montar o salão de uma vez: quantidade, lugares de cada mesa e área (Salão, Varanda...).',
      done: activeTables.length > 0,
      action: { label: 'Abrir a aba Mesas', onClick: () => setTab('tables') },
    },
    {
      title: 'Defina as vagas',
      text: 'Com "Vagas automáticas pelas mesas", cada reserva ocupa uma mesa que caiba o grupo. Escolha quanto tempo cada reserva fica na mesa (2h é o comum) e salve.',
      done: savedLimits,
      action: { label: 'Ajustar as vagas', onClick: goToSettings },
    },
    {
      title: 'Personalize o que o cliente vê',
      text: 'Preencha "Informações exibidas ao cliente" (tolerância, regras) e o contato para dúvidas. Revise o modelo da mensagem de confirmação.',
      done: Boolean((restaurant.reservation_info || '').trim() || (restaurant.reservation_contact || '').trim()),
      action: { label: 'Preencher as informações', onClick: goToSettings },
    },
    {
      title: 'No dia: confirme e receba o cliente',
      text: 'Até 1h antes, clique em "Enviar mensagem" para confirmar pelo WhatsApp. Quando o cliente chegar, use "Chegou" ou "Sentar cliente" na mesa dele.',
      done: items.some(r => r.status === 'confirmed' || r.status === 'seated'),
    },
  ];

  const tabsBar = (
    <div className="reservations-tabs" role="tablist" aria-label="Reservas e mesas">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
          <Icon size={17} /> {label}
          {id === 'tables' && activeTables.length > 0 && (
            <span className="reservations-tab-count">
              {activeTables.filter(t => !t.occupied_since).length}/{activeTables.length}
            </span>
          )}
        </button>
      ))}
    </div>
  );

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

      <ReservationsGuide restaurantId={restaurant.id} steps={guideSteps} />

      {tabsBar}

      {tab === 'tables' && (
        <TablesPanel
          api={tablesApi}
          reservations={items}
          now={now}
          flash={flash}
          onError={setError}
          onReservationSeated={(id, tableId) => markSeated(id, tableId)}
        />
      )}

      {tab === 'history' && <TablesHistory tables={tables} sessions={tablesApi.sessions} reservations={items} now={now} />}

      {tab === 'list' && (
      <>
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
                const open = r.status === 'pending' || r.status === 'confirmed';
                const canArrive = open && r.reserved_date === today;
                const late = open && at.getTime() < now.getTime() - 15 * 60 * 1000;
                const canPickTable = open && activeTables.length > 0 && at.getTime() >= now.getTime() - 2 * 60 * 60 * 1000;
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
                        {!canPickTable && tableLabel(r.table_id) && (
                          <span className="reservation-table-chip">
                            <Armchair size={14} /> {tableLabel(r.table_id)}
                          </span>
                        )}
                      </p>
                      {canPickTable && <TableSelect r={r} tables={tables} reservations={items} onChange={id => assignTable(r, id)} />}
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
                      {(r.status === 'pending' || r.status === 'cancelled') && (
                        <button type="button" className="button outline small" onClick={() => void patch(r.id, { status: 'confirmed' }, 'Reserva confirmada.')}>
                          <Check size={15} /> Confirmar
                        </button>
                      )}
                      {canArrive && (
                        <button type="button" className="button outline small reservation-arrive-btn" onClick={() => arrive(r)}>
                          <UserCheck size={15} /> Chegou
                        </button>
                      )}
                      {late && (
                        <button
                          type="button"
                          className="button outline small"
                          onClick={() => void patch(r.id, { status: 'no_show' }, `${r.customer_name.split(' ')[0]} marcado como não compareceu.`)}
                        >
                          <UserX size={15} /> Não veio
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

        <aside id="reservation-settings" className="admin-card reservations-settings">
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
              ou escolha outro dia ou outro horário&quot;. Reservas canceladas e clientes que não compareceram liberam a vaga.
            </p>
            <label className="reservations-toggle">
              <input
                type="checkbox"
                checked={settings.reservation_auto_tables}
                onChange={e => setSettings(s => ({ ...s, reservation_auto_tables: e.target.checked }))}
              />
              <span>
                <strong>Vagas automáticas pelas mesas</strong>
                <small>Cada reserva ocupa uma mesa que caiba o grupo. Criou, excluiu ou desativou mesas, as vagas mudam sozinhas.</small>
              </span>
            </label>
            {tablesMode ? (
              <div className="reservations-tables-limit">
                <p>
                  <Armchair size={15} /> <b>{activeTables.length}</b> {activeTables.length === 1 ? 'mesa ativa' : 'mesas ativas'} (
                  {activeTables.reduce((s, t) => s + t.seats, 0)} lugares, a maior para {maxSeats}). Um horário fica esgotado quando não sobra mesa
                  livre para o grupo. Grupos acima de {maxSeats} pessoas são orientados a falar com você.
                </p>
                <label className="field">
                  <span>Tempo de cada reserva na mesa</span>
                  <select
                    value={settings.reservation_duration}
                    onChange={e => setSettings(s => ({ ...s, reservation_duration: Number(e.target.value) }))}
                  >
                    {RESERVATION_DURATIONS.map(m => (
                      <option key={m} value={m}>
                        {durationLabel(m)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : settings.reservation_auto_tables ? (
              <p className="admin-muted">
                <Armchair size={14} /> Cadastre suas mesas na aba <b>Mesas</b> para as vagas seguirem o salão. Até lá, vale o limite por horário abaixo.
              </p>
            ) : null}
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
              {!tablesMode && (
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
              )}
            </div>
            <small className="admin-muted">Deixe em branco para não limitar.</small>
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
      </>
      )}

      {arriving && (
        <SeatModal
          tables={tables}
          reservations={items}
          now={now}
          initialReservationId={arriving.id}
          initialTableId={arriving.table_id || undefined}
          onClose={() => setArriving(null)}
          onConfirm={async (tableId, guests, name, reservationId) => {
            const res = await tablesApi.seat(tableId, guests, name, reservationId);
            if (res.error) return res.error;
            if (reservationId) markSeated(reservationId, tableId);
            setArriving(null);
            flash(`${name.split(' ')[0] || 'Cliente'} chegou e está na ${res.table?.label || 'mesa'}.`);
            return null;
          }}
          onArriveOnly={async () => {
            const ok = await patch(arriving.id, { status: 'seated' }, `${arriving.customer_name.split(' ')[0]} chegou.`);
            if (ok) setArriving(null);
          }}
        />
      )}

      {editing && (
        <EditReservationModal
          value={editing}
          tables={tables}
          reservations={items}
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
                table_id: v.table_id || null,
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

/** Escolha da mesa da reserva: as que cabem o grupo primeiro; mesas já reservadas no horário ficam bloqueadas. */
function TableSelect({
  r,
  tables,
  reservations,
  onChange,
  inline = true,
}: {
  r: Reservation;
  tables: RestaurantTable[];
  reservations: Reservation[];
  onChange: (tableId: string) => void;
  inline?: boolean;
}) {
  const options = tableOptions(tables, r, reservations);
  const current = tables.find(t => t.id === r.table_id);
  const select = (
    <select value={r.table_id || ''} onChange={e => onChange(e.target.value)} aria-label={`Mesa da reserva de ${r.customer_name}`}>
      <option value="">{inline ? 'Escolher mesa…' : 'Sem mesa'}</option>
      {current && !current.active && <option value={current.id}>{current.label} (desativada)</option>}
      {options.map(({ table, fits, conflict }) => (
        <option key={table.id} value={table.id} disabled={Boolean(conflict) && table.id !== r.table_id}>
          {table.label} · {table.seats} {table.seats === 1 ? 'lugar' : 'lugares'}
          {table.area ? ` · ${table.area}` : ''}
          {conflict ? ` — reservada ${hhmm(conflict.reserved_time)} (${conflict.customer_name.split(' ')[0]})` : !fits ? ' — pequena para o grupo' : ''}
        </option>
      ))}
    </select>
  );
  if (!inline) return select;
  return (
    <label className={`reservation-table-select ${r.table_id ? 'has-table' : ''}`}>
      <Armchair size={14} />
      {select}
    </label>
  );
}

function EditReservationModal({
  value,
  tables,
  reservations,
  onClose,
  onSave,
}: {
  value: Reservation;
  tables: RestaurantTable[];
  reservations: Reservation[];
  onClose: () => void;
  onSave: (v: Reservation) => Promise<void>;
}) {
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
        {tables.length > 0 && (
          <label className="field">
            <span>Mesa</span>
            <TableSelect r={v} tables={tables} reservations={reservations} inline={false} onChange={id => set('table_id', id || null)} />
          </label>
        )}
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
            const clash = v.table_id ? tableConflict(v.table_id, v, reservations) : undefined;
            if (clash && v.status !== 'cancelled' && v.status !== 'no_show')
              return setErr(`Esta mesa já tem a reserva de ${clash.customer_name} às ${hhmm(clash.reserved_time)}. Escolha outra mesa ou outro horário.`);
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
