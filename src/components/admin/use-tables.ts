'use client';

import { useCallback, useState } from 'react';
import { adminClient } from '@/lib/admin';
import { compareTables, type RestaurantTable, type TableSession, type TableShape } from '@/lib/tables';

export type TableDraft = {
  id?: string;
  label: string;
  seats: number;
  area: string;
  shape: TableShape;
  active: boolean;
};

const HISTORY_DAYS = 92;

/** Mesas e histórico de ocupação de um restaurante, com as ações do salão. */
export function useTables(restaurantId: string) {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);

  const sortTables = (list: RestaurantTable[]) => [...list].sort(compareTables);

  const loadSessions = useCallback(async () => {
    const since = new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString();
    const { data, error } = await adminClient()
      .from('table_sessions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .gte('started_at', since)
      .order('started_at', { ascending: false })
      .limit(5000);
    if (!error) setSessions((data || []) as TableSession[]);
  }, [restaurantId]);

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      const { data, error } = await adminClient().from('restaurant_tables').select('*').eq('restaurant_id', restaurantId).limit(500);
      if (!quiet) setLoading(false);
      if (error) return 'Não foi possível carregar as mesas. Tente atualizar.';
      setTables(sortTables((data || []) as RestaurantTable[]));
      setLoaded(true);
      void loadSessions();
      return null;
    },
    [restaurantId, loadSessions]
  );

  const replace = (t: RestaurantTable) => setTables(old => sortTables(old.map(x => (x.id === t.id ? t : x))));

  async function seat(tableId: string, guests: number, name: string, reservationId: string | null) {
    const { data, error } = await adminClient().rpc('fooddf_table_seat', {
      p_table: tableId,
      p_guests: guests,
      p_name: name,
      p_reservation: reservationId,
    });
    if (error) return { error: friendly(error.message, 'Não foi possível ocupar a mesa.') };
    replace(data as RestaurantTable);
    void loadSessions();
    return { table: data as RestaurantTable };
  }

  async function release(tableId: string) {
    const { data, error } = await adminClient().rpc('fooddf_table_release', { p_table: tableId });
    if (error) return friendly(error.message, 'Não foi possível liberar a mesa.');
    replace(data as RestaurantTable);
    void loadSessions();
    return null;
  }

  async function saveTable(draft: TableDraft) {
    const values = {
      label: draft.label.trim(),
      seats: draft.seats,
      area: draft.area.trim() || 'Salão',
      shape: draft.shape,
      active: draft.active,
      updated_at: new Date().toISOString(),
    };
    const db = adminClient().from('restaurant_tables');
    const { data, error } = draft.id
      ? await db.update(values).eq('id', draft.id).eq('restaurant_id', restaurantId).select().single()
      : await db.insert({ ...values, restaurant_id: restaurantId, sort: tables.length }).select().single();
    if (error) return duplicate(error.code) ? 'Já existe uma mesa com esse nome.' : 'Não foi possível salvar a mesa.';
    const t = data as RestaurantTable;
    setTables(old => sortTables(draft.id ? old.map(x => (x.id === t.id ? t : x)) : [...old, t]));
    return null;
  }

  async function createMany(drafts: TableDraft[]) {
    const rows = drafts.map((d, i) => ({
      restaurant_id: restaurantId,
      label: d.label.trim(),
      seats: d.seats,
      area: d.area.trim() || 'Salão',
      shape: d.shape,
      active: true,
      sort: tables.length + i,
    }));
    const { data, error } = await adminClient().from('restaurant_tables').insert(rows).select();
    if (error) return duplicate(error.code) ? 'Alguma dessas mesas já existe. Mude o primeiro número.' : 'Não foi possível criar as mesas.';
    setTables(old => sortTables([...old, ...((data || []) as RestaurantTable[])]));
    return null;
  }

  async function removeTable(id: string) {
    const { error } = await adminClient().from('restaurant_tables').delete().eq('id', id).eq('restaurant_id', restaurantId);
    if (error) return 'Não foi possível excluir a mesa.';
    setTables(old => old.filter(t => t.id !== id));
    return null;
  }

  async function removeMany(ids: string[]) {
    if (!ids.length) return null;
    const { error } = await adminClient().from('restaurant_tables').delete().in('id', ids).eq('restaurant_id', restaurantId);
    if (error) return 'Não foi possível excluir as mesas.';
    setTables(old => old.filter(t => !ids.includes(t.id)));
    return null;
  }

  async function savePositions(positions: Record<string, { x: number; y: number }>) {
    const entries = Object.entries(positions);
    const results = await Promise.all(
      entries.map(([id, p]) =>
        adminClient()
          .from('restaurant_tables')
          .update({ pos_x: round(p.x), pos_y: round(p.y), updated_at: new Date().toISOString() })
          .eq('id', id)
          .eq('restaurant_id', restaurantId)
          .select()
          .single()
      )
    );
    const saved = results.filter(r => !r.error).map(r => r.data as RestaurantTable);
    setTables(old => sortTables(old.map(t => saved.find(s => s.id === t.id) || t)));
    return results.some(r => r.error) ? 'Algumas posições não foram salvas. Tente de novo.' : null;
  }

  return { tables, sessions, loaded, loading, load, loadSessions, seat, release, saveTable, createMany, removeTable, removeMany, savePositions };
}

const round = (n: number) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
const duplicate = (code?: string) => code === '23505';

function friendly(message: string | undefined, fallback: string) {
  const m = (message || '').trim();
  return /^(Mesa|Esta mesa|Informe|A mesa)/.test(m) ? m : fallback;
}
