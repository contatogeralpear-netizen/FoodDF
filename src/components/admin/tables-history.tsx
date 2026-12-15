'use client';

import { useMemo, useState } from 'react';
import { Armchair, Clock, Flame, RefreshCw, UserX, Users } from 'lucide-react';
import type { Reservation } from '@/lib/reservations';
import {
  formatDecimal,
  formatDuration,
  occupancyStats,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  type RestaurantTable,
  type TableSession,
} from '@/lib/tables';

const PERIODS = [7, 30, 90] as const;
/** Segunda a domingo, como o restaurante costuma ler a semana. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function TablesHistory({
  tables,
  sessions,
  reservations,
  now,
}: {
  tables: RestaurantTable[];
  sessions: TableSession[];
  reservations: Reservation[];
  now: Date;
}) {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const activeTables = tables.filter(t => t.active).length;
  const stats = useMemo(() => occupancyStats(sessions, reservations, activeTables, days, now), [sessions, reservations, activeTables, days, now]);
  const max = Math.max(0, ...stats.heat.flat());
  const topTable = stats.byTable[0]?.sessions || 1;

  return (
    <div className="tables-history">
      <div className="tables-history-head">
        <div>
          <h2>Ocupação do salão</h2>
          <p className="admin-muted">Montado a partir de cada vez que uma mesa foi ocupada e liberada no painel.</p>
        </div>
        <div className="admin-category-tabs">
          {PERIODS.map(p => (
            <button key={p} className={days === p ? 'active' : ''} onClick={() => setDays(p)}>
              Últimos {p} dias
            </button>
          ))}
        </div>
      </div>

      <div className="reservations-stats">
        <span>
          <Armchair size={20} />
          <b>{stats.sessions}</b> {stats.sessions === 1 ? 'mesa ocupada' : 'mesas ocupadas'}
        </span>
        <span>
          <Users size={20} />
          <b>{stats.guests}</b> pessoas atendidas
        </span>
        <span>
          <Clock size={20} />
          <b>{stats.avgStayMin ? formatDuration(stats.avgStayMin) : '—'}</b> tempo médio na mesa
        </span>
        <span>
          <RefreshCw size={20} />
          <b>{formatDecimal(stats.turnsPerTableDay)}x</b> giro por mesa ao dia
        </span>
        <span className={stats.noShowRate && stats.noShowRate >= 0.15 ? 'is-alert' : ''}>
          <UserX size={20} />
          <b>{stats.noShowRate == null ? '—' : `${Math.round(stats.noShowRate * 100)}%`}</b> das reservas não vieram
        </span>
      </div>

      {!stats.sessions ? (
        <section className="admin-card admin-empty-small">
          <Flame size={27} />
          <h3>Ainda não há ocupação neste período</h3>
          <p>Use &quot;Sentar cliente&quot; e &quot;Liberar mesa&quot; na aba Mesas. Cada ocupação entra aqui e mostra os dias e horários de maior movimento.</p>
        </section>
      ) : (
        <>
          <section className="admin-card">
            <div className="admin-section-title">
              <h2>Movimento por dia e horário</h2>
              {stats.peak && (
                <span className="admin-period">
                  Pico: {WEEKDAY_LONG[stats.peak.weekday]} às {stats.peak.hour}h · {formatDecimal(stats.peak.value)} mesas em média
                </span>
              )}
            </div>
            <div className="tables-heat-scroll">
              <table className="tables-heat">
                <thead>
                  <tr>
                    <th />
                    {stats.hours.map(h => (
                      <th key={h} scope="col">
                        {h}h
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {WEEK_ORDER.map(w => (
                    <tr key={w}>
                      <th scope="row">{WEEKDAY_SHORT[w]}</th>
                      {stats.hours.map(h => {
                        const v = stats.heat[w][h];
                        const level = max ? v / max : 0;
                        return (
                          <td
                            key={h}
                            title={`${WEEKDAY_LONG[w]} às ${h}h: ${formatDecimal(v)} mesas ocupadas em média`}
                            style={{ ['--heat' as string]: level.toFixed(3) }}
                            className={v > 0 ? (level >= 0.6 ? 'has-value is-hot' : 'has-value') : ''}
                          >
                            {v >= 0.05 ? formatDecimal(v) : ''}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="admin-chart-note">Cada número é a média de mesas ocupadas naquele dia da semana e horário. Quanto mais forte a cor, mais cheio o salão.</p>
          </section>

          <div className="tables-history-grid">
            <section className="admin-card">
              <h2>Mesas mais usadas</h2>
              <ul className="tables-rank">
                {stats.byTable.slice(0, 12).map(t => (
                  <li key={`${t.label}-${t.area}`}>
                    <span>
                      <b>{t.label}</b>
                      <small>
                        {t.area || '—'} · {t.avgStayMin ? `${formatDuration(t.avgStayMin)} em média` : 'sem tempo fechado'}
                      </small>
                    </span>
                    <i style={{ width: `${Math.max(6, (t.sessions / topTable) * 100)}%` }} />
                    <em>{t.sessions}x</em>
                  </li>
                ))}
              </ul>
            </section>
            <section className="admin-card">
              <h2>Por área</h2>
              <ul className="tables-rank">
                {stats.byArea.map(a => (
                  <li key={a.area}>
                    <span>
                      <b>{a.area}</b>
                      <small>{a.guests} pessoas</small>
                    </span>
                    <i style={{ width: `${Math.max(6, (a.sessions / (stats.byArea[0]?.sessions || 1)) * 100)}%` }} />
                    <em>{a.sessions}x</em>
                  </li>
                ))}
              </ul>
              {stats.noShows > 0 && (
                <p className="admin-muted tables-noshow-note">
                  {stats.noShows} {stats.noShows === 1 ? 'reserva marcada' : 'reservas marcadas'} como &quot;Não compareceu&quot; no período. Confirmar pelo WhatsApp 1h antes ajuda a
                  reduzir.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
