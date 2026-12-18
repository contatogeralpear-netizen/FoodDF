/** Garçons, painel do garçom e cozinha: tipos e utilitários usados no navegador e no servidor. */
import { describeIngredient, type OrderIngredient } from './ingredients';

export type WaiterKind = 'fixed' | 'temporary';
export type PaymentMethod = 'card' | 'cash' | 'pix';
export type TicketStatus = 'queued' | 'preparing' | 'ready' | 'done' | 'cancelled';
export type TicketSource = 'table' | 'delivery' | 'pickup';
export type Period = 'day' | 'week' | 'month';

export const WAITER_KIND_LABEL: Record<WaiterKind, string> = { fixed: 'Fixo', temporary: 'Temporário' };
export const PAYMENT_LABEL: Record<PaymentMethod, string> = { card: 'Cartão', cash: 'Dinheiro', pix: 'Pix' };
export const PERIOD_LABEL: Record<Period, string> = { day: 'Hoje', week: 'Semana', month: 'Mês' };
export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  queued: 'Na fila',
  preparing: 'Em preparo',
  ready: 'Pronto',
  done: 'Servido',
  cancelled: 'Cancelado',
};
export const SOURCE_LABEL: Record<TicketSource, string> = { table: 'Mesa', delivery: 'Delivery', pickup: 'Retirada' };

export type Waiter = {
  id: string;
  restaurant_id: string;
  name: string;
  phone: string;
  kind: WaiterKind;
  active: boolean;
  on_duty_date: string | null;
  stats_reset_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type StaffSettings = {
  restaurant_id?: string;
  service_fee_percent: number;
  kitchen_warn_minutes: number;
  kitchen_late_minutes: number;
};

export const DEFAULT_STAFF_SETTINGS: StaffSettings = { service_fee_percent: 0, kitchen_warn_minutes: 10, kitchen_late_minutes: 20 };

export type TableTab = {
  id: string;
  restaurant_id: string;
  table_id: string | null;
  table_label: string;
  waiter_id: string | null;
  waiter_name: string;
  guests: number;
  status: 'open' | 'closed' | 'released' | 'cancelled';
  opened_at: string;
  closed_at: string | null;
  released_at: string | null;
  payment_method: PaymentMethod | null;
  subtotal: number;
  service_fee: number;
  total: number;
  split_count: number | null;
};

export type TabItem = {
  id: string;
  restaurant_id?: string;
  tab_id?: string;
  ticket_id: string | null;
  waiter_id?: string | null;
  product_id?: string | null;
  product_name?: string;
  name?: string;
  quantity: number;
  unit_price: number;
  total: number;
  details: ItemDetails;
  notes: string;
  created_at: string;
  cancelled_at?: string | null;
  cancelled?: boolean;
  cancel_reason?: string;
  ticket_status?: TicketStatus | null;
};

/** Detalhes do item (adicionais, ingredientes alterados, pizza) gravados sem preço para a cozinha. */
export type ItemDetails = {
  extras?: { name: string }[];
  ingredients?: Pick<OrderIngredient, 'name' | 'quantity' | 'included'>[];
  pizzaDetails?: { sizeLabel?: string; flavors?: { name: string }[] };
};

export type TicketItem = {
  id?: string;
  name: string;
  quantity: number;
  details?: ItemDetails;
  notes?: string;
  cancelled?: boolean;
  // Itens vindos de pedidos delivery (mesmo formato de orders.items)
  extras?: { name: string }[];
  ingredients?: Pick<OrderIngredient, 'name' | 'quantity' | 'included'>[];
  pizzaDetails?: { sizeLabel?: string; flavors?: { name: string }[] };
};

export type KitchenTicket = {
  id: string;
  source: TicketSource;
  reference: string;
  table_label: string;
  waiter_name: string;
  items: TicketItem[];
  notes: string;
  status: TicketStatus;
  created_at: string;
  started_at: string | null;
  ready_at: string | null;
  done_at: string | null;
  updated_at: string;
};

/** "+ Bacon · Sem cebola · Grande (8 pedaços) meio a meio" */
export function itemDetailText(item: TicketItem | { details?: ItemDetails }): string {
  const d: ItemDetails = ('details' in item && item.details) || (item as ItemDetails);
  const parts: string[] = [];
  const pizza = d.pizzaDetails;
  if (pizza?.sizeLabel) parts.push(pizza.sizeLabel);
  if (pizza?.flavors && pizza.flavors.length > 1) parts.push(`Meio a meio: ${pizza.flavors.map(f => f.name).join(' / ')}`);
  for (const e of d.extras || []) parts.push(`+ ${e.name}`);
  for (const i of d.ingredients || []) if (i.quantity !== i.included) parts.push(describeIngredient(i));
  return parts.join(' · ');
}

/* ---------------- Períodos (dia de operação começa às 06:00 de Brasília) ---------------- */

const BRT_OFFSET_MS = 3 * 3_600_000; // Brasília, UTC−3, sem horário de verão
const DAY_START_HOURS = 6;
const DAY_MS = 86_400_000;

/** Início do dia de operação (06:00 BRT) que contém `at`, em UTC. */
export function serviceDayStart(at = new Date()): Date {
  const shifted = at.getTime() - BRT_OFFSET_MS - DAY_START_HOURS * 3_600_000;
  const dayStartShifted = Math.floor(shifted / DAY_MS) * DAY_MS;
  return new Date(dayStartShifted + BRT_OFFSET_MS + DAY_START_HOURS * 3_600_000);
}

/** Data (AAAA-MM-DD) do dia de operação. */
export function serviceDayIso(at = new Date()): string {
  return new Date(serviceDayStart(at).getTime() - BRT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Intervalo [from, to) do período: hoje, semana (segunda a domingo) ou mês. */
export function periodRange(period: Period, at = new Date()): { from: Date; to: Date } {
  const dayStart = serviceDayStart(at);
  if (period === 'day') return { from: dayStart, to: new Date(dayStart.getTime() + DAY_MS) };
  // Data local (BRT) do dia de operação
  const local = new Date(dayStart.getTime() - BRT_OFFSET_MS); // 06:00 "local" expresso em UTC
  if (period === 'week') {
    const weekday = (local.getUTCDay() + 6) % 7; // segunda = 0
    const from = new Date(dayStart.getTime() - weekday * DAY_MS);
    return { from, to: new Date(from.getTime() + 7 * DAY_MS) };
  }
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const startOf = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 1) + BRT_OFFSET_MS + DAY_START_HOURS * 3_600_000);
  return { from: startOf(y, m), to: startOf(m === 11 ? y + 1 : y, (m + 1) % 12) };
}

export function inRange(iso: string | null | undefined, range: { from: Date; to: Date }) {
  if (!iso) return false;
  const t = Date.parse(iso);
  return t >= range.from.getTime() && t < range.to.getTime();
}

export function minutesSince(iso: string | null | undefined, now: number) {
  if (!iso) return 0;
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
}

export function clock(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
}

/** Valor por pessoa ao dividir a conta (o último paga os centavos que sobram). */
export function splitBill(total: number, people: number) {
  const n = Math.max(1, Math.min(50, Math.floor(people)));
  const each = Math.floor(total / n);
  return { each, last: total - each * (n - 1), people: n };
}

/** Código de acesso digitado: só letras e números, em maiúsculas. */
export const normalizeStaffCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

/** URLs de acesso da equipe. */
export const waiterPath = (slug: string) => `/${slug}/garcom`;
export const kitchenPath = (slug: string) => `/${slug}/cozinha`;

/** Sons curtos gerados no navegador (sem arquivo de áudio). */
export function playStaffSound(kind: 'new' | 'ready' = 'ready') {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = kind === 'ready' ? [880, 1175, 1568] : [660, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.18);
    });
    setTimeout(() => void ctx.close(), 1200);
  } catch {
    /* som é opcional */
  }
}

export function notifyBrowser(title: string, body: string) {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if (document.visibilityState === 'visible') return;
    new Notification(title, { body, icon: '/icon-192.png', tag: `fooddf-${title}` });
  } catch {
    /* opcional */
  }
}

/** Polling que só roda com a aba visível e atualiza ao voltar para ela. */
export function startVisiblePolling(fn: () => void, ms: number) {
  const tick = () => {
    if (document.visibilityState === 'visible') fn();
  };
  const timer = window.setInterval(tick, ms);
  const onVisible = () => {
    if (document.visibilityState === 'visible') fn();
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onVisible);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('focus', onVisible);
  };
}
