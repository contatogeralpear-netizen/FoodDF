import { hhmm, type Reservation } from './reservations';

/** Controle de Mesas (menu Reservas, plano Ilimitado). */

export type TableShape = 'square' | 'round' | 'rect';

export type RestaurantTable = {
  id: string;
  restaurant_id: string;
  label: string;
  seats: number;
  area: string;
  shape: TableShape;
  active: boolean;
  sort: number;
  pos_x: number | null;
  pos_y: number | null;
  occupied_since: string | null;
  occupied_guests: number | null;
  occupied_name: string;
  occupied_reservation_id: string | null;
  /** Mesa fechada pelo garçom, aguardando limpeza (volta a Livre em "Liberar mesa"). */
  cleaning_since?: string | null;
  created_at: string;
  updated_at: string;
};

export type TableSession = {
  id: string;
  restaurant_id: string;
  table_id: string | null;
  table_label: string;
  area: string;
  guests: number;
  reservation_id: string | null;
  started_at: string;
  ended_at: string | null;
};

export type TableState = 'free' | 'reserved' | 'occupied' | 'cleaning' | 'inactive';

export const TABLE_STATE_LABEL: Record<TableState, string> = {
  free: 'Livre',
  reserved: 'Reservada',
  occupied: 'Ocupada',
  cleaning: 'Em limpeza',
  inactive: 'Desativada',
};

export const TABLE_SHAPES: { id: TableShape; label: string }[] = [
  { id: 'square', label: 'Quadrada' },
  { id: 'round', label: 'Redonda' },
  { id: 'rect', label: 'Retangular' },
];

export const DEFAULT_AREA = 'Salão';

/** Quanto tempo uma reserva segura a mesa (para avisar conflitos e mostrar "Reservada"). */
export const RESERVATION_HOLD_MIN = 120;
/** Mesa aparece como "Reservada" a partir de 2h antes até 30 min depois do horário. */
const RESERVED_BEFORE_MIN = 120;
const RESERVED_AFTER_MIN = 30;

export const reservationAt = (r: Pick<Reservation, 'reserved_date' | 'reserved_time'>) =>
  new Date(`${r.reserved_date}T${hhmm(r.reserved_time)}:00-03:00`);

/** Reserva que ainda conta para a mesa (não cancelada, não faltou, não sentou). */
export const isOpenReservation = (r: Reservation) => r.status === 'pending' || r.status === 'confirmed';

/** Reserva que ocupa a mesa no horário (para conflitos): tudo menos cancelada e não compareceu. */
const holdsTable = (r: Reservation) => r.status !== 'cancelled' && r.status !== 'no_show';

export function localIso(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Próxima reserva da mesa que a deixa "Reservada" agora. */
export function upcomingReservationFor(table: RestaurantTable, reservations: Reservation[], now: Date) {
  const t = now.getTime();
  return reservations
    .filter(r => r.table_id === table.id && isOpenReservation(r))
    .map(r => ({ r, at: reservationAt(r).getTime() }))
    .filter(({ at }) => at >= t - RESERVED_AFTER_MIN * 60_000 && at <= t + RESERVED_BEFORE_MIN * 60_000)
    .sort((a, b) => a.at - b.at)[0]?.r;
}

/** Reservas de hoje desta mesa, ainda por vir. */
export function laterTodayFor(table: RestaurantTable, reservations: Reservation[], now: Date) {
  const today = localIso(now);
  return reservations
    .filter(r => r.table_id === table.id && r.reserved_date === today && isOpenReservation(r))
    .filter(r => reservationAt(r).getTime() >= now.getTime() - RESERVED_AFTER_MIN * 60_000)
    .sort((a, b) => reservationAt(a).getTime() - reservationAt(b).getTime());
}

export function tableState(table: RestaurantTable, reservations: Reservation[], now: Date): TableState {
  if (!table.active) return 'inactive';
  if (table.cleaning_since) return 'cleaning';
  if (table.occupied_since) return 'occupied';
  return upcomingReservationFor(table, reservations, now) ? 'reserved' : 'free';
}

/** Outra reserva na mesma mesa, no mesmo dia, a menos de 2h de distância. */
export function tableConflict(tableId: string, r: Pick<Reservation, 'id' | 'reserved_date' | 'reserved_time'>, reservations: Reservation[]) {
  const at = reservationAt(r).getTime();
  return reservations.find(
    o =>
      o.id !== r.id &&
      o.table_id === tableId &&
      o.reserved_date === r.reserved_date &&
      holdsTable(o) &&
      Math.abs(reservationAt(o).getTime() - at) < RESERVATION_HOLD_MIN * 60_000
  );
}

/** Opções de mesa para uma reserva: as que cabem o grupo primeiro, da menor para a maior. */
export function tableOptions(
  tables: RestaurantTable[],
  r: Pick<Reservation, 'id' | 'reserved_date' | 'reserved_time' | 'party_size'>,
  reservations: Reservation[]
) {
  return tables
    .filter(t => t.active)
    .map(t => ({ table: t, fits: t.seats >= r.party_size, conflict: tableConflict(t.id, r, reservations) }))
    .sort((a, b) => Number(b.fits) - Number(a.fits) || (a.fits ? a.table.seats - b.table.seats : b.table.seats - a.table.seats) || compareTables(a.table, b.table));
}

export function compareTables(a: RestaurantTable, b: RestaurantTable) {
  return a.sort - b.sort || a.label.localeCompare(b.label, 'pt-BR', { numeric: true });
}

export function areasOf(tables: RestaurantTable[]) {
  const seen = new Map<string, number>();
  for (const t of [...tables].sort(compareTables)) if (!seen.has(t.area)) seen.set(t.area, seen.size);
  return [...seen.keys()];
}

export function minutesBetween(from: string | Date, to: Date) {
  return Math.max(0, Math.round((to.getTime() - new Date(from).getTime()) / 60_000));
}

export function formatDuration(min: number) {
  if (!Number.isFinite(min) || min <= 0) return '0 min';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

export const formatDecimal = (n: number, digits = 1) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Posição padrão na planta para mesas ainda não posicionadas (grade). */
export function defaultPosition(index: number, total: number) {
  const cols = Math.max(3, Math.min(8, Math.ceil(Math.sqrt(total * 1.6))));
  const rows = Math.max(1, Math.ceil(total / cols));
  const col = index % cols;
  const row = Math.floor(index / cols);
  return {
    x: Math.round(((col + 0.5) / cols) * 1000) / 10,
    y: Math.round(((row + 0.5) / Math.max(rows, 3)) * 1000) / 10,
  };
}

/* ---- Histórico de ocupação ---- */

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WEEKDAY_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** Sessão aberta há mais de 12h (mesa esquecida ocupada) não entra nas médias. */
const MAX_SESSION_MIN = 12 * 60;
/** Madrugada (antes das 5h) conta como a noite do dia anterior. */
const DAY_CUTOFF_HOUR = 5;
const HOUR_ORDER = Array.from({ length: 24 }, (_, i) => (i + DAY_CUTOFF_HOUR) % 24);
const serviceWeekday = (d: Date) => (d.getHours() < DAY_CUTOFF_HOUR ? (d.getDay() + 6) % 7 : d.getDay());

export type OccupancyStats = {
  sessions: number;
  guests: number;
  avgStayMin: number;
  turnsPerTableDay: number;
  /** Média de mesas ocupadas por dia da semana (0 = domingo) e hora. */
  heat: number[][];
  hours: number[];
  peak: { weekday: number; hour: number; value: number } | null;
  byTable: { label: string; area: string; sessions: number; avgStayMin: number }[];
  byArea: { area: string; sessions: number; guests: number }[];
  noShowRate: number | null;
  noShows: number;
};

export function occupancyStats(
  sessions: TableSession[],
  reservations: Reservation[],
  activeTables: number,
  days: number,
  now = new Date()
): OccupancyStats {
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (days - 1));
  const inPeriod = sessions.filter(s => new Date(s.started_at) >= from && new Date(s.started_at) <= now);

  const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const closed: number[] = [];
  const tableMap = new Map<string, { label: string; area: string; sessions: number; stay: number; closed: number }>();
  const areaMap = new Map<string, { area: string; sessions: number; guests: number }>();
  let guests = 0;

  for (const s of inPeriod) {
    const start = new Date(s.started_at);
    const rawEnd = s.ended_at ? new Date(s.ended_at) : now;
    const minutes = minutesBetween(start, rawEnd);
    const end = minutes > MAX_SESSION_MIN ? new Date(start.getTime() + MAX_SESSION_MIN * 60_000) : rawEnd;
    guests += s.guests;
    if (s.ended_at && minutes <= MAX_SESSION_MIN) closed.push(minutes);

    // Espalha a ocupação pelas horas que a mesa ficou ocupada.
    const cursor = new Date(start);
    cursor.setMinutes(0, 0, 0);
    while (cursor < end) {
      const next = new Date(cursor.getTime() + 3_600_000);
      const overlap = Math.min(end.getTime(), next.getTime()) - Math.max(start.getTime(), cursor.getTime());
      if (overlap > 0) heat[serviceWeekday(cursor)][cursor.getHours()] += overlap / 3_600_000;
      cursor.setTime(next.getTime());
    }

    const key = s.table_id || `label:${s.table_label}`;
    const tm = tableMap.get(key) || { label: s.table_label || 'Mesa excluída', area: s.area, sessions: 0, stay: 0, closed: 0 };
    tm.sessions += 1;
    if (s.ended_at && minutes <= MAX_SESSION_MIN) {
      tm.stay += minutes;
      tm.closed += 1;
    }
    tableMap.set(key, tm);

    const areaKey = s.area || DEFAULT_AREA;
    const am = areaMap.get(areaKey) || { area: areaKey, sessions: 0, guests: 0 };
    am.sessions += 1;
    am.guests += s.guests;
    areaMap.set(areaKey, am);
  }

  // Média por dia da semana: divide pelo número de vezes que aquele dia aparece no período.
  const weekdayCount = Array<number>(7).fill(0);
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setDate(from.getDate() + i);
    weekdayCount[d.getDay()] += 1;
  }
  for (let w = 0; w < 7; w++) for (let h = 0; h < 24; h++) heat[w][h] = weekdayCount[w] ? heat[w][h] / weekdayCount[w] : 0;

  let peak: OccupancyStats['peak'] = null;
  let first = -1;
  let last = -1;
  HOUR_ORDER.forEach((h, i) => {
    for (let w = 0; w < 7; w++) {
      const v = heat[w][h];
      if (v > 0) {
        if (first < 0) first = i;
        last = i;
      }
      if (v > 0 && (!peak || v > peak.value)) peak = { weekday: w, hour: h, value: v };
    }
  });
  // Colunas do horário de abertura até a última hora com movimento (pode passar da meia-noite).
  const hours = first < 0 ? HOUR_ORDER.slice(11 - DAY_CUTOFF_HOUR, 24 - DAY_CUTOFF_HOUR) : HOUR_ORDER.slice(first, last + 1);

  const fromIso = localIso(from);
  const todayIso = localIso(now);
  const finished = reservations.filter(
    r => r.reserved_date >= fromIso && r.reserved_date <= todayIso && (r.status === 'seated' || r.status === 'no_show')
  );
  const noShows = finished.filter(r => r.status === 'no_show').length;

  return {
    sessions: inPeriod.length,
    guests,
    avgStayMin: closed.length ? closed.reduce((a, b) => a + b, 0) / closed.length : 0,
    turnsPerTableDay: activeTables && days ? inPeriod.length / activeTables / days : 0,
    heat,
    hours,
    peak,
    byTable: [...tableMap.values()]
      .map(t => ({ label: t.label, area: t.area, sessions: t.sessions, avgStayMin: t.closed ? t.stay / t.closed : 0 }))
      .sort((a, b) => b.sessions - a.sessions || a.label.localeCompare(b.label, 'pt-BR', { numeric: true })),
    byArea: [...areaMap.values()].sort((a, b) => b.sessions - a.sessions),
    noShowRate: finished.length ? noShows / finished.length : null,
    noShows,
  };
}
