import type { ScheduleHour } from './domain';

/** Reservas e redes sociais: recursos do plano "Cadastro ilimitado". */

export type ReservationStatus = 'pending' | 'confirmed' | 'seated' | 'no_show' | 'cancelled';

export type Reservation = {
  id: string;
  restaurant_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  party_size: number;
  reserved_date: string; // AAAA-MM-DD
  reserved_time: string; // HH:MM ou HH:MM:SS
  occasion: string;
  notes: string;
  status: ReservationStatus;
  table_id?: string | null;
  created_at: string;
  updated_at: string;
};

export const RESERVATION_STATUS: Record<ReservationStatus, string> = {
  pending: 'Aguardando confirmação',
  confirmed: 'Confirmada',
  seated: 'Chegou',
  no_show: 'Não compareceu',
  cancelled: 'Cancelada',
};

export const OCCASIONS = ['Aniversário', 'Encontro romântico', 'Reunião de negócios', 'Comemoração', 'Família', 'Amigos'];

export const DEFAULT_RESERVATION_MESSAGE =
  'Olá, {nome}! Aqui é do {restaurante} 😊\n\nVamos confirmar a sua reserva?\n📅 {data} às {hora}\n👥 {pessoas}\n\nSua mesa já está separada com todo carinho. Responda *SIM* para confirmar ou nos avise se precisar mudar algo. Estamos ansiosos para receber você!';

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export const hhmm = (time: string) => time.slice(0, 5);

export function formatReservationDate(date: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: '2-digit', month: 'long' }) {
  const d = new Date(`${date}T12:00:00`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString('pt-BR', opts);
}

export const partyLabel = (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;

/** Preenche o modelo da mensagem com os dados da reserva. */
export function renderReservationMessage(
  template: string,
  r: Pick<Reservation, 'customer_name' | 'reserved_date' | 'reserved_time' | 'party_size'>,
  restaurantName: string
) {
  const firstName = r.customer_name.trim().split(/\s+/)[0] || r.customer_name;
  return (template.trim() || DEFAULT_RESERVATION_MESSAGE)
    .replaceAll('{nome}', firstName)
    .replaceAll('{restaurante}', restaurantName)
    .replaceAll('{data}', formatReservationDate(r.reserved_date, { weekday: 'long', day: '2-digit', month: '2-digit' }))
    .replaceAll('{hora}', hhmm(r.reserved_time))
    .replaceAll('{pessoas}', partyLabel(r.party_size));
}

/** Horário até o qual o restaurante deve mandar a confirmação (1h antes). */
export function confirmationDeadline(r: Pick<Reservation, 'reserved_date' | 'reserved_time'>) {
  const at = new Date(`${r.reserved_date}T${hhmm(r.reserved_time)}:00-03:00`);
  return new Date(at.getTime() - 60 * 60 * 1000);
}

export function whatsappLink(phone: string, text: string) {
  const digits = phone.replace(/\D/g, '');
  const full = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

/** Próximos dias com a indicação de aberto/fechado, pelos horários do restaurante. */
export function reservationDays(hours: ScheduleHour[] | undefined, count = 30, from = new Date()) {
  const out: { date: string; weekday: string; day: number; month: string; open: boolean }[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
    const weekday = WEEKDAYS[d.getDay()];
    const rule = hours?.find(h => h.day === weekday);
    const open = !hours?.length || !hours.some(h => h.enabled) ? true : Boolean(rule?.enabled && rule.open && rule.close);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push({ date: iso, weekday: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : weekday.slice(0, 3), day: d.getDate(), month: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), open });
  }
  return out;
}

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** Horários de 30 em 30 minutos dentro do funcionamento, até 1h antes de fechar. */
export function reservationTimes(hours: ScheduleHour[] | undefined, date: string, now = new Date()) {
  const weekday = WEEKDAYS[new Date(`${date}T12:00:00`).getDay()];
  const rule = hours?.find(h => h.day === weekday && h.enabled);
  let start = 11 * 60;
  let end = 23 * 60;
  if (rule?.open && rule.close) {
    start = toMin(rule.open);
    end = toMin(rule.close);
    if (end <= start) end += 24 * 60; // fecha depois da meia-noite
  }
  const last = end - 60;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const minNow = date === today ? now.getHours() * 60 + now.getMinutes() + 30 : -1;
  const slots: string[] = [];
  for (let t = Math.ceil(start / 30) * 30; t <= last; t += 30) {
    if (t >= 24 * 60) break; // reservas só até 23:30 do mesmo dia
    if (t <= minNow) continue;
    slots.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  }
  return slots;
}

/* ---- Vagas e trava ---- */

export type ReservationAvailability = {
  enabled: boolean;
  paused: boolean;
  dailyLimit: number; // 0 = sem limite
  slotLimit: number; // 0 = sem limite
  taken: Record<string, { total: number; slots: Record<string, number> }>;
  /** Lugares das mesas ativas (maior primeiro). Vazio = vagas pelo limite manual. */
  tables?: number[];
  /** Minutos que cada reserva ocupa a mesa. */
  duration?: number;
  /** Tamanhos dos grupos já reservados, por dia e horário (HH:MM). */
  bookings?: Record<string, Record<string, number[]>>;
};

export const RESERVATIONS_PAUSED_MESSAGE = 'No momento as reservas estão indisponíveis.';
export const RESERVATIONS_FULL_MESSAGE = 'Não temos vagas disponíveis. Volte mais tarde ou escolha outro dia ou outro horário.';

/** As vagas seguem as mesas ativas (em vez do limite manual por horário)? */
export const usesTables = (av: ReservationAvailability | null) => Boolean(av?.tables?.length);

/** Maior mesa ativa (0 = sem mesas). */
export const maxTableSeats = (av: ReservationAvailability | null) => av?.tables?.[0] || 0;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/**
 * Cada reserva precisa de uma mesa com lugares suficientes. As mesas que servem a um grupo
 * formam conjuntos encaixados, então basta conferir, para cada tamanho s, se as reservas com
 * s ou mais pessoas não passam das mesas com s ou mais lugares. Mesma regra do banco.
 */
export function tablesFit(tables: number[], booked: number[], party: number, extra = 1) {
  const max = tables[0] || 0;
  if (party > max) return false;
  const all = [...booked.map(n => Math.min(n, max)), ...Array(extra).fill(party)];
  for (const size of new Set(all)) {
    if (all.filter(n => n >= size).length > tables.filter(t => t >= size).length) return false;
  }
  return true;
}

/** Quantas reservas de "party" pessoas ainda cabem nas mesas neste horário. */
function tableSpots(av: ReservationAvailability, date: string, time: string, party: number) {
  const tables = av.tables || [];
  const duration = av.duration || 120;
  const at = toMinutes(time);
  const booked = Object.entries(av.bookings?.[date] || {})
    .filter(([t]) => Math.abs(toMinutes(t) - at) < duration)
    .flatMap(([, sizes]) => sizes);
  let n = 0;
  while (n < tables.length && tablesFit(tables, booked, party, n + 1)) n++;
  return n;
}

/** Vagas que ainda restam no dia e em um horário (null = sem limite). */
export function remainingSpots(av: ReservationAvailability | null, date: string, time?: string, party = 1) {
  if (!av) return { day: null as number | null, slot: null as number | null };
  const t = av.taken[date];
  const day = av.dailyLimit > 0 ? Math.max(0, av.dailyLimit - (t?.total || 0)) : null;
  const slot = !time
    ? null
    : usesTables(av)
      ? tableSpots(av, date, time, party)
      : av.slotLimit > 0
        ? Math.max(0, av.slotLimit - (t?.slots[time] || 0))
        : null;
  return { day, slot };
}

/* ---- Redes sociais ---- */

export type SocialLinks = { instagram?: string; facebook?: string; tiktok?: string };

function handleOrUrl(value: string, base: string, host: RegExp) {
  const v = value.trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) {
    try {
      const u = new URL(v);
      return host.test(u.hostname) ? u.toString() : '';
    } catch {
      return '';
    }
  }
  const handle = v.replace(/^@/, '').replace(/\/$/, '');
  return /^[A-Za-z0-9._-]{1,80}$/.test(handle) ? `${base}${handle}` : '';
}

/** Converte @usuário ou link em um link da rede certa (vazio se não for dela). */
export const socialUrl = {
  instagram: (v: string) => handleOrUrl(v, 'https://www.instagram.com/', /(^|\.)instagram\.com$/i),
  facebook: (v: string) => handleOrUrl(v, 'https://www.facebook.com/', /(^|\.)(facebook|fb)\.com$/i),
  tiktok: (v: string) => handleOrUrl(v, 'https://www.tiktok.com/@', /(^|\.)tiktok\.com$/i),
};
