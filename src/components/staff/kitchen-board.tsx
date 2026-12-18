'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Bike, ChefHat, Check, Clock3, Flame, Maximize2, Minimize2, RotateCcw, ShoppingBag, Undo2, UtensilsCrossed, Volume2, VolumeX } from 'lucide-react';
import { clock, itemDetailText, minutesSince, playStaffSound, type KitchenTicket, type TicketStatus } from '@/lib/staff';

type Filter = 'all' | 'table' | 'delivery';

const COLUMNS: { status: TicketStatus; title: string; empty: string }[] = [
  { status: 'queued', title: 'Novos', empty: 'Nenhum pedido novo.' },
  { status: 'preparing', title: 'Em preparo', empty: 'Nada em preparo agora.' },
  { status: 'ready', title: 'Prontos', empty: 'Nenhum pedido pronto aguardando.' },
];

/**
 * Tela da cozinha (KDS): fila por ordem de chegada, mesa ou DELIVERY em destaque, cronômetro e ações.
 * Usada no monitor da cozinha (/{slug}/cozinha) e na aba Cozinha do painel do restaurante.
 */
export function KitchenBoard({
  tickets,
  warnMinutes,
  lateMinutes,
  loaded,
  error,
  onStatus,
  onRefresh,
  standalone = false,
}: {
  tickets: KitchenTicket[];
  warnMinutes: number;
  lateMinutes: number;
  loaded: boolean;
  error: string;
  onStatus: (ticket: KitchenTicket, status: TicketStatus) => Promise<void>;
  onRefresh: () => void;
  standalone?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState('');
  const [sound, setSound] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const known = useRef<Set<string> | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  // Som quando chega pedido novo (não toca na primeira carga).
  useEffect(() => {
    if (!loaded) return;
    const ids = new Set(tickets.filter(t => t.status === 'queued').map(t => t.id));
    if (known.current && sound && [...ids].some(id => !known.current!.has(id))) playStaffSound('new');
    known.current = new Set([...(known.current || []), ...ids]);
  }, [tickets, loaded, sound]);

  // Tela sempre acesa no monitor da cozinha.
  useEffect(() => {
    if (!standalone || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const request = async () => {
      try {
        if (document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
      } catch {
        /* opcional */
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => null);
    };
  }, [standalone]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await rootRef.current?.requestFullscreen();
    } catch {
      /* navegador sem suporte */
    }
  }

  const visible = useMemo(
    () => tickets.filter(t => (filter === 'all' ? true : filter === 'table' ? t.source === 'table' : t.source !== 'table')),
    [tickets, filter]
  );
  const recent = useMemo(
    () => tickets.filter(t => t.status === 'done' || t.status === 'cancelled').sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)).slice(0, 8),
    [tickets]
  );
  const counts = useMemo(() => {
    const open = tickets.filter(t => t.status === 'queued' || t.status === 'preparing' || t.status === 'ready');
    return { all: open.length, table: open.filter(t => t.source === 'table').length, delivery: open.filter(t => t.source !== 'table').length };
  }, [tickets]);

  async function act(ticket: KitchenTicket, status: TicketStatus) {
    setBusy(ticket.id + status);
    try {
      await onStatus(ticket, status);
    } finally {
      setBusy('');
    }
  }

  return (
    <div ref={rootRef} className={`kds ${standalone ? 'is-standalone' : ''} ${fullscreen ? 'is-fullscreen' : ''}`}>
      <div className="kds-toolbar">
        <div className="kds-filters" role="tablist" aria-label="Filtrar pedidos da cozinha">
          {([
            ['all', 'Todos', counts.all],
            ['table', 'Mesas', counts.table],
            ['delivery', 'Delivery e retirada', counts.delivery],
          ] as const).map(([id, label, n]) => (
            <button key={id} type="button" role="tab" aria-selected={filter === id} className={filter === id ? 'active' : ''} onClick={() => setFilter(id)}>
              {label} <b>{n}</b>
            </button>
          ))}
        </div>
        <div className="kds-tools">
          <span className="kds-legend">
            <i className="is-ok" /> até {warnMinutes} min <i className="is-warn" /> até {lateMinutes} min <i className="is-late" /> atrasado
          </span>
          <button type="button" className="kds-icon" onClick={() => setSound(s => !s)} aria-label={sound ? 'Desligar som' : 'Ligar som'} title={sound ? 'Som ligado' : 'Som desligado'}>
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button type="button" className="kds-icon" onClick={onRefresh} aria-label="Atualizar" title="Atualizar">
            <RotateCcw size={18} />
          </button>
          <button type="button" className="kds-icon" onClick={() => void toggleFullscreen()} aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} title="Tela cheia">
            {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </div>

      {error && <p className="kds-error" role="alert">{error}</p>}

      {!loaded ? (
        <p className="kds-empty">Carregando a fila da cozinha…</p>
      ) : (
        <div className="kds-columns">
          {COLUMNS.map(col => {
            const list = visible.filter(t => t.status === col.status).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
            return (
              <section key={col.status} className={`kds-column is-${col.status}`} aria-label={col.title}>
                <h3>
                  {col.status === 'queued' ? <Clock3 size={18} /> : col.status === 'preparing' ? <Flame size={18} /> : <Check size={18} />}
                  {col.title} <span>{list.length}</span>
                </h3>
                {list.length === 0 && <p className="kds-empty small">{col.empty}</p>}
                {list.map(t => {
                  const waited = minutesSince(t.created_at, now);
                  const tone = t.status === 'ready' ? 'is-done' : waited >= lateMinutes ? 'is-late' : waited >= warnMinutes ? 'is-warn' : 'is-ok';
                  const isTable = t.source === 'table';
                  return (
                    <article key={t.id} className={`kds-ticket ${isTable ? 'is-table' : 'is-delivery'} ${tone}`}>
                      <header>
                        <strong className="kds-ticket-title">
                          {isTable ? <UtensilsCrossed size={18} /> : t.source === 'delivery' ? <Bike size={18} /> : <ShoppingBag size={18} />}
                          {isTable ? `MESA ${t.table_label}` : `${t.source === 'delivery' ? 'DELIVERY' : 'RETIRADA'} · ${t.reference}`}
                        </strong>
                        <span className="kds-timer" title={`Chegou às ${clock(t.created_at)}`}>
                          {t.status === 'ready' ? `Pronto ${clock(t.ready_at)}` : `${waited} min`}
                        </span>
                      </header>
                      <p className="kds-meta">
                        Chegou {clock(t.created_at)}
                        {t.waiter_name && <> · Garçom {t.waiter_name}</>}
                      </p>
                      <ul className="kds-items">
                        {t.items.map((item, i) => {
                          const details = itemDetailText(item);
                          return (
                            <li key={item.id || i} className={item.cancelled ? 'is-cancelled' : ''}>
                              <b>{item.quantity}×</b>
                              <div>
                                <span>{item.name}{item.cancelled && ' (CANCELADO)'}</span>
                                {details && <small>{details}</small>}
                                {item.notes && <em>Obs.: {item.notes}</em>}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      {t.notes && <p className="kds-notes">Obs. do pedido: {t.notes}</p>}
                      <div className="kds-actions">
                        {t.status === 'queued' && (
                          <>
                            <button type="button" className="kds-btn is-primary" disabled={Boolean(busy)} onClick={() => void act(t, 'preparing')}>
                              <ChefHat size={17} /> Iniciar preparo
                            </button>
                            <button type="button" className="kds-btn" disabled={Boolean(busy)} onClick={() => void act(t, 'ready')}>
                              <Check size={17} /> Pronto
                            </button>
                          </>
                        )}
                        {t.status === 'preparing' && (
                          <>
                            <button type="button" className="kds-btn is-success" disabled={Boolean(busy)} onClick={() => void act(t, 'ready')}>
                              <Check size={17} /> Pronto
                            </button>
                            <button type="button" className="kds-btn is-ghost" disabled={Boolean(busy)} onClick={() => void act(t, 'queued')} title="Voltar para Novos">
                              <Undo2 size={16} />
                            </button>
                          </>
                        )}
                        {t.status === 'ready' && (
                          <>
                            <button type="button" className="kds-btn" disabled={Boolean(busy)} onClick={() => void act(t, 'done')}>
                              <Check size={17} /> {isTable ? 'Retirado' : 'Concluir'}
                            </button>
                            <button type="button" className="kds-btn is-ghost" disabled={Boolean(busy)} onClick={() => void act(t, 'preparing')} title="Desfazer: voltar para Em preparo">
                              <Undo2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </section>
            );
          })}
        </div>
      )}

      {recent.length > 0 && (
        <details className="kds-recent">
          <summary>Finalizados nos últimos 30 minutos ({recent.length})</summary>
          <ul>
            {recent.map(t => (
              <li key={t.id}>
                <b>{t.source === 'table' ? `Mesa ${t.table_label}` : t.reference}</b> · {t.status === 'cancelled' ? 'Cancelado' : 'Finalizado'} às {clock(t.updated_at)} ·{' '}
                {t.items.filter(i => !i.cancelled).map(i => `${i.quantity}× ${i.name}`).join(', ')}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
