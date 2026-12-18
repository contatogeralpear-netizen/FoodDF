'use client';

import { useCallback, useEffect, useState } from 'react';
import { Copy, Eye, EyeOff, ExternalLink, KeyRound, LoaderCircle, MonitorSmartphone, RefreshCw } from 'lucide-react';
import { adminClient } from '@/lib/admin';
import { DEFAULT_STAFF_SETTINGS, kitchenPath, startVisiblePolling, type KitchenTicket, type StaffSettings, type TicketStatus } from '@/lib/staff';
import { KitchenBoard } from '../staff/kitchen-board';

/** Aba "Cozinha" dentro de Pedidos (login do dono). */
export function KitchenTab({ restaurantId, restaurantSlug, onOpenWaiters }: { restaurantId: string; restaurantSlug: string; onOpenWaiters: () => void }) {
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [settings, setSettings] = useState<StaffSettings>(DEFAULT_STAFF_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await adminClient().rpc('fooddf_kitchen_queue', { rid: restaurantId });
    if (err) setError('Não foi possível carregar a cozinha. Tente atualizar.');
    else {
      setTickets((data as KitchenTicket[]) || []);
      setError('');
    }
    setLoaded(true);
  }, [restaurantId]);

  useEffect(() => {
    void load();
    void adminClient()
      .from('staff_settings')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle()
      .then(({ data }) => data && setSettings(data as StaffSettings));
    return startVisiblePolling(() => void load(), 4000);
  }, [load, restaurantId]);

  async function onStatus(ticket: KitchenTicket, status: TicketStatus) {
    const { error: err } = await adminClient().rpc('fooddf_kitchen_set_status', { rid: restaurantId, p_ticket: ticket.id, p_status: status });
    if (err) setError(err.message);
    await load();
  }

  return (
    <div className="kitchen-tab">
      <div className="kitchen-tab-hint">
        <MonitorSmartphone size={20} />
        <p>
          Pedidos confirmados em <b>Confirmar e iniciar preparo</b> e os enviados pelos garçons chegam aqui por ordem de chegada. Para um tablet ou TV
          na cozinha sem o seu login, use o <b>monitor da cozinha</b> com o código abaixo.
        </p>
        <button type="button" className="button secondary small" onClick={onOpenWaiters}>
          Prazos e garçons
        </button>
      </div>
      <KitchenCodeCard restaurantId={restaurantId} restaurantSlug={restaurantSlug} />
      <KitchenBoard
        tickets={tickets}
        warnMinutes={settings.kitchen_warn_minutes}
        lateMinutes={settings.kitchen_late_minutes}
        loaded={loaded}
        error={error}
        onStatus={onStatus}
        onRefresh={() => void load()}
      />
    </div>
  );
}

/**
 * Código do monitor da cozinha: 5 números aleatórios. Só vale no endereço deste restaurante
 * (/{slug}/cozinha). Gerar um novo código desconecta o monitor que estiver aberto.
 */
function KitchenCodeCard({ restaurantId, restaurantSlug }: { restaurantId: string; restaurantSlug: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [origin, setOrigin] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await adminClient().rpc('fooddf_staff_access', { rid: restaurantId });
    if (err) setError('Não foi possível carregar o código da cozinha.');
    else {
      const access = data as { kitchen_code: string | null; kitchen_online: boolean };
      setCode(access.kitchen_code);
      setOnline(Boolean(access.kitchen_online));
    }
    setLoaded(true);
  }, [restaurantId]);

  useEffect(() => {
    setOrigin(window.location.origin);
    void load();
  }, [load]);

  async function generate(enabled: boolean) {
    if (code && enabled && !window.confirm('Gerar um novo código? O monitor da cozinha aberto agora será desconectado e precisará do novo código.')) return;
    if (!enabled && !window.confirm('Desativar o acesso do monitor da cozinha? O monitor aberto agora será desconectado.')) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { data, error: err } = await adminClient().rpc('fooddf_kitchen_code', { rid: restaurantId, p_enabled: enabled, p_code: null });
    setBusy(false);
    if (err) return setError(err.message || 'Não foi possível gerar o código.');
    setCode((data as string | null) || null);
    setOnline(false);
    setVisible(enabled);
    setMessage(enabled ? 'Código gerado. Digite-o no monitor da cozinha.' : 'Acesso do monitor desativado.');
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(`${label} copiado.`);
    } catch {
      setMessage('Não foi possível copiar. Selecione e copie manualmente.');
    }
  }

  const link = `${origin}${kitchenPath(restaurantSlug)}`;

  return (
    <section className="kitchen-code-card" aria-labelledby="kitchen-code-title">
      <div className="kitchen-code-info">
        <h3 id="kitchen-code-title">
          <KeyRound size={18} /> Código do monitor da cozinha
        </h3>
        <p>
          Abra <b>{link || kitchenPath(restaurantSlug)}</b> no tablet ou na TV da cozinha e digite o código. Ele só funciona no endereço do seu restaurante.
        </p>
        {loaded && code && (
          <span className={`kitchen-code-status ${online ? 'is-online' : ''}`}>{online ? 'Monitor conectado agora' : 'Nenhum monitor conectado agora'}</span>
        )}
      </div>
      <div className="kitchen-code-box">
        {!loaded ? (
          <span className="kitchen-code-empty">Carregando…</span>
        ) : code ? (
          <>
            <strong className="kitchen-code-value" aria-label={visible ? `Código ${code.split('').join(' ')}` : 'Código oculto'}>
              {visible ? code : '•••••'}
            </strong>
            <div className="kitchen-code-actions">
              <button type="button" className="button secondary small" onClick={() => setVisible(v => !v)}>
                {visible ? <EyeOff size={14} /> : <Eye size={14} />} {visible ? 'Ocultar' : 'Mostrar'}
              </button>
              <button type="button" className="button secondary small" onClick={() => void copy(code, 'Código')}>
                <Copy size={14} /> Copiar código
              </button>
              <button type="button" className="button secondary small" onClick={() => void copy(link, 'Link do monitor')}>
                <Copy size={14} /> Copiar link
              </button>
              <a className="button secondary small" href={kitchenPath(restaurantSlug)} target="_blank" rel="noreferrer">
                Abrir monitor <ExternalLink size={14} />
              </a>
              <button type="button" className="button secondary small" disabled={busy} onClick={() => void generate(true)}>
                {busy ? <LoaderCircle className="spin" size={14} /> : <RefreshCw size={14} />} Gerar novo código
              </button>
              <button type="button" className="button secondary small kitchen-code-off" disabled={busy} onClick={() => void generate(false)}>
                Desativar acesso
              </button>
            </div>
          </>
        ) : (
          <>
            <span className="kitchen-code-empty">Nenhum código ativo. O monitor da cozinha está bloqueado.</span>
            <button type="button" className="button small" disabled={busy} onClick={() => void generate(true)}>
              {busy ? <LoaderCircle className="spin" size={14} /> : <KeyRound size={14} />} Gerar código de 5 números
            </button>
          </>
        )}
        {message && <small className="kitchen-code-message">{message}</small>}
        {error && <small className="kitchen-code-error">{error}</small>}
      </div>
    </section>
  );
}
