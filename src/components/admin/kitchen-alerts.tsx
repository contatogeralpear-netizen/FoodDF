'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { adminClient } from '@/lib/admin';
import { clock, notifyBrowser, playStaffSound, startVisiblePolling } from '@/lib/staff';

type Alert = { id: string; source: 'table' | 'delivery' | 'pickup'; reference: string; table_label: string; waiter_name: string; ready_at: string };

/**
 * Aviso de "pedido pronto" no painel do restaurante, em qualquer menu:
 * delivery/retirada na hora; mesa só quando o garçom não retira em 5 minutos.
 */
export function KitchenAlerts({ restaurantId, enabled, onOpenKitchen }: { restaurantId: string; enabled: boolean; onOpenKitchen: () => void }) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const seen = useRef(new Set<string>());

  const load = useCallback(async () => {
    const { data, error } = await adminClient().rpc('fooddf_kitchen_alerts', { rid: restaurantId });
    if (error || !Array.isArray(data)) return;
    const list = data as Alert[];
    const fresh = list.filter(a => !seen.current.has(a.id));
    if (fresh.length) {
      playStaffSound('ready');
      for (const a of fresh) {
        seen.current.add(a.id);
        notifyBrowser('Pedido pronto', a.source === 'table' ? `Mesa ${a.table_label} pronta há 5 min (garçom ${a.waiter_name})` : `${a.reference} pronto para ${a.source === 'delivery' ? 'embalar e enviar' : 'retirada'}`);
      }
    }
    setAlerts(list);
  }, [restaurantId]);

  useEffect(() => {
    if (!enabled) return;
    void load();
    return startVisiblePolling(() => void load(), 5000);
  }, [enabled, load]);

  async function dismiss(ids: string[]) {
    setAlerts(old => old.filter(a => !ids.includes(a.id)));
    await adminClient().rpc('fooddf_kitchen_ack', { rid: restaurantId, p_ids: ids });
  }

  if (!enabled || alerts.length === 0) return null;
  return (
    <div className="kitchen-alerts" role="alert" aria-live="assertive">
      {alerts.slice(0, 4).map(a => (
        <div key={a.id} className={`kitchen-alert ${a.source === 'table' ? 'is-table' : ''}`}>
          <BellRing size={20} />
          <div>
            <strong>{a.source === 'table' ? `Mesa ${a.table_label}: pedido pronto` : `Pedido ${a.reference} pronto`}</strong>
            <small>
              {a.source === 'table'
                ? `Pronto às ${clock(a.ready_at)} e ainda não retirado pelo garçom ${a.waiter_name}.`
                : `Pronto às ${clock(a.ready_at)}. ${a.source === 'delivery' ? 'Embale e envie.' : 'Aguardando retirada.'}`}
            </small>
          </div>
          <button type="button" className="kitchen-alert-open" onClick={() => { onOpenKitchen(); void dismiss([a.id]); }}>
            Ver
          </button>
          <button type="button" className="kitchen-alert-close" aria-label="Dispensar aviso" onClick={() => void dismiss([a.id])}>
            <X size={16} />
          </button>
        </div>
      ))}
      {alerts.length > 1 && (
        <button type="button" className="kitchen-alerts-clear" onClick={() => void dismiss(alerts.map(a => a.id))}>
          Dispensar todos ({alerts.length})
        </button>
      )}
    </div>
  );
}
