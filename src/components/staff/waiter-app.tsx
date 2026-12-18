'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Bell,
  BellRing,
  Check,
  ChefHat,
  ClipboardList,
  Clock3,
  CreditCard,
  LayoutGrid,
  LoaderCircle,
  LogOut,
  Minus,
  Plus,
  Smartphone,
  Search,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { money, type Product } from '@/lib/domain';
import { cartItems } from '@/lib/cart';
import { cleanIngredients, splitCartKey } from '@/lib/ingredients';
import { cleanPizza, pizzaFromPrice } from '@/lib/pizza';
import {
  PAYMENT_LABEL,
  PERIOD_LABEL,
  TICKET_STATUS_LABEL,
  clock,
  dateTime,
  itemDetailText,
  minutesSince,
  notifyBrowser,
  playStaffSound,
  splitBill,
  startVisiblePolling,
  type PaymentMethod,
  type Period,
  type TabItem,
  type TableTab,
  type TicketItem,
  type TicketStatus,
} from '@/lib/staff';
import { IngredientsModal } from '../ingredients-modal';
import { PizzaModal } from '../pizza-modal';
import { StaffLogin, staffFetch } from './staff-login';

/* ------------------------------------------------------------------ tipos */

type Me = {
  restaurant: { id: string; name: string; slug: string; logo: string | null };
  waiter: { id: string; name: string; kind: 'fixed' | 'temporary' };
  settings: { service_fee_percent: number };
  expires_at: string;
};

type BoardTable = {
  id: string;
  label: string;
  seats: number;
  area: string;
  shape: string;
  occupied_since: string | null;
  guests: number | null;
  cleaning_since: string | null;
  next_reservation: string | null;
  tab: null | {
    id: string;
    status: 'open' | 'closed';
    mine: boolean;
    waiter_name: string;
    opened_at: string;
    guests: number;
    total: number | null;
    pending: number;
    ready: number;
  };
};

type BoardTicket = {
  id: string;
  tab_id: string;
  table_label: string;
  status: TicketStatus;
  items: TicketItem[];
  notes: string;
  created_at: string;
  started_at: string | null;
  ready_at: string | null;
  seen: boolean;
};

type Board = { tables: BoardTable[]; tickets: BoardTicket[] };

type MenuProduct = {
  id: string;
  name: string;
  description: string;
  price: number;
  promo_price: number | null;
  category: string;
  image: string;
  image_url: string | null;
  extras: { id: string; name: string; price: number }[] | null;
  ingredients: unknown;
  pizza: unknown;
};

type TabDetail = TableTab & { subtotal_now: number; items: (TabItem & { name: string; cancelled: boolean })[] };

type Stats = {
  count: number;
  total: number;
  tabs: { id: string; table_label: string; guests: number; opened_at: string; closed_at: string; payment_method: PaymentMethod; total: number }[];
  products: { name: string; quantity: number; total: number }[];
};

type Screen = 'tables' | 'orders' | 'stats';
type TableState = 'free' | 'mine' | 'other' | 'unassigned' | 'cleaning' | 'reserved';

function stateOf(t: BoardTable): TableState {
  if (t.tab?.status === 'closed' || t.cleaning_since) return 'cleaning';
  if (t.tab) return t.tab.mine ? 'mine' : 'other';
  if (t.occupied_since) return 'unassigned';
  if (t.next_reservation) {
    const [h, m] = t.next_reservation.split(':').map(Number);
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    const diff = h * 60 + m - (now.getHours() * 60 + now.getMinutes());
    if (diff <= 120 && diff >= -30) return 'reserved';
  }
  return 'free';
}

const STATE_LABEL: Record<TableState, string> = {
  free: 'Livre',
  mine: 'Minha mesa',
  other: 'Com colega',
  unassigned: 'Ocupada sem garçom',
  cleaning: 'Em limpeza',
  reserved: 'Reservada',
};

type CartLine = { qty: number; notes: string };

/* ------------------------------------------------------------------ app */

export default function WaiterApp({ slug, restaurantName }: { slug: string; restaurantName: string }) {
  const [state, setState] = useState<'loading' | 'login' | 'ready' | 'unavailable'>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [board, setBoard] = useState<Board>({ tables: [], tickets: [] });
  const [boardLoaded, setBoardLoaded] = useState(false);
  const [screen, setScreen] = useState<Screen>('tables');
  const [openTabId, setOpenTabId] = useState<string | null>(null);
  const [opening, setOpening] = useState<BoardTable | null>(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const alerted = useRef(new Set<string>());

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(t => (t === msg ? '' : t)), 3500);
  }, []);

  const loadMe = useCallback(async () => {
    const res = await staffFetch<Me>('/api/garcom?view=me');
    if (res.status === 503) return setState('unavailable');
    if (!res.data) return setState('login');
    setMe(res.data);
    setState('ready');
  }, []);

  const loadBoard = useCallback(async () => {
    const res = await staffFetch<Board>('/api/garcom?view=board');
    if (res.status === 401) return setState('login');
    if (res.data) {
      setBoard(res.data);
      setError('');
    } else setError(res.error);
    setBoardLoaded(true);
  }, []);

  useEffect(() => {
    void loadMe();
    if (typeof Notification !== 'undefined') setNotifPerm(Notification.permission);
  }, [loadMe]);

  useEffect(() => {
    if (state !== 'ready') return;
    void loadBoard();
    return startVisiblePolling(() => void loadBoard(), 4000);
  }, [state, loadBoard]);

  // Alerta de pedido pronto: som, vibração e notificação.
  const readyAlerts = useMemo(() => board.tickets.filter(t => t.status === 'ready' && !t.seen), [board.tickets]);
  useEffect(() => {
    const fresh = readyAlerts.filter(t => !alerted.current.has(t.id));
    if (!fresh.length) return;
    fresh.forEach(t => alerted.current.add(t.id));
    playStaffSound('ready');
    try {
      navigator.vibrate?.([200, 100, 200]);
    } catch {
      /* opcional */
    }
    notifyBrowser('Pedido pronto', fresh.map(t => `Mesa ${t.table_label}`).join(', '));
  }, [readyAlerts]);

  async function post<T>(body: Record<string, unknown>) {
    const res = await staffFetch<T>('/api/garcom', { method: 'POST', body });
    if (res.status === 401) setState('login');
    return res;
  }

  async function login(code: string) {
    const res = await staffFetch('/api/garcom', { method: 'POST', body: { action: 'login', slug, code } });
    if (res.error) return res.error;
    await loadMe();
    return null;
  }

  async function logout() {
    await post({ action: 'logout' });
    setMe(null);
    setBoard({ tables: [], tickets: [] });
    setBoardLoaded(false);
    setOpenTabId(null);
    setState('login');
  }

  async function markSeen(ids: string[]) {
    if (!ids.length) return;
    setBoard(b => ({ ...b, tickets: b.tickets.map(t => (ids.includes(t.id) ? { ...t, seen: true } : t)) }));
    await post({ action: 'seen', ticketIds: ids });
  }

  async function served(ticketId: string) {
    setBoard(b => ({ ...b, tickets: b.tickets.map(t => (t.id === ticketId ? { ...t, status: 'done', seen: true } : t)) }));
    const res = await post({ action: 'served', ticketId });
    if (res.error) setError(res.error);
    void loadBoard();
  }

  async function openTable(table: BoardTable, guests: number) {
    const res = await post<TableTab>({ action: 'open', tableId: table.id, guests });
    if (res.error || !res.data) {
      setError(res.error);
      return;
    }
    setOpening(null);
    setOpenTabId(res.data.id);
    void loadBoard();
  }

  function onTable(t: BoardTable) {
    const s = stateOf(t);
    if (s === 'mine' || (s === 'cleaning' && t.tab?.mine)) {
      setOpenTabId(t.tab!.id);
      return;
    }
    if (s === 'other') return flash(`A ${t.label} está com ${t.tab!.waiter_name}. Peça ao gerente para transferir.`);
    if (s === 'cleaning') return flash(`A ${t.label} está em limpeza.`);
    setOpening(t);
  }

  async function enableNotifications() {
    try {
      const p = await Notification.requestPermission();
      setNotifPerm(p);
    } catch {
      setNotifPerm('denied');
    }
  }

  if (state === 'loading') return <main className="staff-loading">Carregando…</main>;
  if (state === 'unavailable')
    return (
      <main className="staff-loading">
        <p>O painel do garçom ainda não está disponível. Fale com o gerente.</p>
      </main>
    );
  if (state === 'login' || !me)
    return <StaffLogin title="Painel do garçom" subtitle="Digite o seu código de acesso para abrir as mesas e lançar os pedidos." restaurantName={restaurantName} onLogin={login} />;

  const wrongStore = me.restaurant.slug !== slug;
  const myTables = board.tables.filter(t => t.tab?.mine);
  const activeTickets = board.tickets.filter(t => t.status !== 'done' && t.status !== 'cancelled');

  return (
    <div className="staff-shell is-waiter">
      <header className="staff-topbar">
        <div>
          <span className="staff-avatar">{me.waiter.name.slice(0, 1).toUpperCase()}</span>
          <div className="staff-who">
            <strong>{me.waiter.name}</strong>
            <span>{me.restaurant.name}</span>
          </div>
        </div>
        <div className="staff-topbar-actions">
          {notifPerm === 'default' && (
            <button type="button" className="staff-btn is-ghost" onClick={() => void enableNotifications()}>
              <Bell size={17} /> Avisos
            </button>
          )}
          <button type="button" className="staff-btn is-ghost" onClick={() => void logout()} aria-label="Sair">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {wrongStore && <p className="staff-warning">Você está conectado ao restaurante {me.restaurant.name}. Saia para entrar em outro.</p>}

      {readyAlerts.length > 0 && (
        <div className="staff-ready-banner" role="alert">
          <BellRing size={22} />
          <div>
            <strong>{readyAlerts.length === 1 ? `Mesa ${readyAlerts[0].table_label}: pedido pronto!` : `${readyAlerts.length} pedidos prontos!`}</strong>
            <small>Retire na cozinha e leve à mesa.</small>
          </div>
          <button type="button" className="staff-btn is-light" onClick={() => void markSeen(readyAlerts.map(t => t.id))}>
            OK
          </button>
        </div>
      )}

      {error && (
        <p className="staff-error" role="alert">
          {error} <button type="button" onClick={() => setError('')} aria-label="Fechar aviso"><X size={14} /></button>
        </p>
      )}

      <main className="staff-main">
        {screen === 'tables' && (
          <TablesScreen tables={board.tables} loaded={boardLoaded} myCount={myTables.length} onTable={onTable} />
        )}
        {screen === 'orders' && <OrdersScreen tickets={board.tickets} onServed={id => void served(id)} />}
        {screen === 'stats' && <StatsScreen />}
      </main>

      <nav className="staff-tabbar" aria-label="Menu do garçom">
        <button type="button" className={screen === 'tables' ? 'active' : ''} onClick={() => setScreen('tables')}>
          <LayoutGrid size={22} /> Mesas
        </button>
        <button type="button" className={screen === 'orders' ? 'active' : ''} onClick={() => setScreen('orders')}>
          <ClipboardList size={22} /> Pedidos {activeTickets.length > 0 && <b>{activeTickets.length}</b>}
        </button>
        <button type="button" className={screen === 'stats' ? 'active' : ''} onClick={() => setScreen('stats')}>
          <TrendingUp size={22} /> Atendimentos
        </button>
      </nav>

      {opening && <OpenTableModal table={opening} onClose={() => setOpening(null)} onOpen={g => openTable(opening, g)} />}

      {openTabId && (
        <TableScreen
          key={openTabId}
          tabId={openTabId}
          serviceFeePercent={Number(me.settings.service_fee_percent) || 0}
          tickets={board.tickets.filter(t => t.tab_id === openTabId)}
          post={post}
          onServed={id => void served(id)}
          onClose={() => {
            setOpenTabId(null);
            void loadBoard();
          }}
          onChanged={() => void loadBoard()}
          flash={flash}
        />
      )}

      {toast && (
        <div className="staff-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Mesas */

function TablesScreen({ tables, loaded, myCount, onTable }: { tables: BoardTable[]; loaded: boolean; myCount: number; onTable: (t: BoardTable) => void }) {
  const [area, setArea] = useState('Todas');
  const areas = useMemo(() => ['Todas', ...Array.from(new Set(tables.map(t => t.area)))], [tables]);
  const list = tables.filter(t => area === 'Todas' || t.area === area);
  const counts = useMemo(() => {
    const c: Record<TableState, number> = { free: 0, mine: 0, other: 0, unassigned: 0, cleaning: 0, reserved: 0 };
    for (const t of tables) c[stateOf(t)]++;
    return c;
  }, [tables]);

  if (!loaded) return <p className="staff-empty">Carregando as mesas…</p>;
  if (!tables.length)
    return (
      <div className="staff-empty">
        <p>Nenhuma mesa cadastrada ainda.</p>
        <small>O gerente cadastra as mesas no painel do restaurante, em Reservas → Mesas.</small>
      </div>
    );

  return (
    <section>
      <div className="staff-summary">
        <span><b>{counts.free}</b> livres</span>
        <span className="is-mine"><b>{myCount}</b> minhas</span>
        <span><b>{counts.other + counts.unassigned}</b> ocupadas</span>
        {counts.cleaning > 0 && <span><b>{counts.cleaning}</b> em limpeza</span>}
      </div>
      {areas.length > 2 && (
        <div className="staff-chips">
          {areas.map(a => (
            <button key={a} type="button" className={area === a ? 'active' : ''} onClick={() => setArea(a)}>
              {a}
            </button>
          ))}
        </div>
      )}
      <div className="staff-tables">
        {list.map(t => {
          const s = stateOf(t);
          return (
            <button key={t.id} type="button" className={`staff-table is-${s}`} onClick={() => onTable(t)}>
              <span className="staff-table-label">{t.label}</span>
              <span className="staff-table-state">{STATE_LABEL[s]}</span>
              <span className="staff-table-info">
                {s === 'mine' && t.tab ? (
                  <>
                    <Users size={13} /> {t.tab.guests} · {money(t.tab.total || 0)}
                  </>
                ) : s === 'other' && t.tab ? (
                  t.tab.waiter_name
                ) : s === 'reserved' ? (
                  `Reserva ${t.next_reservation}`
                ) : (
                  <>
                    <Users size={13} /> {t.seats} lugares
                  </>
                )}
              </span>
              {t.tab?.mine && t.tab.ready > 0 && <span className="staff-table-badge is-ready">Pronto</span>}
              {t.tab?.mine && !t.tab.ready && t.tab.pending > 0 && <span className="staff-table-badge">Na cozinha</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function OpenTableModal({ table, onClose, onOpen }: { table: BoardTable; onClose: () => void; onOpen: (guests: number) => Promise<void> }) {
  const [guests, setGuests] = useState(() => table.guests || Math.min(2, table.seats) || 1);
  const [busy, setBusy] = useState(false);
  const assume = Boolean(table.occupied_since);
  return (
    <div className="staff-sheet-backdrop" onClick={onClose}>
      <div className="staff-sheet" role="dialog" aria-modal="true" aria-labelledby="open-table-title" onClick={e => e.stopPropagation()}>
        <button type="button" className="staff-sheet-close" onClick={onClose} aria-label="Fechar">
          <X size={20} />
        </button>
        <h2 id="open-table-title">{assume ? `Assumir a ${table.label}` : `Abrir a ${table.label}`}</h2>
        <p className="staff-muted">
          {table.area} · {table.seats} lugares
          {table.next_reservation && ` · Reserva às ${table.next_reservation}`}
        </p>
        {assume ? (
          <p>O restaurante já sentou {table.guests} {table.guests === 1 ? 'pessoa' : 'pessoas'} nesta mesa. Assuma para lançar os pedidos.</p>
        ) : (
          <>
            <label className="staff-label">Quantas pessoas?</label>
            <div className="staff-stepper is-big">
              <button type="button" onClick={() => setGuests(g => Math.max(1, g - 1))} aria-label="Menos uma pessoa">
                <Minus size={22} />
              </button>
              <b>{guests}</b>
              <button type="button" onClick={() => setGuests(g => Math.min(99, g + 1))} aria-label="Mais uma pessoa">
                <Plus size={22} />
              </button>
            </div>
          </>
        )}
        <button
          type="button"
          className="staff-btn is-primary is-big"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onOpen(guests);
            setBusy(false);
          }}
        >
          {busy && <LoaderCircle className="spin" size={18} />} {assume ? 'Assumir mesa' : 'Abrir mesa'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Mesa aberta */

type Post = <T>(body: Record<string, unknown>) => Promise<{ data: T | null; error: string; status: number }>;

function toProduct(p: MenuProduct): Product {
  const pizza = cleanPizza(p.pizza);
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price: pizza ? pizzaFromPrice(pizza) : p.promo_price ?? p.price,
    originalPrice: !pizza && p.promo_price ? p.price : undefined,
    category: p.category,
    image: p.image_url || p.image,
    extras: p.extras || [],
    ingredients: cleanIngredients(p.ingredients),
    pizza,
  };
}

function TableScreen({
  tabId,
  serviceFeePercent,
  tickets,
  post,
  onServed,
  onClose,
  onChanged,
  flash,
}: {
  tabId: string;
  serviceFeePercent: number;
  tickets: BoardTicket[];
  post: Post;
  onServed: (id: string) => void;
  onClose: () => void;
  onChanged: () => void;
  flash: (msg: string) => void;
}) {
  const [tab, setTab] = useState<TabDetail | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [view, setView] = useState<'order' | 'menu'>('order');
  const [category, setCategory] = useState('Todas');
  const [search, setSearch] = useState('');
  const [pizzaProduct, setPizzaProduct] = useState<Product | null>(null);
  const [ingredientProduct, setIngredientProduct] = useState<Product | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [closing, setClosing] = useState(false);
  const [cancelItem, setCancelItem] = useState<TabDetail['items'][number] | null>(null);
  const requestId = useRef<string>(crypto.randomUUID());
  const ticketStatusKey = tickets.map(t => `${t.id}:${t.status}`).join('|');

  const loadTab = useCallback(async () => {
    const res = await staffFetch<TabDetail>(`/api/garcom?view=tab&id=${tabId}`);
    if (res.data) setTab(res.data);
    else setError(res.error);
  }, [tabId]);

  useEffect(() => {
    void loadTab();
  }, [loadTab, ticketStatusKey]);

  useEffect(() => {
    void staffFetch<{ products: MenuProduct[]; categories: string[] }>('/api/garcom?view=menu').then(res => {
      if (!res.data) return setError(res.error);
      const list = (res.data.products || []).map(toProduct);
      setProducts(list);
      const used = new Set(list.map(p => p.category));
      const ordered = (res.data.categories || []).filter(c => used.has(c));
      setCategories([...ordered, ...[...used].filter(c => !ordered.includes(c))]);
    });
  }, []);

  // Linhas da comanda atual (ainda não enviadas), com preço calculado pelo mesmo código do cardápio.
  const qtyMap = useMemo(() => Object.fromEntries(Object.entries(cart).map(([k, v]) => [k, v.qty])), [cart]);
  const lines = useMemo(() => cartItems(products, qtyMap), [products, qtyMap]);
  const cartTotal = lines.reduce((s, l) => s + l.price * (cart[l.id]?.qty || 0), 0);
  const cartCount = lines.reduce((s, l) => s + (cart[l.id]?.qty || 0), 0);

  const shown = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('pt-BR');
    return products.filter(p => (category === 'Todas' || p.category === category) && (!q || p.name.toLocaleLowerCase('pt-BR').includes(q)));
  }, [products, category, search]);

  function add(key: string, delta = 1) {
    setCart(c => {
      const cur = c[key]?.qty || 0;
      const next = Math.max(0, Math.min(20, cur + delta));
      const copy = { ...c };
      if (next === 0) delete copy[key];
      else copy[key] = { qty: next, notes: c[key]?.notes || '' };
      return copy;
    });
  }

  function pick(p: Product) {
    if (p.pizza) return setPizzaProduct(p);
    if ((p.ingredients && p.ingredients.length) || (p.extras && p.extras.length)) return setIngredientProduct(p);
    add(p.id);
    flash(`${p.name} adicionado.`);
  }

  async function send() {
    if (!tab || !lines.length) return;
    setSending(true);
    setError('');
    const items = lines.map(l => {
      const [productId, ...parts] = l.id.split('::');
      const split = splitCartKey(parts);
      return {
        productId,
        quantity: cart[l.id].qty,
        ...(split?.extraIds.length ? { extraIds: split.extraIds } : {}),
        ...(split?.choices.length ? { ingredients: split.choices } : {}),
        ...(split?.pizza ? { pizza: split.pizza } : {}),
        notes: cart[l.id].notes.trim().slice(0, 300),
      };
    });
    const res = await post({ action: 'send', tabId: tab.id, requestId: requestId.current, items, notes: '' });
    setSending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    requestId.current = crypto.randomUUID();
    setCart({});
    setView('order');
    flash('Pedido enviado para a cozinha!');
    await loadTab();
    onChanged();
  }

  const sentItems = tab?.items || [];
  const consumed = sentItems.filter(i => !i.cancelled).reduce((s, i) => s + i.total, 0);
  const pendingKitchen = tickets.filter(t => t.status === 'queued' || t.status === 'preparing').length;
  const isClosed = tab && tab.status !== 'open';

  return (
    <div className="staff-table-screen" role="dialog" aria-modal="true" aria-label={tab ? `Mesa ${tab.table_label}` : 'Mesa'}>
      <header className="staff-table-head">
        <button type="button" className="staff-icon-btn" onClick={onClose} aria-label="Voltar para as mesas">
          <ArrowLeft size={22} />
        </button>
        <div>
          <strong>{tab ? `Mesa ${tab.table_label}` : 'Mesa'}</strong>
          {tab && (
            <span>
              <Users size={13} /> {tab.guests} · aberta às {clock(tab.opened_at)} · {minutesSince(tab.opened_at, Date.now())} min
            </span>
          )}
        </div>
        <b className="staff-table-total">{money(consumed)}</b>
      </header>

      {error && (
        <p className="staff-error" role="alert">
          {error} <button type="button" onClick={() => setError('')} aria-label="Fechar aviso"><X size={14} /></button>
        </p>
      )}

      {!tab ? (
        <p className="staff-empty">Carregando a mesa…</p>
      ) : isClosed ? (
        <ClosedScreen tab={tab} post={post} onReleased={() => { flash(`Mesa ${tab.table_label} liberada!`); onClose(); }} />
      ) : view === 'menu' ? (
        <div className="staff-menu">
          <label className="staff-search">
            <Search size={18} />
            <input placeholder="Buscar no cardápio" value={search} onChange={e => setSearch(e.target.value)} aria-label="Buscar no cardápio" />
          </label>
          <div className="staff-chips">
            {['Todas', ...categories].map(c => (
              <button key={c} type="button" className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>
                {c === 'Todas' ? 'Tudo' : c}
              </button>
            ))}
          </div>
          <ul className="staff-products">
            {shown.map(p => {
              const inCart = Object.entries(cart).filter(([k]) => k.split('::')[0] === p.id).reduce((s, [, v]) => s + v.qty, 0);
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => pick(p)}>
                    <div>
                      <strong>{p.name}</strong>
                      {p.description && <small>{p.description}</small>}
                      <span className="staff-price">
                        {p.pizza ? 'a partir de ' : ''}
                        {money(p.price)}
                        {p.originalPrice ? <s>{money(p.originalPrice)}</s> : null}
                      </span>
                    </div>
                    <span className={`staff-add ${inCart ? 'has' : ''}`}>{inCart ? inCart : <Plus size={20} />}</span>
                  </button>
                </li>
              );
            })}
            {products.length > 0 && shown.length === 0 && <li className="staff-empty">Nenhum produto encontrado.</li>}
            {products.length === 0 && <li className="staff-empty">Carregando o cardápio…</li>}
          </ul>
          <div className="staff-bottom-bar">
            <button type="button" className="staff-btn is-primary is-big" onClick={() => setView('order')}>
              <Check size={18} /> Ver comanda ({cartCount}) · {money(cartTotal)}
            </button>
          </div>
        </div>
      ) : (
        <div className="staff-order">
          <section className="staff-card">
            <div className="staff-card-head">
              <h3>Novo pedido</h3>
              <button type="button" className="staff-btn is-primary" onClick={() => setView('menu')}>
                <Plus size={17} /> Adicionar itens
              </button>
            </div>
            {lines.length === 0 ? (
              <p className="staff-muted">Toque em “Adicionar itens” e escolha pelo cardápio.</p>
            ) : (
              <ul className="staff-cart">
                {lines.map(l => {
                  const details = [
                    ...(l.pizzaLine ? [l.pizzaLine.sizeLabel] : []),
                    ...l.selectedExtras.map(e => `+ ${e.name}`),
                    ...l.ingredientLines.filter(i => i.quantity !== i.included).map(i => itemDetailText({ details: { ingredients: [i] } })),
                  ].join(' · ');
                  return (
                    <li key={l.id}>
                      <div className="staff-cart-row">
                        <div>
                          <strong>{l.name}</strong>
                          {details && <small>{details}</small>}
                        </div>
                        <div className="staff-stepper">
                          <button type="button" onClick={() => add(l.id, -1)} aria-label={`Tirar um ${l.name}`}>
                            <Minus size={16} />
                          </button>
                          <b>{cart[l.id]?.qty}</b>
                          <button type="button" onClick={() => add(l.id, 1)} aria-label={`Mais um ${l.name}`}>
                            <Plus size={16} />
                          </button>
                        </div>
                        <span className="staff-price">{money(l.price * (cart[l.id]?.qty || 0))}</span>
                      </div>
                      <input
                        className="staff-note"
                        placeholder="Observação (ex.: sem cebola, ponto da carne)"
                        maxLength={300}
                        value={cart[l.id]?.notes || ''}
                        onChange={e => setCart(c => ({ ...c, [l.id]: { ...c[l.id], notes: e.target.value } }))}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            {lines.length > 0 && (
              <div className="staff-cart-total">
                <span>Total deste pedido</span>
                <b>{money(cartTotal)}</b>
              </div>
            )}
            <button type="button" className="staff-btn is-kitchen is-big" disabled={!lines.length || sending} onClick={() => void send()}>
              {sending ? <LoaderCircle className="spin" size={20} /> : <Send size={20} />} Enviar para Cozinha
            </button>
          </section>

          <section className="staff-card">
            <div className="staff-card-head">
              <h3>Consumo da mesa</h3>
              <b>{money(consumed)}</b>
            </div>
            {sentItems.length === 0 ? (
              <p className="staff-muted">Nada enviado ainda.</p>
            ) : (
              <ul className="staff-sent">
                {sentItems.map(i => {
                  const details = itemDetailText(i);
                  return (
                    <li key={i.id} className={i.cancelled ? 'is-cancelled' : ''}>
                      <div>
                        <strong>
                          {i.quantity}× {i.name}
                        </strong>
                        {details && <small>{details}</small>}
                        {i.notes && <em>Obs.: {i.notes}</em>}
                        <span className={`staff-status is-${i.cancelled ? 'cancelled' : i.ticket_status || 'queued'}`}>
                          {i.cancelled ? `Cancelado: ${i.cancel_reason}` : TICKET_STATUS_LABEL[i.ticket_status || 'queued']} · {clock(i.created_at)}
                        </span>
                      </div>
                      <span className="staff-price">{money(i.total)}</span>
                      {!i.cancelled && (i.ticket_status === 'queued' || i.ticket_status === 'preparing') && (
                        <button type="button" className="staff-icon-btn is-danger" aria-label={`Cancelar ${i.name}`} onClick={() => setCancelItem(i)}>
                          <Trash2 size={16} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {tickets
              .filter(t => t.status === 'ready')
              .map(t => (
                <div key={t.id} className="staff-ready-inline">
                  <ChefHat size={18} /> Pedido das {clock(t.created_at)} pronto na cozinha
                  <button type="button" className="staff-btn is-light" onClick={() => onServed(t.id)}>
                    Servido
                  </button>
                </div>
              ))}
          </section>

          <button type="button" className="staff-btn is-close is-big" onClick={() => setClosing(true)}>
            FECHAR MESA
          </button>
        </div>
      )}

      {closing && tab && (
        <CloseModal
          tab={tab}
          consumed={consumed}
          pendingKitchen={pendingKitchen}
          unsent={cartCount}
          serviceFeePercent={serviceFeePercent}
          post={post}
          onCancel={() => setClosing(false)}
          onClosed={async () => {
            setClosing(false);
            setCart({});
            await loadTab();
            onChanged();
          }}
        />
      )}

      {cancelItem && (
        <CancelItemModal
          item={cancelItem}
          onClose={() => setCancelItem(null)}
          onConfirm={async reason => {
            const res = await post({ action: 'cancel_item', itemId: cancelItem.id, reason });
            if (res.error) return res.error;
            setCancelItem(null);
            await loadTab();
            onChanged();
            return null;
          }}
        />
      )}

      {pizzaProduct && (
        <PizzaModal
          key={pizzaProduct.id}
          product={pizzaProduct}
          products={products}
          onClose={() => setPizzaProduct(null)}
          onAdd={key => {
            add(key, 1);
            setPizzaProduct(null);
            flash('Pizza adicionada.');
          }}
        />
      )}
      {ingredientProduct && (
        <IngredientsModal
          key={ingredientProduct.id}
          product={ingredientProduct}
          onClose={() => setIngredientProduct(null)}
          onAdd={key => {
            add(key, 1);
            setIngredientProduct(null);
            flash('Produto adicionado.');
          }}
        />
      )}
    </div>
  );
}

function CancelItemModal({ item, onClose, onConfirm }: { item: { name: string; quantity: number }; onClose: () => void; onConfirm: (reason: string) => Promise<string | null> }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="staff-sheet-backdrop" onClick={onClose}>
      <div className="staff-sheet" role="dialog" aria-modal="true" aria-labelledby="cancel-item-title" onClick={e => e.stopPropagation()}>
        <button type="button" className="staff-sheet-close" onClick={onClose} aria-label="Fechar">
          <X size={20} />
        </button>
        <h2 id="cancel-item-title">Cancelar {item.quantity}× {item.name}?</h2>
        <p className="staff-muted">A cozinha verá o item como cancelado. Informe o motivo.</p>
        <div className="staff-chips">
          {['Cliente desistiu', 'Lançado errado', 'Demorou demais'].map(r => (
            <button key={r} type="button" className={reason === r ? 'active' : ''} onClick={() => setReason(r)}>
              {r}
            </button>
          ))}
        </div>
        <input className="staff-note" placeholder="Ou escreva o motivo" maxLength={200} value={reason} onChange={e => setReason(e.target.value)} />
        {error && <p className="staff-error">{error}</p>}
        <button
          type="button"
          className="staff-btn is-danger is-big"
          disabled={busy || reason.trim().length < 3}
          onClick={async () => {
            setBusy(true);
            const msg = await onConfirm(reason.trim());
            setBusy(false);
            if (msg) setError(msg);
          }}
        >
          Cancelar item
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Fechar mesa */

function CloseModal({
  tab,
  consumed,
  pendingKitchen,
  unsent,
  serviceFeePercent,
  post,
  onCancel,
  onClosed,
}: {
  tab: TabDetail;
  consumed: number;
  pendingKitchen: number;
  unsent: number;
  serviceFeePercent: number;
  post: Post;
  onCancel: () => void;
  onClosed: () => Promise<void>;
}) {
  const [withFee, setWithFee] = useState(serviceFeePercent > 0);
  const [split, setSplit] = useState(1);
  const [busy, setBusy] = useState<PaymentMethod | 'empty' | ''>('');
  const [error, setError] = useState('');
  const fee = withFee ? Math.round((consumed * serviceFeePercent) / 100) : 0;
  const total = consumed + fee;
  const parts = splitBill(total, split);

  async function close(payment: PaymentMethod | null) {
    setBusy(payment || 'empty');
    setError('');
    const res = await post({ action: 'close', tabId: tab.id, payment, serviceFee: withFee, split: split > 1 ? split : null });
    setBusy('');
    if (res.error) return setError(res.error);
    await onClosed();
  }

  return (
    <div className="staff-sheet-backdrop" onClick={onCancel}>
      <div className="staff-sheet is-close" role="dialog" aria-modal="true" aria-labelledby="close-title" onClick={e => e.stopPropagation()}>
        <button type="button" className="staff-sheet-close" onClick={onCancel} aria-label="Voltar">
          <X size={20} />
        </button>
        <h2 id="close-title">Fechar a mesa {tab.table_label}</h2>
        {(pendingKitchen > 0 || unsent > 0) && (
          <p className="staff-warning">
            {unsent > 0 && `${unsent} ${unsent === 1 ? 'item ainda não foi enviado' : 'itens ainda não foram enviados'} e não ${unsent === 1 ? 'entra' : 'entram'} na conta. `}
            {pendingKitchen > 0 && `${pendingKitchen} ${pendingKitchen === 1 ? 'pedido ainda está' : 'pedidos ainda estão'} na cozinha.`}
          </p>
        )}
        {consumed === 0 ? (
          <>
            <p>Esta mesa não tem consumo. Ela será liberada sem registrar venda.</p>
            <button type="button" className="staff-btn is-primary is-big" disabled={Boolean(busy)} onClick={() => void close(null)}>
              Liberar mesa sem consumo
            </button>
          </>
        ) : (
          <>
            <div className="staff-bill">
              <span>Consumo</span>
              <b>{money(consumed)}</b>
              {serviceFeePercent > 0 && (
                <>
                  <label className="staff-check">
                    <input type="checkbox" checked={withFee} onChange={e => setWithFee(e.target.checked)} /> Taxa de serviço ({String(serviceFeePercent).replace('.', ',')}%)
                  </label>
                  <b>{money(fee)}</b>
                </>
              )}
            </div>
            <div className="staff-total-highlight">
              <span>Total a pagar</span>
              <strong>{money(total)}</strong>
            </div>
            <div className="staff-split">
              <span>Dividir a conta</span>
              <div className="staff-stepper">
                <button type="button" onClick={() => setSplit(s => Math.max(1, s - 1))} aria-label="Menos uma pessoa">
                  <Minus size={16} />
                </button>
                <b>{split}</b>
                <button type="button" onClick={() => setSplit(s => Math.min(50, s + 1))} aria-label="Mais uma pessoa">
                  <Plus size={16} />
                </button>
              </div>
              {split > 1 && (
                <small>
                  {parts.each === parts.last ? `${money(parts.each)} por pessoa` : `${split - 1} × ${money(parts.each)} + 1 × ${money(parts.last)}`}
                </small>
              )}
            </div>
            <h3 className="staff-pay-question">O cliente deseja pagar como?</h3>
            <div className="staff-pay-options">
              {(
                [
                  ['card', CreditCard],
                  ['cash', Banknote],
                  ['pix', Smartphone],
                ] as const
              ).map(([id, Icon]) => (
                <button key={id} type="button" disabled={Boolean(busy)} onClick={() => void close(id)}>
                  {busy === id ? <LoaderCircle className="spin" size={26} /> : <Icon size={26} />}
                  {PAYMENT_LABEL[id]}
                </button>
              ))}
            </div>
            <small className="staff-muted">O pagamento é feito na maquininha ou no caixa do restaurante.</small>
          </>
        )}
        {error && <p className="staff-error">{error}</p>}
      </div>
    </div>
  );
}

function ClosedScreen({ tab, post, onReleased }: { tab: TabDetail; post: Post; onReleased: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [received, setReceived] = useState('');
  const receivedCents = Math.round(Number(received.replace(/\./g, '').replace(',', '.')) * 100) || 0;
  const change = receivedCents - tab.total;
  const parts = tab.split_count ? splitBill(tab.total, tab.split_count) : null;

  if (tab.status === 'cancelled' || tab.status === 'released') {
    return (
      <div className="staff-closed">
        <Check size={40} />
        <h2>Mesa liberada</h2>
        <button type="button" className="staff-btn is-primary is-big" onClick={onReleased}>
          Voltar para as mesas
        </button>
      </div>
    );
  }

  return (
    <div className="staff-closed">
      <div className="staff-closed-icon">
        <Sparkles size={34} />
      </div>
      <h2>Mesa Fechada</h2>
      <p className="staff-closed-msg">Limpe a mesa e deixe pronta para o próximo cliente e clique em <b>Liberar MESA</b> para que esteja disponível novamente.</p>
      <div className="staff-total-highlight">
        <span>
          {PAYMENT_LABEL[tab.payment_method || 'card']} · Mesa {tab.table_label}
        </span>
        <strong>{money(tab.total)}</strong>
        {tab.service_fee > 0 && <small>Inclui {money(tab.service_fee)} de taxa de serviço</small>}
        {parts && <small>Dividida em {parts.people}: {parts.each === parts.last ? `${money(parts.each)} cada` : `${parts.people - 1} × ${money(parts.each)} + 1 × ${money(parts.last)}`}</small>}
      </div>
      {tab.payment_method === 'cash' && (
        <div className="staff-change">
          <label htmlFor="cash-received">Valor recebido em dinheiro (para calcular o troco)</label>
          <input id="cash-received" inputMode="decimal" placeholder="Ex.: 100,00" value={received} onChange={e => setReceived(e.target.value.replace(/[^\d,.]/g, ''))} />
          {receivedCents > 0 && (
            <p className={change < 0 ? 'is-missing' : ''}>
              {change >= 0 ? <>Troco: <b>{money(change)}</b></> : <>Faltam <b>{money(-change)}</b></>}
            </p>
          )}
        </div>
      )}
      {error && <p className="staff-error">{error}</p>}
      <button
        type="button"
        className="staff-btn is-release is-big"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const res = await post({ action: 'release', tabId: tab.id });
          setBusy(false);
          if (res.error) return setError(res.error);
          onReleased();
        }}
      >
        {busy && <LoaderCircle className="spin" size={20} />} Liberar MESA
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ Pedidos */

function OrdersScreen({ tickets, onServed }: { tickets: BoardTicket[]; onServed: (id: string) => void }) {
  const now = Date.now();
  const order: TicketStatus[] = ['ready', 'preparing', 'queued', 'done'];
  const list = [...tickets].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || Date.parse(a.created_at) - Date.parse(b.created_at));
  if (!list.length)
    return (
      <div className="staff-empty">
        <ChefHat size={30} />
        <p>Nenhum pedido em andamento.</p>
        <small>Os pedidos que você enviar para a cozinha aparecem aqui.</small>
      </div>
    );
  return (
    <section className="staff-orders">
      {list.map(t => (
        <article key={t.id} className={`staff-ticket is-${t.status}`}>
          <header>
            <strong>Mesa {t.table_label}</strong>
            <span className={`staff-status is-${t.status}`}>{TICKET_STATUS_LABEL[t.status]}</span>
          </header>
          <p className="staff-muted">
            <Clock3 size={13} /> Enviado às {clock(t.created_at)} · {minutesSince(t.created_at, now)} min
            {t.ready_at && ` · pronto às ${clock(t.ready_at)}`}
          </p>
          <ul>
            {t.items.map((i, n) => (
              <li key={i.id || n} className={i.cancelled ? 'is-cancelled' : ''}>
                <b>{i.quantity}×</b> {i.name}
                {itemDetailText(i) && <small> · {itemDetailText(i)}</small>}
                {i.notes && <em> · Obs.: {i.notes}</em>}
              </li>
            ))}
          </ul>
          {t.status === 'ready' && (
            <button type="button" className="staff-btn is-primary" onClick={() => onServed(t.id)}>
              <Check size={17} /> Servido na mesa
            </button>
          )}
        </article>
      ))}
    </section>
  );
}

/* ------------------------------------------------------------------ Atendimentos */

function StatsScreen() {
  const [period, setPeriod] = useState<Period>('day');
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setStats(null);
    void staffFetch<Stats>(`/api/garcom?view=stats&period=${period}`).then(res => {
      if (!alive) return;
      if (res.data) setStats(res.data);
      else setError(res.error);
    });
    return () => {
      alive = false;
    };
  }, [period]);

  return (
    <section>
      <div className="staff-chips is-wide">
        {(['day', 'week', 'month'] as Period[]).map(p => (
          <button key={p} type="button" className={period === p ? 'active' : ''} onClick={() => setPeriod(p)}>
            {PERIOD_LABEL[p]}
          </button>
        ))}
      </div>
      {error && <p className="staff-error">{error}</p>}
      {!stats ? (
        <p className="staff-empty">Carregando…</p>
      ) : (
        <>
          <div className="staff-kpis">
            <div>
              <span>Atendimentos</span>
              <strong>{stats.count}</strong>
            </div>
            <div>
              <span>Valor vendido</span>
              <strong>{money(stats.total)}</strong>
            </div>
            <div>
              <span>Média por mesa</span>
              <strong>{stats.count ? money(Math.round(stats.total / stats.count)) : '—'}</strong>
            </div>
          </div>
          {stats.products.length > 0 && (
            <div className="staff-card">
              <h3>Mais vendidos</h3>
              <ul className="staff-rank">
                {stats.products.slice(0, 8).map(p => (
                  <li key={p.name}>
                    <span>
                      {p.quantity}× {p.name}
                    </span>
                    <b>{money(p.total)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="staff-card">
            <h3>Mesas atendidas</h3>
            {stats.tabs.length === 0 ? (
              <p className="staff-muted">Nenhuma mesa fechada neste período.</p>
            ) : (
              <ul className="staff-rank">
                {stats.tabs.map(t => (
                  <li key={t.id}>
                    <span>
                      Mesa {t.table_label} · {dateTime(t.closed_at)} · {PAYMENT_LABEL[t.payment_method]}
                    </span>
                    <b>{money(t.total)}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
