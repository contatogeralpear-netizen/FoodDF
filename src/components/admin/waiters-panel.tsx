'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Copy,
  BookOpen,
  ChefHat,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LogOut,
  Medal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Trophy,
  UserRound,
  X,
} from 'lucide-react';
import { adminClient } from '@/lib/admin';
import { money } from '@/lib/domain';
import {
  DEFAULT_STAFF_SETTINGS,
  PAYMENT_LABEL,
  PERIOD_LABEL,
  WAITER_KIND_LABEL,
  dateTime,
  itemDetailText,
  periodRange,
  serviceDayIso,
  kitchenPath,
  waiterPath,
  type ItemDetails,
  type Period,
  type StaffSettings,
  type TableTab,
  type Waiter,
  type WaiterKind,
} from '@/lib/staff';

type Access = { codes: Record<string, string>; kitchen_code: string | null; online: Record<string, string>; kitchen_online: boolean };
type SaleItem = { id: string; tab_id: string; product_name: string; quantity: number; total: number; details: ItemDetails; notes: string; created_at: string; cancelled_at: string | null };
type Tab = 'team' | 'sales' | 'ranking' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'team', label: 'Equipe' },
  { id: 'sales', label: 'Vendas' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'settings', label: 'Configurações' },
];

function errorText(err: { message?: string } | null, fallback: string) {
  const msg = err?.message || '';
  return msg && !/violates|syntax|function|permission denied|column/i.test(msg) ? msg : fallback;
}

/** Instruções resumidas e as rotas da equipe (garçom e cozinha). */
function StaffGuide({ restaurantSlug, copy }: { restaurantSlug: string; copy: (text: string, label: string) => Promise<void> }) {
  const origin = typeof window === 'undefined' ? 'https://fooddf.com.br' : window.location.origin;
  const routes = [
    {
      key: 'waiter',
      Icon: UserRound,
      title: 'Painel do garçom',
      where: 'No celular de cada garçom',
      url: `${origin}${waiterPath(restaurantSlug)}`,
      steps: [
        'Cadastre o garçom em “Novo garçom” e marque “Trabalha hoje”.',
        'Envie a ele o link abaixo e o código dele (cada garçom tem o seu).',
        'No celular, ele abre o link e entra com o código.',
        'Mesas → abrir mesa → lançar os itens → “Enviar para Cozinha”.',
        '“FECHAR MESA” → forma de pagamento (cartão, dinheiro ou Pix na maquininha) → “Liberar MESA” depois da limpeza.',
      ],
    },
    {
      key: 'kitchen',
      Icon: ChefHat,
      title: 'Monitor da cozinha',
      where: 'No tablet, computador ou TV da cozinha',
      url: `${origin}${kitchenPath(restaurantSlug)}`,
      steps: [
        'Em Pedidos → Cozinha, clique em “Gerar código de 5 números”.',
        'Abra o link abaixo no aparelho da cozinha e digite o código.',
        'Os pedidos das mesas e os de delivery (depois de “Confirmar e iniciar preparo”) chegam por ordem.',
        'Toque em “Preparar” e depois em “Pronto”: o garçom (ou o painel, no delivery) recebe o aviso.',
      ],
    },
  ];
  return (
    <details className="staff-guide" open>
      <summary><BookOpen size={16} /> Como usar: rotas e instruções da equipe</summary>
      <div className="staff-guide-grid">
        {routes.map(r => (
          <article key={r.key} className="staff-guide-card">
            <header>
              <span className="staff-guide-icon"><r.Icon size={18} /></span>
              <div>
                <strong>{r.title}</strong>
                <small>{r.where}</small>
              </div>
            </header>
            <div className="staff-guide-route">
              <code>{r.url.replace(/^https?:\/\//, '')}</code>
              <button type="button" className="button secondary small" onClick={() => void copy(r.url, 'Link')}><Copy size={13} /> Copiar</button>
              <a className="button secondary small" href={r.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} /> Abrir</a>
            </div>
            <ol>{r.steps.map(step => <li key={step}>{step}</li>)}</ol>
          </article>
        ))}
      </div>
      <p className="waiters-muted">
        Cada código só funciona no endereço do seu restaurante. O garçom vê só as mesas dele, a cozinha não vê valores, e nenhum dos dois acessa este painel.
      </p>
    </details>
  );
}

/** Aba "Garçons" do painel do restaurante (plano Ilimitado). */
export function WaitersPanel({ restaurantId, restaurantSlug }: { restaurantId: string; restaurantSlug: string }) {
  const [tab, setTab] = useState<Tab>('team');
  const [waiters, setWaiters] = useState<Waiter[]>([]);
  const [access, setAccess] = useState<Access>({ codes: {}, kitchen_code: null, online: {}, kitchen_online: false });
  const [openTabs, setOpenTabs] = useState<TableTab[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const db = adminClient();
    const [w, a, t] = await Promise.all([
      db.from('waiters').select('*').eq('restaurant_id', restaurantId).is('deleted_at', null).order('name'),
      db.rpc('fooddf_staff_access', { rid: restaurantId }),
      db.from('table_tabs').select('*').eq('restaurant_id', restaurantId).in('status', ['open', 'closed']).order('opened_at'),
    ]);
    if (w.error || a.error) setError('Não foi possível carregar os garçons. Tente atualizar a página.');
    else setError('');
    setWaiters((w.data as Waiter[]) || []);
    if (a.data) setAccess(a.data as Access);
    setOpenTabs((t.data as TableTab[]) || []);
    setLoaded(true);
  }, [restaurantId]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30000);
    return () => window.clearInterval(id);
  }, [load]);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(n => (n === msg ? '' : n)), 4000);
  };

  return (
    <div className="waiters-panel">
      <div className="reservations-tabs" role="tablist" aria-label="Garçons">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {error && <p className="waiters-error" role="alert">{error}</p>}
      {notice && <p className="waiters-notice" role="status">{notice}</p>}
      {tab === 'team' && (
        <TeamTab restaurantId={restaurantId} restaurantSlug={restaurantSlug} waiters={waiters} access={access} openTabs={openTabs} loaded={loaded} reload={load} flash={flash} />
      )}
      {tab === 'sales' && <SalesTab restaurantId={restaurantId} waiters={waiters} />}
      {tab === 'ranking' && <RankingTab restaurantId={restaurantId} waiters={waiters} />}
      {tab === 'settings' && <SettingsTab restaurantId={restaurantId} restaurantSlug={restaurantSlug} flash={flash} />}
    </div>
  );
}

/* ------------------------------------------------------------------ Equipe */

function TeamTab({
  restaurantId,
  restaurantSlug,
  waiters,
  access,
  openTabs,
  loaded,
  reload,
  flash,
}: {
  restaurantId: string;
  restaurantSlug: string;
  waiters: Waiter[];
  access: Access;
  openTabs: TableTab[];
  loaded: boolean;
  reload: () => Promise<void>;
  flash: (msg: string) => void;
}) {
  const [editing, setEditing] = useState<Waiter | 'new' | null>(null);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState('');
  const [created, setCreated] = useState<{ name: string; code: string } | null>(null);
  const today = serviceDayIso();
  const onDuty = waiters.filter(w => w.active && w.on_duty_date === today);

  async function run(key: string, fn: () => PromiseLike<{ error: { message?: string } | null }>, ok: string, fallback: string) {
    setBusy(key);
    const { error } = await fn();
    setBusy('');
    if (error) return flash(errorText(error, fallback));
    flash(ok);
    await reload();
  }

  const db = adminClient();
  const link = typeof window === 'undefined' ? waiterPath(restaurantSlug) : `${window.location.origin}${waiterPath(restaurantSlug)}`;

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      flash(`${label} copiado.`);
    } catch {
      flash('Não foi possível copiar.');
    }
  }

  return (
    <div className="waiters-team">
      <StaffGuide restaurantSlug={restaurantSlug} copy={copy} />
      <div className="waiters-toolbar">
        <div>
          <strong>Link do painel do garçom</strong>
          <span>{link}</span>
        </div>
        <button type="button" className="button secondary small" onClick={() => void copy(link, 'Link')}>
          <Copy size={14} /> Copiar link
        </button>
        <button type="button" className="button small" onClick={() => setEditing('new')}>
          <Plus size={14} /> Novo garçom
        </button>
      </div>

      <section className="waiters-section">
        <h3>Garçons do dia ({onDuty.length})</h3>
        <p className="waiters-muted">
          Marque quem trabalha hoje. O garçom <b>temporário</b> só entra no painel no dia em que estiver marcado; o acesso acaba às 06:00 do dia seguinte.
        </p>
        {loaded && waiters.length === 0 && <p className="waiters-empty">Nenhum garçom cadastrado. Clique em “Novo garçom”.</p>}
        <ul className="waiters-list">
          {waiters.map(w => {
            const code = access.codes[w.id];
            const online = Boolean(access.online[w.id]);
            const working = w.on_duty_date === today;
            const tabs = openTabs.filter(t => t.waiter_id === w.id);
            return (
              <li key={w.id} className={`waiter-card ${w.active ? '' : 'is-inactive'}`}>
                <div className="waiter-card-main">
                  <span className="waiter-avatar">{w.name.slice(0, 1).toUpperCase()}</span>
                  <div>
                    <strong>{w.name}</strong>
                    <span className="waiter-tags">
                      <em className={`waiter-kind is-${w.kind}`}>{WAITER_KIND_LABEL[w.kind]}</em>
                      {!w.active && <em className="waiter-kind is-off">Desativado</em>}
                      <em className={`waiter-online ${online ? 'is-on' : ''}`}>{online ? 'Conectado agora' : 'Desconectado'}</em>
                      {tabs.length > 0 && <em className="waiter-kind is-tabs">{tabs.length} {tabs.length === 1 ? 'mesa aberta' : 'mesas abertas'}</em>}
                    </span>
                    {w.phone && <small>{w.phone}</small>}
                  </div>
                  <label className="waiter-duty">
                    <input
                      type="checkbox"
                      checked={working}
                      disabled={!w.active || busy === `duty-${w.id}`}
                      onChange={e =>
                        void run(
                          `duty-${w.id}`,
                          () => db.rpc('fooddf_waiter_set_duty', { rid: restaurantId, p_waiter: w.id, p_on: e.target.checked }),
                          e.target.checked ? `${w.name} está na escala de hoje.` : `${w.name} saiu da escala de hoje.`,
                          'Não foi possível alterar a escala.',
                        )
                      }
                    />
                    Trabalha hoje
                  </label>
                </div>
                <div className="waiter-code">
                  <KeyRound size={15} />
                  <span>Código:</span>
                  <b>{code ? (shown[w.id] ? code : '••••••') : '—'}</b>
                  {code && (
                    <>
                      <button type="button" className="waiter-icon" onClick={() => setShown(s => ({ ...s, [w.id]: !s[w.id] }))} aria-label={shown[w.id] ? 'Ocultar código' : 'Mostrar código'}>
                        {shown[w.id] ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                      <button type="button" className="waiter-icon" onClick={() => void copy(code, 'Código')} aria-label="Copiar código">
                        <Copy size={15} />
                      </button>
                    </>
                  )}
                </div>
                <div className="waiter-actions">
                  <button type="button" className="button secondary small" onClick={() => setEditing(w)}>
                    <Pencil size={13} /> Editar
                  </button>
                  <button
                    type="button"
                    className="button secondary small"
                    disabled={busy === `code-${w.id}`}
                    onClick={() => {
                      if (!window.confirm(`Gerar um novo código para ${w.name}? O código atual deixa de funcionar e ele sai do painel.`)) return;
                      void (async () => {
                        setBusy(`code-${w.id}`);
                        const { data, error } = await db.rpc('fooddf_waiter_new_code', { rid: restaurantId, p_waiter: w.id, p_code: null });
                        setBusy('');
                        if (error) return flash(errorText(error, 'Não foi possível gerar o código.'));
                        setCreated({ name: w.name, code: String(data) });
                        await reload();
                      })();
                    }}
                  >
                    <RefreshCw size={13} /> Novo código
                  </button>
                  <button
                    type="button"
                    className="button secondary small"
                    disabled={!online || busy === `out-${w.id}`}
                    onClick={() =>
                      void run(`out-${w.id}`, () => db.rpc('fooddf_waiter_revoke', { rid: restaurantId, p_waiter: w.id }), `${w.name} foi desconectado.`, 'Não foi possível encerrar a sessão.')
                    }
                  >
                    <LogOut size={13} /> Encerrar sessão
                  </button>
                  <button
                    type="button"
                    className="button secondary small"
                    disabled={busy === `reset-${w.id}`}
                    onClick={() => {
                      if (!window.confirm(`Zerar os valores de ${w.name}? Vendas e atendimentos passam a contar a partir de agora (o histórico continua no Financeiro).`)) return;
                      void run(`reset-${w.id}`, () => db.rpc('fooddf_waiter_reset_stats', { rid: restaurantId, p_waiter: w.id }), `Valores de ${w.name} zerados.`, 'Não foi possível zerar os valores.');
                    }}
                  >
                    <RotateCcw size={13} /> Zerar valores
                  </button>
                  <button
                    type="button"
                    className="button secondary small waiter-danger"
                    disabled={busy === `del-${w.id}`}
                    onClick={() => {
                      if (!window.confirm(`Excluir ${w.name}? O código deixa de funcionar. As vendas já registradas continuam nos relatórios.`)) return;
                      void run(`del-${w.id}`, () => db.rpc('fooddf_waiter_delete', { rid: restaurantId, p_waiter: w.id }), `${w.name} foi excluído.`, 'Não foi possível excluir.');
                    }}
                  >
                    <Trash2 size={13} /> Excluir
                  </button>
                </div>
                {w.stats_reset_at && <small className="waiters-muted">Valores zerados em {dateTime(w.stats_reset_at)}.</small>}
              </li>
            );
          })}
        </ul>
      </section>

      <OpenTabsSection restaurantId={restaurantId} openTabs={openTabs} waiters={waiters} reload={reload} flash={flash} />

      {editing && (
        <WaiterForm
          restaurantId={restaurantId}
          waiter={editing === 'new' ? null : editing}
          today={today}
          onClose={() => setEditing(null)}
          onSaved={async (name, code, isNew) => {
            setEditing(null);
            if (isNew && code) setCreated({ name, code });
            else flash(`${name} atualizado.`);
            await reload();
          }}
        />
      )}

      {created && (
        <div className="waiters-modal-backdrop" onClick={() => setCreated(null)}>
          <div className="waiters-modal" role="dialog" aria-modal="true" aria-labelledby="code-title" onClick={e => e.stopPropagation()}>
            <button type="button" className="waiters-modal-close" onClick={() => setCreated(null)} aria-label="Fechar">
              <X size={18} />
            </button>
            <h3 id="code-title">Código de {created.name}</h3>
            <strong className="waiters-big-code">{created.code}</strong>
            <p className="waiters-muted">
              Entregue este código ao garçom. Ele entra em <b>{link}</b> com o código. Cada garçom tem o seu: assim cada venda fica registrada no nome certo.
            </p>
            <div className="waiter-actions">
              <button type="button" className="button secondary small" onClick={() => void copy(created.code, 'Código')}>
                <Copy size={13} /> Copiar código
              </button>
              <button type="button" className="button secondary small" onClick={() => void copy(`${link}\nCódigo: ${created.code}`, 'Link e código')}>
                <Copy size={13} /> Copiar link e código
              </button>
              <button type="button" className="button small" onClick={() => setCreated(null)}>
                Pronto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OpenTabsSection({
  restaurantId,
  openTabs,
  waiters,
  reload,
  flash,
}: {
  restaurantId: string;
  openTabs: TableTab[];
  waiters: Waiter[];
  reload: () => Promise<void>;
  flash: (msg: string) => void;
}) {
  const [target, setTarget] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const active = waiters.filter(w => w.active);
  if (!openTabs.length) return null;
  return (
    <section className="waiters-section">
      <h3>Mesas abertas agora</h3>
      <p className="waiters-muted">Para trocar o garçom responsável por uma mesa (troca de turno, falta), escolha outro garçom e clique em Transferir.</p>
      <ul className="waiters-open-tabs">
        {openTabs.map(t => (
          <li key={t.id}>
            <strong>{t.table_label}</strong>
            <span>
              {t.status === 'closed' ? 'Fechada, em limpeza' : `Aberta às ${dateTime(t.opened_at)}`} · {t.guests} {t.guests === 1 ? 'pessoa' : 'pessoas'} · {t.waiter_name || 'Sem garçom'}
            </span>
            {t.status === 'open' && (
              <span className="waiters-transfer">
                <select value={target[t.id] || ''} onChange={e => setTarget(s => ({ ...s, [t.id]: e.target.value }))} aria-label={`Novo garçom da ${t.table_label}`}>
                  <option value="">Transferir para…</option>
                  {active
                    .filter(w => w.id !== t.waiter_id)
                    .map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  className="button secondary small"
                  disabled={!target[t.id] || busy === t.id}
                  onClick={() =>
                    void (async () => {
                      setBusy(t.id);
                      const { error } = await adminClient().rpc('fooddf_tab_transfer', { rid: restaurantId, p_tab: t.id, p_waiter: target[t.id] });
                      setBusy('');
                      if (error) return flash(errorText(error, 'Não foi possível transferir a mesa.'));
                      flash(`${t.table_label} transferida.`);
                      await reload();
                    })()
                  }
                >
                  <ArrowRightLeft size={13} /> Transferir
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function WaiterForm({
  restaurantId,
  waiter,
  today,
  onClose,
  onSaved,
}: {
  restaurantId: string;
  waiter: Waiter | null;
  today: string;
  onClose: () => void;
  onSaved: (name: string, code: string | null, isNew: boolean) => Promise<void>;
}) {
  const [name, setName] = useState(waiter?.name || '');
  const [phone, setPhone] = useState(waiter?.phone || '');
  const [kind, setKind] = useState<WaiterKind>(waiter?.kind || 'fixed');
  const [active, setActive] = useState(waiter?.active ?? true);
  const [onDuty, setOnDuty] = useState(waiter ? waiter.on_duty_date === today : true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (name.trim().length < 2) return setError('Informe o nome do garçom.');
    setBusy(true);
    setError('');
    const { data, error: err } = await adminClient().rpc('fooddf_waiter_save', {
      rid: restaurantId,
      p_id: waiter?.id || null,
      p_name: name.trim(),
      p_phone: phone.trim(),
      p_kind: kind,
      p_active: active,
      p_on_duty: onDuty,
      p_code: code.trim() || null,
    });
    setBusy(false);
    if (err) return setError(errorText(err, 'Não foi possível salvar o garçom.'));
    const result = data as { code: string | null };
    await onSaved(name.trim(), !waiter || code.trim() ? result.code : null, !waiter || Boolean(code.trim()));
  }

  return (
    <div className="waiters-modal-backdrop" onClick={onClose}>
      <form
        className="waiters-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="waiter-form-title"
        onClick={e => e.stopPropagation()}
        onSubmit={e => {
          e.preventDefault();
          void save();
        }}
      >
        <button type="button" className="waiters-modal-close" onClick={onClose} aria-label="Fechar">
          <X size={18} />
        </button>
        <h3 id="waiter-form-title">
          <UserRound size={18} /> {waiter ? `Editar ${waiter.name}` : 'Novo garçom'}
        </h3>
        <label className="waiters-field">
          <span>Nome</span>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={60} autoFocus placeholder="Ex.: Carlos" />
        </label>
        <label className="waiters-field">
          <span>Telefone (opcional)</span>
          <input value={phone} onChange={e => setPhone(e.target.value)} maxLength={20} inputMode="tel" placeholder="(61) 99999-9999" />
        </label>
        <div className="waiters-field">
          <span>Tipo</span>
          <div className="waiters-segment">
            {(['fixed', 'temporary'] as WaiterKind[]).map(k => (
              <button key={k} type="button" className={kind === k ? 'active' : ''} onClick={() => setKind(k)}>
                {WAITER_KIND_LABEL[k]}
              </button>
            ))}
          </div>
          <small className="waiters-muted">
            {kind === 'fixed' ? 'Fixo: entra em qualquer dia com o código.' : 'Temporário (freelancer): só entra no dia em que estiver em “Trabalha hoje”.'}
          </small>
        </div>
        <label className="waiters-check">
          <input type="checkbox" checked={onDuty} onChange={e => setOnDuty(e.target.checked)} /> Trabalha hoje
        </label>
        <label className="waiters-check">
          <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} /> Acesso ativo
        </label>
        <label className="waiters-field">
          <span>{waiter ? 'Trocar o código (opcional)' : 'Código (opcional)'}</span>
          <input
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
            placeholder="Deixe em branco para gerar um código aleatório"
            autoComplete="off"
          />
          <small className="waiters-muted">De 6 a 12 letras e números (ex.: CARLOS7). Em branco, o sistema cria um código seguro.</small>
        </label>
        {error && <p className="waiters-error">{error}</p>}
        <div className="waiter-actions">
          <button type="button" className="button secondary small" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button small" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={14} /> : <Save size={14} />} Salvar
          </button>
        </div>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ Vendas e ranking */

type WaiterSales = { waiter: Waiter | null; id: string; name: string; tabs: TableTab[]; total: number; count: number };

function useSales(restaurantId: string, waiters: Waiter[], period: Period) {
  const [tabs, setTabs] = useState<TableTab[]>([]);
  const [items, setItems] = useState<SaleItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setLoaded(false);
    const { from, to } = periodRange(period);
    void (async () => {
      const db = adminClient();
      const { data, error: err } = await db
        .from('table_tabs')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .in('status', ['closed', 'released'])
        .gte('closed_at', from.toISOString())
        .lt('closed_at', to.toISOString())
        .order('closed_at', { ascending: false })
        .limit(2000);
      if (!alive) return;
      if (err) {
        setError('Não foi possível carregar as vendas.');
        setLoaded(true);
        return;
      }
      const list = (data as TableTab[]) || [];
      const all: SaleItem[] = [];
      for (let i = 0; i < list.length; i += 150) {
        const ids = list.slice(i, i + 150).map(t => t.id);
        const res = await db.from('tab_items').select('id,tab_id,product_name,quantity,total,details,notes,created_at,cancelled_at').in('tab_id', ids);
        if (res.data) all.push(...(res.data as SaleItem[]));
      }
      if (!alive) return;
      setTabs(list);
      setItems(all);
      setError('');
      setLoaded(true);
    })();
    return () => {
      alive = false;
    };
  }, [restaurantId, period]);

  // "Zerar valores" de cada garçom: só contam as mesas fechadas depois do reset.
  const byWaiter = useMemo(() => {
    const map = new Map<string, WaiterSales>();
    for (const t of tabs) {
      const w = waiters.find(x => x.id === t.waiter_id) || null;
      if (w?.stats_reset_at && t.closed_at && Date.parse(t.closed_at) < Date.parse(w.stats_reset_at)) continue;
      const key = t.waiter_id || 'none';
      const cur = map.get(key) || { waiter: w, id: key, name: w?.name || t.waiter_name || 'Sem garçom', tabs: [], total: 0, count: 0 };
      cur.tabs.push(t);
      cur.total += t.total;
      cur.count += 1;
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [tabs, waiters]);

  return { byWaiter, items, loaded, error };
}

function PeriodChips({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  return (
    <div className="waiters-segment">
      {(['day', 'week', 'month'] as Period[]).map(p => (
        <button key={p} type="button" className={period === p ? 'active' : ''} onClick={() => onChange(p)}>
          {PERIOD_LABEL[p]}
        </button>
      ))}
    </div>
  );
}

function csvCell(v: string | number) {
  const s = String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function SalesTab({ restaurantId, waiters }: { restaurantId: string; waiters: Waiter[] }) {
  const [period, setPeriod] = useState<Period>('day');
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState<'tables' | 'products'>('tables');
  const [openTab, setOpenTab] = useState<string | null>(null);
  const { byWaiter, items, loaded, error } = useSales(restaurantId, waiters, period);
  const groups = byWaiter.filter(g => filter === 'all' || g.id === filter);
  const total = groups.reduce((s, g) => s + g.total, 0);
  const count = groups.reduce((s, g) => s + g.count, 0);
  const itemsOf = (tabId: string) => items.filter(i => i.tab_id === tabId);

  function exportCsv() {
    const rows = [['Garçom', 'Mesa', 'Aberta', 'Fechada', 'Pagamento', 'Produto', 'Quantidade', 'Valor do item (R$)', 'Hora do item', 'Total da mesa (R$)']];
    for (const g of groups)
      for (const t of g.tabs)
        for (const i of itemsOf(t.id).filter(x => !x.cancelled_at))
          rows.push([g.name, t.table_label, dateTime(t.opened_at), dateTime(t.closed_at), t.payment_method ? PAYMENT_LABEL[t.payment_method] : '', i.product_name, String(i.quantity), (i.total / 100).toFixed(2).replace('.', ','), dateTime(i.created_at), (t.total / 100).toFixed(2).replace('.', ',')]);
    const blob = new Blob(['﻿' + rows.map(r => r.map(csvCell).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vendas-garcons-${period}-${serviceDayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="waiters-sales">
      <div className="waiters-toolbar">
        <PeriodChips period={period} onChange={setPeriod} />
        <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filtrar por garçom">
          <option value="all">Todos os garçons</option>
          {waiters.map(w => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <div className="waiters-segment">
          <button type="button" className={view === 'tables' ? 'active' : ''} onClick={() => setView('tables')}>
            Por mesa
          </button>
          <button type="button" className={view === 'products' ? 'active' : ''} onClick={() => setView('products')}>
            Por produto
          </button>
        </div>
        <button type="button" className="button secondary small" disabled={!count} onClick={exportCsv}>
          <Download size={14} /> Exportar CSV
        </button>
      </div>
      <div className="waiters-kpis">
        <div>
          <span>Vendido</span>
          <strong>{money(total)}</strong>
        </div>
        <div>
          <span>Atendimentos (mesas)</span>
          <strong>{count}</strong>
        </div>
        <div>
          <span>Média por mesa</span>
          <strong>{count ? money(Math.round(total / count)) : '—'}</strong>
        </div>
      </div>
      {error && <p className="waiters-error">{error}</p>}
      {!loaded ? (
        <p className="waiters-empty">Carregando…</p>
      ) : groups.length === 0 ? (
        <p className="waiters-empty">Nenhuma mesa fechada neste período.</p>
      ) : (
        groups.map(g => {
          const products = new Map<string, { qty: number; total: number }>();
          for (const t of g.tabs)
            for (const i of itemsOf(t.id).filter(x => !x.cancelled_at)) {
              const p = products.get(i.product_name) || { qty: 0, total: 0 };
              p.qty += i.quantity;
              p.total += i.total;
              products.set(i.product_name, p);
            }
          return (
            <section key={g.id} className="waiters-section">
              <h3 className="waiters-group-title">
                {g.name}
                <span>
                  {g.count} {g.count === 1 ? 'mesa' : 'mesas'} · <b>{money(g.total)}</b>
                </span>
              </h3>
              {view === 'products' ? (
                <table className="waiters-table">
                  <thead>
                    <tr>
                      <th>Produto</th>
                      <th>Qtd.</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...products.entries()]
                      .sort((a, b) => b[1].total - a[1].total)
                      .map(([name, p]) => (
                        <tr key={name}>
                          <td>{name}</td>
                          <td>{p.qty}</td>
                          <td>{money(p.total)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              ) : (
                <table className="waiters-table">
                  <thead>
                    <tr>
                      <th>Mesa</th>
                      <th>Aberta</th>
                      <th>Fechada</th>
                      <th>Pagamento</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.tabs.map(t => (
                      <FragmentRows key={t.id} tab={t} items={itemsOf(t.id)} open={openTab === t.id} onToggle={() => setOpenTab(o => (o === t.id ? null : t.id))} />
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}

function FragmentRows({ tab, items, open, onToggle }: { tab: TableTab; items: SaleItem[]; open: boolean; onToggle: () => void }) {
  return (
    <>
      <tr className="waiters-row-click" onClick={onToggle} aria-expanded={open}>
        <td>
          <b>{tab.table_label}</b> <small>({tab.guests})</small>
        </td>
        <td>{dateTime(tab.opened_at)}</td>
        <td>{dateTime(tab.closed_at)}</td>
        <td>
          {tab.payment_method ? PAYMENT_LABEL[tab.payment_method] : '—'}
          {tab.split_count ? ` · dividida em ${tab.split_count}` : ''}
        </td>
        <td>
          <b>{money(tab.total)}</b>
          {tab.service_fee > 0 && <small> (taxa {money(tab.service_fee)})</small>}
        </td>
      </tr>
      {open && (
        <tr className="waiters-row-items">
          <td colSpan={5}>
            <ul>
              {items.map(i => (
                <li key={i.id} className={i.cancelled_at ? 'is-cancelled' : ''}>
                  <span>
                    {i.quantity}× {i.product_name}
                    {itemDetailText(i) && <small> · {itemDetailText(i)}</small>}
                    {i.notes && <em> · Obs.: {i.notes}</em>}
                  </span>
                  <span>
                    {dateTime(i.created_at)} · <b>{money(i.total)}</b>
                    {i.cancelled_at && ' · cancelado'}
                  </span>
                </li>
              ))}
              {items.length === 0 && <li>Sem itens.</li>}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}

function RankingTab({ restaurantId, waiters }: { restaurantId: string; waiters: Waiter[] }) {
  const [period, setPeriod] = useState<Period>('week');
  const { byWaiter, loaded } = useSales(restaurantId, waiters, period);
  const named = byWaiter.filter(g => g.id !== 'none');
  const bySales = [...named].sort((a, b) => b.total - a.total).slice(0, 3);
  const byCount = [...named].sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 3);
  const medals = ['is-gold', 'is-silver', 'is-bronze'];
  return (
    <div className="waiters-ranking">
      <div className="waiters-toolbar">
        <PeriodChips period={period} onChange={setPeriod} />
      </div>
      {!loaded ? (
        <p className="waiters-empty">Carregando…</p>
      ) : named.length === 0 ? (
        <p className="waiters-empty">Ainda não há mesas fechadas por garçons neste período.</p>
      ) : (
        <div className="waiters-podiums">
          {[
            { title: 'Top 3 em vendas', Icon: Trophy, list: bySales, value: (g: WaiterSales) => money(g.total), sub: (g: WaiterSales) => `${g.count} ${g.count === 1 ? 'mesa' : 'mesas'}` },
            { title: 'Top 3 em atendimentos', Icon: Medal, list: byCount, value: (g: WaiterSales) => `${g.count} ${g.count === 1 ? 'mesa' : 'mesas'}`, sub: (g: WaiterSales) => money(g.total) },
          ].map(({ title, Icon, list, value, sub }) => (
            <section key={title} className="waiters-section">
              <h3>
                <Icon size={18} /> {title}
              </h3>
              <ol className="waiters-podium">
                {list.map((g, i) => (
                  <li key={g.id} className={medals[i]}>
                    <span className="waiters-place">{i + 1}º</span>
                    <strong>{g.name}</strong>
                    <b>{value(g)}</b>
                    <small>{sub(g)}</small>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Configurações */

function SettingsTab({ restaurantId, restaurantSlug, flash }: { restaurantId: string; restaurantSlug: string; flash: (msg: string) => void }) {
  const [settings, setSettings] = useState<StaffSettings>(DEFAULT_STAFF_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState('');
  const [link, setLink] = useState('');

  useEffect(() => {
    void adminClient()
      .from('staff_settings')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle()
      .then(({ data }) => data && setSettings(data as StaffSettings));
    const url = `${window.location.origin}${waiterPath(restaurantSlug)}`;
    setLink(url);
    // QR do LINK de acesso do painel do garçom (não é cobrança: o pagamento é na maquininha).
    void import('qrcode')
      .then(QRCode => QRCode.toDataURL(url, { margin: 1, width: 240, errorCorrectionLevel: 'M' }))
      .then(setQr)
      .catch(() => setQr(''));
  }, [restaurantId, restaurantSlug]);

  async function save() {
    if (settings.kitchen_late_minutes <= settings.kitchen_warn_minutes) return flash('O tempo de “atrasado” precisa ser maior que o de “atenção”.');
    setBusy(true);
    const { error } = await adminClient()
      .from('staff_settings')
      .upsert({
        restaurant_id: restaurantId,
        service_fee_percent: settings.service_fee_percent,
        kitchen_warn_minutes: settings.kitchen_warn_minutes,
        kitchen_late_minutes: settings.kitchen_late_minutes,
        updated_at: new Date().toISOString(),
      });
    setBusy(false);
    flash(error ? 'Não foi possível salvar as configurações.' : 'Configurações salvas.');
  }

  const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Number(v.replace(',', '.')) || 0));

  return (
    <div className="waiters-settings">
      <section className="waiters-section">
        <h3>Conta da mesa</h3>
        <label className="waiters-field">
          <span>Taxa de serviço (%)</span>
          <input
            type="number"
            min={0}
            max={20}
            step={0.5}
            value={settings.service_fee_percent}
            onChange={e => setSettings(s => ({ ...s, service_fee_percent: num(e.target.value, 0, 20) }))}
          />
          <small className="waiters-muted">Use 0 para não cobrar. Com taxa, o garçom pode tirar a taxa ao fechar a mesa se o cliente pedir.</small>
        </label>
      </section>
      <section className="waiters-section">
        <h3>Tempo na cozinha</h3>
        <div className="waiters-grid-2">
          <label className="waiters-field">
            <span>Atenção (amarelo) após, em minutos</span>
            <input type="number" min={1} max={180} value={settings.kitchen_warn_minutes} onChange={e => setSettings(s => ({ ...s, kitchen_warn_minutes: num(e.target.value, 1, 180) }))} />
          </label>
          <label className="waiters-field">
            <span>Atrasado (vermelho) após, em minutos</span>
            <input type="number" min={2} max={240} value={settings.kitchen_late_minutes} onChange={e => setSettings(s => ({ ...s, kitchen_late_minutes: num(e.target.value, 2, 240) }))} />
          </label>
        </div>
        <small className="waiters-muted">O código do monitor da cozinha fica em Pedidos → Cozinha.</small>
      </section>
      <div className="waiter-actions">
        <button type="button" className="button small" disabled={busy} onClick={() => void save()}>
          {busy ? <LoaderCircle className="spin" size={14} /> : <Save size={14} />} Salvar configurações
        </button>
      </div>
      <section className="waiters-section waiters-qr">
        <div>
          <h3>Acesso dos garçons</h3>
          <p className="waiters-muted">
            Os garçons abrem <b>{link}</b> no celular e entram com o próprio código. Deixe este QR impresso no balcão para facilitar.
          </p>
        </div>
        {qr && <img src={qr} alt="QR code do link do painel do garçom" width={160} height={160} />}
      </section>
    </div>
  );
}
