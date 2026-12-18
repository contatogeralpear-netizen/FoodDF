'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  Armchair,
  CalendarClock,
  Check,
  Clock,
  LayoutGrid,
  Map as MapIcon,
  Move,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { hhmm, partyLabel, type Reservation } from '@/lib/reservations';
import {
  areasOf,
  DEFAULT_AREA,
  defaultPosition,
  formatDecimal,
  formatDuration,
  isOpenReservation,
  laterTodayFor,
  localIso,
  minutesBetween,
  reservationAt,
  TABLE_SHAPES,
  TABLE_STATE_LABEL,
  tableState,
  upcomingReservationFor,
  type RestaurantTable,
  type TableState,
} from '@/lib/tables';
import type { TableDraft, useTables } from './use-tables';
import { adminClient } from '@/lib/admin';
import { money } from '@/lib/domain';
import { PAYMENT_LABEL, type TableTab } from '@/lib/staff';

type TablesApi = ReturnType<typeof useTables>;
type View = 'now' | 'plan';

export function TablesPanel({
  api,
  reservations,
  now,
  flash,
  onError,
  onReservationSeated,
}: {
  api: TablesApi;
  reservations: Reservation[];
  now: Date;
  flash: (msg: string) => void;
  onError: (msg: string) => void;
  onReservationSeated: (reservationId: string, tableId: string) => void;
}) {
  const [view, setView] = useState<View>('now');
  const [area, setArea] = useState('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [seating, setSeating] = useState<{ tableId?: string; reservationId?: string } | null>(null);
  const [editing, setEditing] = useState<TableDraft | null>(null);
  const [bulk, setBulk] = useState(false);
  const [bulkDelete, setBulkDelete] = useState(false);

  const { tables, sessions } = api;
  const areas = useMemo(() => areasOf(tables), [tables]);
  const currentArea = area !== 'all' && !areas.includes(area) ? 'all' : area;
  const visible = useMemo(() => tables.filter(t => currentArea === 'all' || t.area === currentArea), [tables, currentArea]);
  const selectedTable = tables.find(t => t.id === selected) || null;

  const kpis = useMemo(() => {
    const active = tables.filter(t => t.active);
    const occupied = active.filter(t => t.occupied_since);
    const free = active.filter(t => tableState(t, reservations, now) === 'free');
    const seated = occupied.reduce((s, t) => s + (t.occupied_guests || 0), 0);
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const today = sessions.filter(s => new Date(s.started_at) >= todayStart);
    const monthAgo = now.getTime() - 30 * 86_400_000;
    const closed = sessions
      .filter(s => s.ended_at && new Date(s.started_at).getTime() >= monthAgo)
      .map(s => minutesBetween(s.started_at, new Date(s.ended_at as string)))
      .filter(m => m <= 12 * 60);
    return {
      active: active.length,
      free: free.length,
      occupied: occupied.length,
      seated,
      occupancy: active.length ? Math.round((occupied.length / active.length) * 100) : 0,
      avgStay: closed.length ? closed.reduce((a, b) => a + b, 0) / closed.length : 0,
      turns: active.length ? today.length / active.length : 0,
    };
  }, [tables, sessions, reservations, now]);

  async function handleSeat(tableId: string, guests: number, name: string, reservationId: string | null) {
    const res = await api.seat(tableId, guests, name, reservationId);
    if (res.error) return res.error;
    if (reservationId) onReservationSeated(reservationId, tableId);
    flash(`${res.table?.label || 'Mesa'} ocupada.`);
    return null;
  }

  async function handleRelease(t: RestaurantTable) {
    const err = await api.release(t.id);
    if (err) return onError(err);
    setSelected(null);
    flash(`${t.label} liberada.`);
  }

  if (!api.loaded && api.loading) return <p className="admin-muted">Carregando mesas…</p>;

  return (
    <div className="tables-panel">
      <div className="reservations-stats tables-stats">
        <span>
          <Armchair size={20} />
          <b>{kpis.free}</b> de {kpis.active} {kpis.active === 1 ? 'mesa livre' : 'mesas livres'} agora
        </span>
        <span className={kpis.occupancy >= 85 ? 'is-alert' : ''}>
          <Users size={20} />
          <b>{kpis.occupancy}%</b> de ocupação · {kpis.seated} {kpis.seated === 1 ? 'pessoa' : 'pessoas'}
        </span>
        <span>
          <Clock size={20} />
          <b>{kpis.avgStay ? formatDuration(kpis.avgStay) : '—'}</b> tempo médio na mesa
        </span>
        <span>
          <RefreshCw size={20} />
          <b>{formatDecimal(kpis.turns)}x</b> giro das mesas hoje
        </span>
      </div>

      <section className="admin-card tables-card">
        <div className="tables-toolbar">
          <div className="tables-view-toggle" role="tablist" aria-label="Modo de exibição">
            <button type="button" role="tab" aria-selected={view === 'now'} className={view === 'now' ? 'active' : ''} onClick={() => setView('now')}>
              <LayoutGrid size={15} /> Mesas agora
            </button>
            <button type="button" role="tab" aria-selected={view === 'plan'} className={view === 'plan' ? 'active' : ''} onClick={() => setView('plan')}>
              <MapIcon size={15} /> Planta do salão
            </button>
          </div>
          {areas.length > 1 && (
            <div className="admin-category-tabs tables-areas">
              <button className={currentArea === 'all' ? 'active' : ''} onClick={() => setArea('all')}>
                Todas as áreas
              </button>
              {areas.map(a => (
                <button key={a} className={currentArea === a ? 'active' : ''} onClick={() => setArea(a)}>
                  {a}
                </button>
              ))}
            </div>
          )}
          <div className="tables-toolbar-actions">
            {tables.length > 0 && (
              <button type="button" className="button outline small tables-delete-many" onClick={() => setBulkDelete(true)}>
                <Trash2 size={15} /> Excluir mesas
              </button>
            )}
            <button type="button" className="button outline small" onClick={() => setBulk(true)}>
              <LayoutGrid size={15} /> Criar várias
            </button>
            <button
              type="button"
              className="button primary small"
              onClick={() => setEditing({ label: suggestLabel(tables), seats: 4, area: currentArea === 'all' ? areas[0] || DEFAULT_AREA : currentArea, shape: 'square', active: true })}
            >
              <Plus size={15} /> Nova mesa
            </button>
            <button type="button" className="icon-button" aria-label="Atualizar mesas" onClick={() => void api.load()} disabled={api.loading}>
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        <div className="tables-legend" aria-hidden="true">
          {(['free', 'reserved', 'occupied', 'cleaning', 'inactive'] as TableState[]).map(s => (
            <span key={s} className={`is-${s}`}>
              <i /> {TABLE_STATE_LABEL[s]}
            </span>
          ))}
        </div>

        {!tables.length ? (
          <div className="admin-empty-small tables-empty">
            <UtensilsCrossed size={27} />
            <h3>Cadastre as mesas do seu salão</h3>
            <p>Com as mesas cadastradas você vê quais estão livres, ocupadas ou reservadas, liga cada reserva a uma mesa e acompanha o giro do salão.</p>
            <div className="tables-empty-actions">
              <button type="button" className="button primary" onClick={() => setBulk(true)}>
                <LayoutGrid size={16} /> Criar várias mesas
              </button>
              <button type="button" className="button outline" onClick={() => setEditing({ label: 'Mesa 1', seats: 4, area: DEFAULT_AREA, shape: 'square', active: true })}>
                <Plus size={16} /> Uma mesa
              </button>
            </div>
          </div>
        ) : view === 'now' ? (
          <TablesGrid tables={visible} areas={currentArea === 'all' ? areas : [currentArea]} reservations={reservations} now={now} onOpen={setSelected} />
        ) : (
          <FloorPlan
            key={currentArea}
            tables={visible}
            reservations={reservations}
            now={now}
            onOpen={setSelected}
            onSave={async positions => {
              const err = await api.savePositions(positions);
              if (err) onError(err);
              else flash('Planta do salão salva.');
              return !err;
            }}
          />
        )}
      </section>

      {selectedTable && (
        <TableActionModal
          table={selectedTable}
          reservations={reservations}
          now={now}
          onClose={() => setSelected(null)}
          onSeat={() => {
            const next = upcomingReservationFor(selectedTable, reservations, now);
            setSeating({ tableId: selectedTable.id, reservationId: next?.id });
            setSelected(null);
          }}
          onRelease={() => void handleRelease(selectedTable)}
          onEdit={() => {
            setEditing({ id: selectedTable.id, label: selectedTable.label, seats: selectedTable.seats, area: selectedTable.area, shape: selectedTable.shape, active: selectedTable.active });
            setSelected(null);
          }}
          onActivate={async () => {
            const err = await api.saveTable({ id: selectedTable.id, label: selectedTable.label, seats: selectedTable.seats, area: selectedTable.area, shape: selectedTable.shape, active: true });
            if (err) onError(err);
            else flash(`${selectedTable.label} ativada.`);
          }}
          onDelete={async () => {
            const err = await api.removeTable(selectedTable.id);
            if (!err) {
              setSelected(null);
              flash(`${selectedTable.label} excluída. O histórico dela continua nos relatórios.`);
            }
            return err;
          }}
        />
      )}

      {seating && (
        <SeatModal
          tables={tables}
          reservations={reservations}
          now={now}
          initialTableId={seating.tableId}
          initialReservationId={seating.reservationId}
          onClose={() => setSeating(null)}
          onConfirm={async (tableId, guests, name, reservationId) => {
            const err = await handleSeat(tableId, guests, name, reservationId);
            if (!err) setSeating(null);
            return err;
          }}
        />
      )}

      {editing && (
        <TableFormModal
          value={editing}
          areas={areas}
          occupied={Boolean(editing.id && tables.find(t => t.id === editing.id)?.occupied_since)}
          onClose={() => setEditing(null)}
          onSave={async draft => {
            const err = await api.saveTable(draft);
            if (!err) {
              setEditing(null);
              flash(draft.id ? 'Mesa atualizada.' : `${draft.label.trim()} criada.`);
            }
            return err;
          }}
          onDelete={async id => {
            const err = await api.removeTable(id);
            if (!err) {
              setEditing(null);
              flash('Mesa excluída. O histórico dela continua nos relatórios.');
            }
            return err;
          }}
        />
      )}

      {bulkDelete && (
        <BulkDeleteModal
          tables={tables}
          onClose={() => setBulkDelete(false)}
          onDelete={async ids => {
            const err = await api.removeMany(ids);
            if (!err) {
              setBulkDelete(false);
              flash(`${ids.length} ${ids.length === 1 ? 'mesa excluída' : 'mesas excluídas'}. O histórico continua nos relatórios.`);
            }
            return err;
          }}
        />
      )}

      {bulk && (
        <BulkTablesModal
          tables={tables}
          areas={areas}
          onClose={() => setBulk(false)}
          onCreate={async drafts => {
            const err = await api.createMany(drafts);
            if (!err) {
              setBulk(false);
              flash(`${drafts.length} ${drafts.length === 1 ? 'mesa criada' : 'mesas criadas'}.`);
            }
            return err;
          }}
        />
      )}
    </div>
  );
}

function suggestLabel(tables: RestaurantTable[]) {
  const nums = tables.map(t => Number(t.label.match(/(\d+)\s*$/)?.[1] || 0));
  return `Mesa ${Math.max(0, ...nums) + 1}`;
}

/* ---- Cartões das mesas ---- */

function TableInfo({ table, reservations, now }: { table: RestaurantTable; reservations: Reservation[]; now: Date }) {
  const state = tableState(table, reservations, now);
  if (state === 'occupied') {
    return (
      <>
        <small>
          <Clock size={13} /> há {formatDuration(minutesBetween(table.occupied_since as string, now))}
        </small>
        <small>
          <Users size={13} /> {partyLabel(table.occupied_guests || 1)}
          {table.occupied_name ? ` · ${table.occupied_name}` : ''}
        </small>
      </>
    );
  }
  if (state === 'reserved') {
    const r = upcomingReservationFor(table, reservations, now) as Reservation;
    return (
      <>
        <small>
          <CalendarClock size={13} /> {hhmm(r.reserved_time)} · {r.customer_name.split(' ')[0]}
        </small>
        <small>
          <Users size={13} /> {partyLabel(r.party_size)}
        </small>
      </>
    );
  }
  if (state === 'inactive') return <small>Fora de uso</small>;
  const later = laterTodayFor(table, reservations, now)[0];
  return later ? (
    <small>
      <CalendarClock size={13} /> Reserva às {hhmm(later.reserved_time)}
    </small>
  ) : (
    <small>Pronta para receber</small>
  );
}

function TablesGrid({
  tables,
  areas,
  reservations,
  now,
  onOpen,
}: {
  tables: RestaurantTable[];
  areas: string[];
  reservations: Reservation[];
  now: Date;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="tables-areas-list">
      {areas.map(a => {
        const list = tables.filter(t => t.area === a);
        if (!list.length) return null;
        return (
          <div key={a} className="tables-area">
            {areas.length > 1 && (
              <h3>
                {a} <span>{list.length} {list.length === 1 ? 'mesa' : 'mesas'} · {list.filter(t => t.active).reduce((s, t) => s + t.seats, 0)} lugares</span>
              </h3>
            )}
            <div className="tables-grid">
              {list.map(t => {
                const state = tableState(t, reservations, now);
                return (
                  <button key={t.id} type="button" className={`table-tile is-${state}`} onClick={() => onOpen(t.id)} aria-label={`${t.label}, ${TABLE_STATE_LABEL[state]}`}>
                    <span className="table-tile-head">
                      <strong>{t.label}</strong>
                      <span className={`table-state is-${state}`}>{TABLE_STATE_LABEL[state]}</span>
                    </span>
                    <span className="table-tile-seats">
                      <Armchair size={14} /> {t.seats} {t.seats === 1 ? 'lugar' : 'lugares'}
                    </span>
                    <span className="table-tile-info">
                      <TableInfo table={t} reservations={reservations} now={now} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---- Planta do salão ---- */

type Pos = { x: number; y: number };

function FloorPlan({
  tables,
  reservations,
  now,
  onOpen,
  onSave,
}: {
  tables: RestaurantTable[];
  reservations: Reservation[];
  now: Date;
  onOpen: (id: string) => void;
  onSave: (positions: Record<string, Pos>) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, Pos>>({});
  const [saving, setSaving] = useState(false);
  const planRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; pointer: number } | null>(null);

  const basePositions = useMemo(() => {
    const out: Record<string, Pos> = {};
    const unplaced = tables.filter(t => t.pos_x == null || t.pos_y == null);
    tables.forEach(t => {
      out[t.id] = t.pos_x != null && t.pos_y != null ? { x: t.pos_x, y: t.pos_y } : defaultPosition(unplaced.indexOf(t), unplaced.length);
    });
    return out;
  }, [tables]);
  const posOf = (id: string) => draft[id] || basePositions[id];

  const move = (id: string, p: Pos) => setDraft(d => ({ ...d, [id]: { x: clamp(p.x, 3, 97), y: clamp(p.y, 4, 96) } }));

  function onPointerDown(e: PointerEvent<HTMLButtonElement>, id: string) {
    if (!editing) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id, pointer: e.pointerId };
  }
  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    if (!drag.current || drag.current.pointer !== e.pointerId || !planRef.current) return;
    const rect = planRef.current.getBoundingClientRect();
    move(drag.current.id, { x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 });
  }
  function onPointerUp() {
    drag.current = null;
  }
  function onKey(e: KeyboardEvent<HTMLButtonElement>, id: string) {
    if (!editing) return;
    const step = e.shiftKey ? 5 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    const p = posOf(id);
    move(id, { x: p.x + d[0], y: p.y + d[1] });
  }

  async function save() {
    // Salva as mesas movidas e também as que ainda não tinham posição.
    const changed: Record<string, Pos> = {};
    for (const t of tables) {
      const p = posOf(t.id);
      if (t.pos_x == null || t.pos_y == null || draft[t.id]) changed[t.id] = p;
    }
    setSaving(true);
    const ok = Object.keys(changed).length ? await onSave(changed) : true;
    setSaving(false);
    if (ok) {
      setDraft({});
      setEditing(false);
    }
  }

  function autoArrange() {
    const out: Record<string, Pos> = {};
    tables.forEach((t, i) => (out[t.id] = defaultPosition(i, tables.length)));
    setDraft(out);
  }

  return (
    <div className="floor-plan-wrap">
      <div className="floor-plan-actions">
        {editing ? (
          <>
            <p className="admin-muted">
              <Move size={15} /> Arraste as mesas até a posição real no salão. No teclado, use as setas.
            </p>
            <button type="button" className="text-button" onClick={autoArrange}>
              <LayoutGrid size={14} /> Organizar em grade
            </button>
            <button type="button" className="button outline small" onClick={() => (setDraft({}), setEditing(false))}>
              <X size={15} /> Cancelar
            </button>
            <button type="button" className="button primary small" disabled={saving} onClick={() => void save()}>
              <Save size={15} /> {saving ? 'Salvando…' : 'Salvar planta'}
            </button>
          </>
        ) : (
          <>
            <p className="admin-muted">Clique numa mesa para sentar o cliente ou liberar.</p>
            <button type="button" className="button outline small" onClick={() => setEditing(true)}>
              <Move size={15} /> Editar planta
            </button>
          </>
        )}
      </div>
      <div className="floor-plan-scroll">
        <div ref={planRef} className={`floor-plan ${editing ? 'is-editing' : ''}`}>
          {tables.map(t => {
            const p = posOf(t.id);
            const state = tableState(t, reservations, now);
            const size = 54 + Math.min(t.seats, 12) * 4;
            return (
              <button
                key={t.id}
                type="button"
                className={`floor-table shape-${t.shape} is-${state}`}
                style={{ left: `${p.x}%`, top: `${p.y}%`, width: t.shape === 'rect' ? size * 1.55 : size, height: size }}
                aria-label={`${t.label}, ${t.seats} lugares, ${TABLE_STATE_LABEL[state]}${editing ? '. Use as setas para mover.' : ''}`}
                onPointerDown={e => onPointerDown(e, t.id)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onKeyDown={e => onKey(e, t.id)}
                onClick={() => !editing && onOpen(t.id)}
              >
                <strong>{t.label.replace(/^mesa\s*/i, '') || t.label}</strong>
                <small>
                  {state === 'occupied' && t.occupied_since
                    ? formatDuration(minutesBetween(t.occupied_since, now))
                    : state === 'reserved'
                      ? hhmm((upcomingReservationFor(t, reservations, now) as Reservation).reserved_time)
                      : `${t.seats} lug.`}
                </small>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/* ---- Modais ---- */

function TableActionModal({
  table,
  reservations,
  now,
  onClose,
  onSeat,
  onRelease,
  onEdit,
  onActivate,
  onDelete,
}: {
  table: RestaurantTable;
  reservations: Reservation[];
  now: Date;
  onClose: () => void;
  onSeat: () => void;
  onRelease: () => void;
  onEdit: () => void;
  onActivate: () => void;
  onDelete: () => Promise<string | null>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [err, setErr] = useState('');
  const state = tableState(table, reservations, now);
  const today = laterTodayFor(table, reservations, now);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal tables-modal" role="dialog" aria-modal="true" aria-labelledby="table-action-title" onClick={e => e.stopPropagation()}>
        <button className="modal-close icon-button" autoFocus aria-label="Fechar" onClick={onClose}>
          <X />
        </button>
        <div className="tables-modal-head">
          <h2 id="table-action-title">{table.label}</h2>
          <span className={`table-state is-${state}`}>{TABLE_STATE_LABEL[state]}</span>
        </div>
        <p className="admin-muted">
          {table.area} · {table.seats} {table.seats === 1 ? 'lugar' : 'lugares'} · {TABLE_SHAPES.find(s => s.id === table.shape)?.label}
        </p>

        {state === 'occupied' && table.occupied_since && (
          <div className="tables-modal-box is-occupied">
            <strong>Ocupada há {formatDuration(minutesBetween(table.occupied_since, now))}</strong>
            <span>
              {partyLabel(table.occupied_guests || 1)}
              {table.occupied_name ? ` · ${table.occupied_name}` : ''} · desde{' '}
              {new Date(table.occupied_since).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        )}

        {state === 'cleaning' && (
          <div className="tables-modal-box is-cleaning">
            <strong>Conta fechada pelo garçom</strong>
            <span>A mesa está em limpeza. Quando estiver pronta, clique em Liberar mesa.</span>
          </div>
        )}

        {(state === 'occupied' || state === 'cleaning') && <TableTabInfo tableId={table.id} />}

        {state !== 'inactive' && (
          <div className="tables-modal-reservations">
            <h3>
              <CalendarClock size={16} /> Reservas de hoje nesta mesa
            </h3>
            {today.length ? (
              <ul>
                {today.map(r => (
                  <li key={r.id}>
                    <b>{hhmm(r.reserved_time)}</b> {r.customer_name} · {partyLabel(r.party_size)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="admin-muted">Nenhuma reserva ligada a esta mesa hoje.</p>
            )}
          </div>
        )}

        <div className="tables-modal-actions">
          {state === 'occupied' || state === 'cleaning' ? (
            <button type="button" className="button primary" onClick={onRelease}>
              <Check size={16} /> Liberar mesa
            </button>
          ) : state === 'inactive' ? (
            <button type="button" className="button primary" onClick={onActivate}>
              <Check size={16} /> Ativar mesa
            </button>
          ) : (
            <button type="button" className="button primary" onClick={onSeat}>
              <Users size={16} /> Sentar cliente
            </button>
          )}
          <button type="button" className="button outline" onClick={onEdit}>
            <Pencil size={16} /> Editar mesa
          </button>
        </div>
        {err && (
          <p className="reservation-error" role="alert">
            {err}
          </p>
        )}
        {confirmDelete ? (
          <div className="tables-delete-confirm">
            <span>Excluir {table.label}? As reservas ligadas a ela ficam sem mesa.</span>
            <button
              type="button"
              className="button small reservation-delete-btn"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true);
                const e = await onDelete();
                setDeleting(false);
                if (e) setErr(e);
              }}
            >
              Excluir
            </button>
            <button type="button" className="icon-button" aria-label="Manter mesa" onClick={() => setConfirmDelete(false)}>
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="text-button tables-delete"
            onClick={() => (state === 'occupied' || state === 'cleaning' ? setErr('Libere a mesa antes de excluir.') : setConfirmDelete(true))}
          >
            <Trash2 size={14} /> Excluir mesa
          </button>
        )}
      </section>
    </div>
  );
}

export function SeatModal({
  tables,
  reservations,
  now,
  initialTableId,
  initialReservationId,
  onClose,
  onConfirm,
  onArriveOnly,
}: {
  tables: RestaurantTable[];
  reservations: Reservation[];
  now: Date;
  initialTableId?: string;
  initialReservationId?: string;
  onClose: () => void;
  onConfirm: (tableId: string, guests: number, name: string, reservationId: string | null) => Promise<string | null>;
  onArriveOnly?: () => Promise<void>;
}) {
  const today = localIso(now);
  const reservationOptions = useMemo(
    () =>
      reservations
        .filter(r => r.id === initialReservationId || (r.reserved_date === today && isOpenReservation(r)))
        .sort((a, b) => reservationAt(a).getTime() - reservationAt(b).getTime()),
    [reservations, initialReservationId, today]
  );
  const initialReservation = reservations.find(r => r.id === initialReservationId);
  const [reservationId, setReservationId] = useState(initialReservation?.id || '');
  const [guests, setGuests] = useState(initialReservation?.party_size || 2);
  const [name, setName] = useState(initialReservation?.customer_name || '');
  const freeTables = tables.filter(t => t.active && !t.occupied_since);
  const firstTable =
    initialTableId && freeTables.some(t => t.id === initialTableId)
      ? initialTableId
      : initialReservation?.table_id && freeTables.some(t => t.id === initialReservation.table_id)
        ? initialReservation.table_id
        : '';
  const [tableId, setTableId] = useState(() => {
    if (firstTable) return firstTable;
    // Sugere a menor mesa livre que cabe o grupo.
    const size = initialReservation?.party_size || 2;
    return [...freeTables].filter(t => t.seats >= size).sort((a, b) => a.seats - b.seats)[0]?.id || '';
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const sortedTables = [...freeTables].sort((a, b) => Number(b.seats >= guests) - Number(a.seats >= guests) || (a.seats >= guests ? a.seats - b.seats : b.seats - a.seats));
  const chosen = tables.find(t => t.id === tableId);

  function pickReservation(id: string) {
    setReservationId(id);
    const r = reservations.find(x => x.id === id);
    if (r) {
      setGuests(r.party_size);
      setName(r.customer_name);
      if (r.table_id && freeTables.some(t => t.id === r.table_id)) setTableId(r.table_id);
    } else setName('');
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal tables-modal" role="dialog" aria-modal="true" aria-labelledby="seat-title" onClick={e => e.stopPropagation()}>
        <button className="modal-close icon-button" autoFocus aria-label="Fechar" onClick={onClose}>
          <X />
        </button>
        <h2 id="seat-title">Sentar cliente</h2>
        <label className="field">
          <span>Reserva</span>
          <select value={reservationId} onChange={e => pickReservation(e.target.value)}>
            <option value="">Cliente sem reserva</option>
            {reservationOptions.map(r => (
              <option key={r.id} value={r.id}>
                {hhmm(r.reserved_time)} · {r.customer_name} · {partyLabel(r.party_size)}
              </option>
            ))}
          </select>
        </label>
        <div className="admin-fields two">
          <label className="field">
            <span>Pessoas</span>
            <input type="number" min={1} max={99} inputMode="numeric" value={guests || ''} onChange={e => setGuests(Number(e.target.value) || 0)} />
          </label>
          <label className="field">
            <span>Nome (opcional)</span>
            <input maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: João" />
          </label>
        </div>
        <label className="field">
          <span>Mesa</span>
          <select value={tableId} onChange={e => setTableId(e.target.value)}>
            <option value="">Escolha uma mesa livre</option>
            {sortedTables.map(t => (
              <option key={t.id} value={t.id}>
                {t.label} · {t.seats} {t.seats === 1 ? 'lugar' : 'lugares'} · {t.area}
                {t.seats < guests ? ' (pequena para o grupo)' : ''}
              </option>
            ))}
          </select>
        </label>
        {!freeTables.length && <p className="reservation-error">Nenhuma mesa livre agora. Libere uma mesa primeiro.</p>}
        {chosen && chosen.seats < guests && <p className="tables-warning">A {chosen.label} tem {chosen.seats} lugares e o grupo tem {guests} pessoas.</p>}
        {err && (
          <p className="reservation-error" role="alert">
            {err}
          </p>
        )}
        <button
          type="button"
          className="button primary wide"
          disabled={busy}
          onClick={async () => {
            setErr('');
            if (!tableId) return setErr('Escolha a mesa.');
            if (!Number.isInteger(guests) || guests < 1 || guests > 99) return setErr('Informe quantas pessoas (1 a 99).');
            setBusy(true);
            const e = await onConfirm(tableId, guests, name.trim(), reservationId || null);
            setBusy(false);
            if (e) setErr(e);
          }}
        >
          <Users size={16} /> Ocupar mesa
        </button>
        {onArriveOnly && (
          <button
            type="button"
            className="text-button tables-arrive-only"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onArriveOnly();
              setBusy(false);
            }}
          >
            Só marcar que chegou, sem ocupar mesa
          </button>
        )}
      </section>
    </div>
  );
}

function TableFormModal({
  value,
  areas,
  occupied,
  onClose,
  onSave,
  onDelete,
}: {
  value: TableDraft;
  areas: string[];
  occupied: boolean;
  onClose: () => void;
  onSave: (d: TableDraft) => Promise<string | null>;
  onDelete: (id: string) => Promise<string | null>;
}) {
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof TableDraft>(k: K, val: TableDraft[K]) => setV(o => ({ ...o, [k]: val }));
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal tables-modal" role="dialog" aria-modal="true" aria-labelledby="table-form-title" onClick={e => e.stopPropagation()}>
        <button className="modal-close icon-button" autoFocus aria-label="Fechar" onClick={onClose}>
          <X />
        </button>
        <h2 id="table-form-title">{v.id ? 'Editar mesa' : 'Nova mesa'}</h2>
        <div className="admin-fields two">
          <label className="field">
            <span>Nome ou número</span>
            <input maxLength={30} value={v.label} onChange={e => set('label', e.target.value)} placeholder="Ex.: Mesa 4" />
          </label>
          <label className="field">
            <span>Lugares</span>
            <input type="number" min={1} max={50} inputMode="numeric" value={v.seats || ''} onChange={e => set('seats', Number(e.target.value) || 0)} />
          </label>
          <AreaField value={v.area} areas={areas} onChange={a => set('area', a)} />
          <label className="field">
            <span>Formato</span>
            <select value={v.shape} onChange={e => set('shape', e.target.value as TableDraft['shape'])}>
              {TABLE_SHAPES.map(s => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="reservations-toggle">
          <input type="checkbox" checked={v.active} onChange={e => set('active', e.target.checked)} />
          <span>
            <strong>Mesa em uso</strong>
            <small>Desmarque para tirar a mesa do salão por um tempo (manutenção, evento) sem apagar.</small>
          </span>
        </label>
        {err && (
          <p className="reservation-error" role="alert">
            {err}
          </p>
        )}
        <button
          type="button"
          className="button primary wide"
          disabled={busy}
          onClick={async () => {
            setErr('');
            if (!v.label.trim()) return setErr('Informe o nome ou número da mesa.');
            if (!Number.isInteger(v.seats) || v.seats < 1 || v.seats > 50) return setErr('Lugares: de 1 a 50.');
            if (!v.active && occupied) return setErr('Libere a mesa antes de desativar.');
            setBusy(true);
            const e = await onSave(v);
            setBusy(false);
            if (e) setErr(e);
          }}
        >
          <Save size={16} /> Salvar mesa
        </button>
        {v.id &&
          (confirmDelete ? (
            <div className="tables-delete-confirm">
              <span>Excluir {value.label}? As reservas ligadas a ela ficam sem mesa.</span>
              <button
                type="button"
                className="button small reservation-delete-btn"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const e = await onDelete(v.id as string);
                  setBusy(false);
                  if (e) setErr(e);
                }}
              >
                Excluir
              </button>
              <button type="button" className="icon-button" aria-label="Manter mesa" onClick={() => setConfirmDelete(false)}>
                <X size={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="text-button tables-delete"
              onClick={() => (occupied ? setErr('Libere a mesa antes de excluir.') : setConfirmDelete(true))}
            >
              <Trash2 size={14} /> Excluir mesa
            </button>
          ))}
      </section>
    </div>
  );
}

function BulkTablesModal({
  tables,
  areas,
  onClose,
  onCreate,
}: {
  tables: RestaurantTable[];
  areas: string[];
  onClose: () => void;
  onCreate: (drafts: TableDraft[]) => Promise<string | null>;
}) {
  const nextNumber = Math.max(0, ...tables.map(t => Number(t.label.match(/(\d+)\s*$/)?.[1] || 0))) + 1;
  const [count, setCount] = useState(10);
  const [first, setFirst] = useState(nextNumber);
  const [prefix, setPrefix] = useState('Mesa');
  const [seats, setSeats] = useState(4);
  const [area, setArea] = useState(areas[0] || DEFAULT_AREA);
  const [shape, setShape] = useState<TableDraft['shape']>('square');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const valid = count >= 1 && count <= 50 && first >= 0 && seats >= 1 && seats <= 50;
  const label = (n: number) => `${prefix.trim()} ${n}`.trim();
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal tables-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-title" onClick={e => e.stopPropagation()}>
        <button className="modal-close icon-button" autoFocus aria-label="Fechar" onClick={onClose}>
          <X />
        </button>
        <h2 id="bulk-title">Criar várias mesas</h2>
        <div className="admin-fields two">
          <label className="field">
            <span>Quantas mesas</span>
            <input type="number" min={1} max={50} inputMode="numeric" value={count || ''} onChange={e => setCount(Number(e.target.value) || 0)} />
          </label>
          <label className="field">
            <span>Lugares em cada</span>
            <input type="number" min={1} max={50} inputMode="numeric" value={seats || ''} onChange={e => setSeats(Number(e.target.value) || 0)} />
          </label>
          <label className="field">
            <span>Nome</span>
            <input maxLength={20} value={prefix} onChange={e => setPrefix(e.target.value)} placeholder="Mesa" />
          </label>
          <label className="field">
            <span>Começar no número</span>
            <input type="number" min={0} max={9999} inputMode="numeric" value={first} onChange={e => setFirst(Math.max(0, Number(e.target.value) || 0))} />
          </label>
          <AreaField value={area} areas={areas} onChange={setArea} />
          <label className="field">
            <span>Formato</span>
            <select value={shape} onChange={e => setShape(e.target.value as TableDraft['shape'])}>
              {TABLE_SHAPES.map(s => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {valid && (
          <p className="admin-muted">
            Vai criar <b>{count === 1 ? label(first) : `${label(first)} até ${label(first + count - 1)}`}</b>, com {seats} lugares cada, na área {area.trim() || DEFAULT_AREA}:{' '}
            {count * seats} lugares no total.
          </p>
        )}
        {err && (
          <p className="reservation-error" role="alert">
            {err}
          </p>
        )}
        <button
          type="button"
          className="button primary wide"
          disabled={busy || !valid}
          onClick={async () => {
            setErr('');
            setBusy(true);
            const drafts = Array.from({ length: count }, (_, i) => ({ label: label(first + i), seats, area, shape, active: true }));
            const e = await onCreate(drafts);
            setBusy(false);
            if (e) setErr(e);
          }}
        >
          <Plus size={16} /> Criar {count > 0 ? count : ''} {count === 1 ? 'mesa' : 'mesas'}
        </button>
        <button type="button" className="text-button" onClick={onClose}>
          <RotateCcw size={14} /> Voltar
        </button>
      </section>
    </div>
  );
}

const AREA_OPTIONS = [DEFAULT_AREA, 'Varanda', 'Área externa', 'Terraço', 'Mezanino', 'Bar', 'Área VIP', 'Espaço kids'];
const OTHER_AREA = '__outra__';

/** Menu de áreas comuns, com as áreas que o restaurante já usa e a opção de digitar outra. */
function AreaField({ value, areas, onChange }: { value: string; areas: string[]; onChange: (area: string) => void }) {
  const options = [...new Set([...AREA_OPTIONS, ...areas.filter(Boolean)])];
  const [typing, setTyping] = useState(() => Boolean(value) && !options.includes(value));
  return (
    <label className="field">
      <span>Área</span>
      {typing ? (
        <div className="tables-area-custom">
          <input autoFocus maxLength={40} value={value} onChange={e => onChange(e.target.value)} placeholder="Ex.: Deck, Salão 2" />
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setTyping(false);
              if (!options.includes(value)) onChange(DEFAULT_AREA);
            }}
          >
            Ver lista
          </button>
        </div>
      ) : (
        <select
          value={options.includes(value) ? value : DEFAULT_AREA}
          onChange={e => {
            if (e.target.value === OTHER_AREA) {
              setTyping(true);
              onChange('');
            } else onChange(e.target.value);
          }}
        >
          {options.map(a => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
          <option value={OTHER_AREA}>Outra área…</option>
        </select>
      )}
    </label>
  );
}

function BulkDeleteModal({
  tables,
  onClose,
  onDelete,
}: {
  tables: RestaurantTable[];
  onClose: () => void;
  onDelete: (ids: string[]) => Promise<string | null>;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const occupied = (t: RestaurantTable) => Boolean(t.occupied_since);
  const selectable = tables.filter(t => !occupied(t));
  const all = selectable.length > 0 && picked.length === selectable.length;
  const toggle = (id: string) => {
    setConfirm(false);
    setPicked(old => (old.includes(id) ? old.filter(x => x !== id) : [...old, id]));
  };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal tables-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-delete-title" onClick={e => e.stopPropagation()}>
        <button className="modal-close icon-button" autoFocus aria-label="Fechar" onClick={onClose}>
          <X />
        </button>
        <h2 id="bulk-delete-title">Excluir mesas</h2>
        <p className="admin-muted">Marque as mesas que saíram do salão. Mesas ocupadas precisam ser liberadas antes. O histórico continua nos relatórios.</p>
        <label className="tables-pick-all">
          <input
            type="checkbox"
            checked={all}
            disabled={!selectable.length}
            onChange={() => {
              setConfirm(false);
              setPicked(all ? [] : selectable.map(t => t.id));
            }}
          />
          <span>Selecionar todas ({selectable.length})</span>
        </label>
        <div className="tables-pick-list">
          {tables.map(t => (
            <label key={t.id} className={`tables-pick ${picked.includes(t.id) ? 'is-picked' : ''} ${occupied(t) ? 'is-disabled' : ''}`}>
              <input type="checkbox" checked={picked.includes(t.id)} disabled={occupied(t)} onChange={() => toggle(t.id)} />
              <span>
                <b>{t.label}</b>
                <small>
                  {t.area} · {t.seats} {t.seats === 1 ? 'lugar' : 'lugares'}
                  {occupied(t) ? ' · ocupada' : ''}
                </small>
              </span>
            </label>
          ))}
        </div>
        {err && (
          <p className="reservation-error" role="alert">
            {err}
          </p>
        )}
        {confirm ? (
          <div className="tables-delete-confirm">
            <span>
              Excluir {picked.length} {picked.length === 1 ? 'mesa' : 'mesas'}? As reservas ligadas a elas ficam sem mesa.
            </span>
            <button
              type="button"
              className="button small reservation-delete-btn"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const e = await onDelete(picked);
                setBusy(false);
                if (e) setErr(e);
              }}
            >
              Excluir
            </button>
            <button type="button" className="icon-button" aria-label="Cancelar exclusão" onClick={() => setConfirm(false)}>
              <X size={16} />
            </button>
          </div>
        ) : (
          <button type="button" className="button wide reservation-delete-btn" disabled={!picked.length} onClick={() => setConfirm(true)}>
            <Trash2 size={16} /> {picked.length ? `Excluir ${picked.length} ${picked.length === 1 ? 'mesa' : 'mesas'}` : 'Escolha as mesas'}
          </button>
        )}
        <button type="button" className="text-button" onClick={onClose}>
          <RotateCcw size={14} /> Voltar
        </button>
      </section>
    </div>
  );
}

/** Conta do garçom na mesa (comanda aberta ou fechada aguardando limpeza). Lida pelo RLS do dono. */
function TableTabInfo({ tableId }: { tableId: string }) {
  const [tab, setTab] = useState<TableTab | null>(null);
  const [items, setItems] = useState<{ product_name: string; quantity: number; total: number }[]>([]);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const db = adminClient();
      const { data } = await db.from('table_tabs').select('*').eq('table_id', tableId).in('status', ['open', 'closed']).maybeSingle();
      if (!alive || !data) return;
      setTab(data as TableTab);
      const res = await db.from('tab_items').select('product_name,quantity,total').eq('tab_id', (data as TableTab).id).is('cancelled_at', null).order('created_at');
      if (alive && res.data) setItems(res.data as typeof items);
    })();
    return () => {
      alive = false;
    };
  }, [tableId]);
  if (!tab) return null;
  const consumed = items.reduce((s, i) => s + i.total, 0);
  return (
    <div className="tables-modal-tab">
      <strong>
        Garçom: {tab.waiter_name || '—'} · {tab.status === 'open' ? `consumo ${money(consumed)}` : `fechada em ${money(tab.total)}${tab.payment_method ? ` (${PAYMENT_LABEL[tab.payment_method]})` : ''}`}
      </strong>
      {items.length > 0 && (
        <ul>
          {items.map((i, n) => (
            <li key={n}>
              {i.quantity}× {i.product_name} <b>{money(i.total)}</b>
            </li>
          ))}
        </ul>
      )}
      {tab.status === 'open' && <small>Para trocar o garçom desta mesa, use Garçons → Equipe → Mesas abertas agora.</small>}
    </div>
  );
}
