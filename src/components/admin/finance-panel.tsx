'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, DollarSign, Filter, Package, Percent, Receipt, RefreshCw, ShoppingBag, TrendingUp, Wallet } from 'lucide-react';
import { adminClient, type AdminProduct } from '@/lib/admin';
import { money } from '@/lib/domain';
import { orderItemCost, pct, productCost, type IngredientCosts, type ProductCosting } from '@/lib/costing';
import type { Order } from './orders-panel';
import { PAYMENT_LABEL, type PaymentMethod, type TableTab } from '@/lib/staff';

type Channel = 'all' | 'online' | 'table';
type TabSaleItem = { tab_id: string; product_id: string | null; product_name: string; quantity: number; total: number };

type Period = 'today' | '7d' | '30d' | 'month' | 'all' | 'custom';
const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'Hoje' },
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: 'month', label: 'Este mês' },
  { id: 'all', label: 'Tudo' },
  { id: 'custom', label: 'Personalizado' },
];
type GroupBy = 'product' | 'category';

type Line = {
  orderId: string;
  channel: 'online' | 'table';
  day: string; // AAAA-MM-DD
  productId: string;
  name: string;
  category: string;
  qty: number;
  revenue: number;
  cost: number;
  hasCost: boolean;
};

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shortDay = (k: string) => {
  const [, m, d] = k.split('-');
  return `${d}/${m}`;
};

function periodRange(period: Period, from: string, to: string): [string, string] | null {
  const now = new Date();
  const today = dayKey(now);
  const back = (n: number) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
  if (period === 'today') return [today, today];
  if (period === '7d') return [back(6), today];
  if (period === '30d') return [back(29), today];
  if (period === 'month') return [dayKey(new Date(now.getFullYear(), now.getMonth(), 1)), today];
  if (period === 'custom') return [from || '0000-01-01', to || '9999-12-31'];
  return null;
}

export function FinancePanel({
  restaurantId,
  products,
  costs,
  ingCosts,
  onEditProduct,
}: {
  restaurantId: string;
  products: AdminProduct[];
  costs: Record<string, ProductCosting>;
  ingCosts: IngredientCosts;
  onEditProduct: (p: AdminProduct) => void;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tableTabs, setTableTabs] = useState<TableTab[]>([]);
  const [tableItems, setTableItems] = useState<TabSaleItem[]>([]);
  const [channel, setChannel] = useState<Channel>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState<Period>('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [category, setCategory] = useState('');
  const [productId, setProductId] = useState('');
  const [onlyCompleted, setOnlyCompleted] = useState(false);
  const [groupBy, setGroupBy] = useState<GroupBy>('product');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error } = await adminClient().rpc('fooddf_restaurant_orders', { rid: restaurantId });
    if (error) setError('Não foi possível carregar as vendas. Tente atualizar.');
    else setOrders(Array.isArray(data) ? (data as Order[]) : []);
    // Vendas no salão (mesas fechadas pelos garçons). Taxa de serviço fica fora do faturamento dos produtos.
    const db = adminClient();
    const tabs = await db.from('table_tabs').select('*').eq('restaurant_id', restaurantId).in('status', ['closed', 'released']).order('closed_at', { ascending: false }).limit(5000);
    const tabList = (tabs.data as TableTab[]) || [];
    const items: TabSaleItem[] = [];
    for (let i = 0; i < tabList.length; i += 150) {
      const res = await db
        .from('tab_items')
        .select('tab_id,product_id,product_name,quantity,total')
        .in('tab_id', tabList.slice(i, i + 150).map(t => t.id))
        .is('cancelled_at', null);
      if (res.data) items.push(...(res.data as TabSaleItem[]));
    }
    setTableTabs(tabList);
    setTableItems(items);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    void load();
  }, [load]);

  const productMap = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);
  const categories = useMemo(() => [...new Set(products.map(p => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [products]);

  /** Uma linha por item vendido (pedidos cancelados ficam de fora). */
  const allLines = useMemo(() => {
    const out: Line[] = [];
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      if (onlyCompleted && o.status !== 'completed') continue;
      const day = dayKey(new Date(o.created_at));
      for (const item of o.items || []) {
        const product = item.productId ? productMap.get(item.productId) : undefined;
        const qty = item.quantity || 1;
        const revenue = item.total ?? (item.unitPrice || 0) * qty;
        const c = product ? costs[product.id] : undefined;
        const base = product ? productCost(product.ingredients || [], c, ingCosts).total : 0;
        out.push({
          orderId: o.id,
          channel: 'online',
          day,
          productId: product?.id || `nome:${item.name}`,
          name: product?.name || item.name,
          category: product?.category || 'Sem categoria',
          qty,
          revenue,
          cost: orderItemCost(item, product, c, ingCosts),
          hasCost: base > 0,
        });
      }
    }
    const tabDay = new Map(tableTabs.map(t => [t.id, dayKey(new Date(t.closed_at || t.opened_at))]));
    for (const item of tableItems) {
      const day = tabDay.get(item.tab_id);
      if (!day) continue;
      const product = item.product_id ? productMap.get(item.product_id) : undefined;
      const base = product ? productCost(product.ingredients || [], costs[product.id], ingCosts).total : 0;
      out.push({
        orderId: `mesa:${item.tab_id}`,
        channel: 'table',
        day,
        productId: product?.id || `nome:${item.product_name}`,
        name: product?.name || item.product_name,
        category: product?.category || 'Sem categoria',
        qty: item.quantity,
        revenue: item.total,
        cost: base * item.quantity,
        hasCost: base > 0,
      });
    }
    return out;
  }, [orders, onlyCompleted, productMap, costs, ingCosts, tableTabs, tableItems]);

  const range = periodRange(period, from, to);
  const lines = useMemo(
    () =>
      allLines.filter(
        l =>
          (!range || (l.day >= range[0] && l.day <= range[1])) &&
          (channel === 'all' || l.channel === channel) &&
          (!category || l.category === category) &&
          (!productId || l.productId === productId)
      ),
    [allLines, range?.[0], range?.[1], category, productId, channel] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const kpi = useMemo(() => {
    const revenue = lines.reduce((s, l) => s + l.revenue, 0);
    const cost = lines.reduce((s, l) => s + l.cost, 0);
    const orderIds = new Set(lines.map(l => l.orderId));
    const items = lines.reduce((s, l) => s + l.qty, 0);
    const noCostRevenue = lines.filter(l => !l.hasCost).reduce((s, l) => s + l.revenue, 0);
    return {
      revenue,
      cost,
      profit: revenue - cost,
      margin: revenue ? ((revenue - cost) / revenue) * 100 : 0,
      orders: orderIds.size,
      ticket: orderIds.size ? revenue / orderIds.size : 0,
      items,
      noCostRevenue,
    };
  }, [lines]);

  const byDay = useMemo(() => {
    const map = new Map<string, { revenue: number; cost: number }>();
    for (const l of lines) {
      const d = map.get(l.day) || { revenue: 0, cost: 0 };
      d.revenue += l.revenue;
      d.cost += l.cost;
      map.set(l.day, d);
    }
    // Preenche os dias sem venda para o gráfico não "pular" datas.
    const keys = [...map.keys()].sort();
    if (keys.length) {
      const start = range && range[0] > '0001' && range[0] !== '0000-01-01' ? range[0] : keys[0];
      const end = range && range[1] < '9999' ? range[1] : keys[keys.length - 1];
      const out: { day: string; revenue: number; cost: number }[] = [];
      const cur = new Date(`${start}T12:00:00`);
      const last = new Date(`${end}T12:00:00`);
      let guard = 0;
      while (cur <= last && guard++ < 400) {
        const k = dayKey(cur);
        out.push({ day: k, ...(map.get(k) || { revenue: 0, cost: 0 }) });
        cur.setDate(cur.getDate() + 1);
      }
      return out.length > 92 ? out.slice(-92) : out;
    }
    return [];
  }, [lines]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; qty: number; revenue: number; cost: number; hasCost: boolean }>();
    for (const l of lines) {
      const key = groupBy === 'product' ? l.productId : l.category;
      const g = map.get(key) || { key, label: groupBy === 'product' ? l.name : l.category, qty: 0, revenue: 0, cost: 0, hasCost: true };
      g.qty += l.qty;
      g.revenue += l.revenue;
      g.cost += l.cost;
      g.hasCost = g.hasCost && l.hasCost;
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [lines, groupBy]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of lines) map.set(l.category, (map.get(l.category) || 0) + l.revenue);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [lines]);

  const productOptions = useMemo(
    () => products.filter(p => !category || p.category === category).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [products, category]
  );
  const salon = useMemo(() => {
    const inRange = tableTabs.filter(t => {
      const d = dayKey(new Date(t.closed_at || t.opened_at));
      return !range || (d >= range[0] && d <= range[1]);
    });
    const byPay = new Map<PaymentMethod, { count: number; total: number }>();
    for (const t of inRange) {
      if (!t.payment_method) continue;
      const cur = byPay.get(t.payment_method) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total += t.total;
      byPay.set(t.payment_method, cur);
    }
    return {
      count: inRange.length,
      total: inRange.reduce((s, t) => s + t.total, 0),
      fees: inRange.reduce((s, t) => s + t.service_fee, 0),
      byPay: [...byPay.entries()].sort((a, b) => b[1].total - a[1].total),
    };
  }, [tableTabs, range?.[0], range?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const missingCost = products.filter(p => p.active && !productCost(p.ingredients || [], costs[p.id], ingCosts).total);

  return (
    <div className="finance-panel">
      <div className="admin-tabs">
        <button type="button" className="active">
          Vendas
        </button>
      </div>

      {error && (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      )}

      <section className="admin-card finance-filters" aria-label="Filtros">
        <div className="finance-filters-head">
          <h2>
            <Filter size={18} /> Filtros
          </h2>
          <button type="button" className="icon-button" aria-label="Atualizar vendas" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={17} />
          </button>
        </div>
        <div className="admin-category-tabs">
          {PERIODS.map(p => (
            <button key={p.id} type="button" className={period === p.id ? 'active' : ''} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="finance-filter-fields">
          {period === 'custom' && (
            <>
              <label className="field">
                <span>De</span>
                <input type="date" value={from} onChange={e => setFrom(e.target.value)} />
              </label>
              <label className="field">
                <span>Até</span>
                <input type="date" value={to} onChange={e => setTo(e.target.value)} />
              </label>
            </>
          )}
          <label className="field">
            <span>Categoria</span>
            <select
              value={category}
              onChange={e => {
                setCategory(e.target.value);
                setProductId('');
              }}
            >
              <option value="">Todas as categorias</option>
              {categories.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Produto</span>
            <select value={productId} onChange={e => setProductId(e.target.value)}>
              <option value="">Todos os produtos</option>
              {productOptions.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Canal</span>
            <select value={channel} onChange={e => setChannel(e.target.value as Channel)}>
              <option value="all">Delivery, retirada e mesas</option>
              <option value="online">Só delivery e retirada</option>
              <option value="table">Só mesas (garçons)</option>
            </select>
          </label>
          <label className="finance-check">
            <input type="checkbox" checked={onlyCompleted} onChange={e => setOnlyCompleted(e.target.checked)} />
            Só pedidos concluídos
          </label>
        </div>
      </section>

      {loading ? (
        <p className="admin-muted">Carregando vendas…</p>
      ) : (
        <>
          <div className="finance-kpis">
            <Kpi Icon={DollarSign} label="Faturamento" value={money(kpi.revenue)} note={`${kpi.items} ${kpi.items === 1 ? 'item vendido' : 'itens vendidos'}`} />
            <Kpi Icon={Package} label="Custo dos produtos" value={money(kpi.cost)} note="Ingredientes, embalagem, energia, gás e mão de obra" />
            <Kpi
              Icon={Wallet}
              tone={kpi.profit < 0 ? 'bad' : 'good'}
              label="Lucro líquido"
              value={money(kpi.profit)}
              note="Faturamento menos o custo"
            />
            <Kpi Icon={Percent} tone={kpi.margin < 20 ? 'warn' : 'good'} label="Margem média" value={kpi.revenue ? pct(kpi.margin) : '—'} note="Lucro sobre o faturamento" />
            <Kpi Icon={ShoppingBag} label="Pedidos e mesas" value={String(kpi.orders)} note="Cancelados ficam de fora" />
            <Kpi Icon={Receipt} label="Ticket médio" value={money(Math.round(kpi.ticket))} note="Faturamento por pedido" />
          </div>

          {salon.count > 0 && channel !== 'online' && (
            <section className="admin-card finance-salon">
              <div className="admin-section-title">
                <h2>Vendas no salão (mesas dos garçons)</h2>
              </div>
              <p className="admin-muted">
                {salon.count} {salon.count === 1 ? 'mesa fechada' : 'mesas fechadas'} · <b>{money(salon.total)}</b> recebidos
                {salon.fees > 0 && <> · {money(salon.fees)} de taxa de serviço (fora do faturamento dos produtos)</>}
              </p>
              <ul className="finance-bars">
                {salon.byPay.map(([method, v]) => (
                  <li key={method}>
                    <div>
                      <span>
                        {PAYMENT_LABEL[method]} ({v.count})
                      </span>
                      <strong>{money(v.total)}</strong>
                    </div>
                    <i style={{ width: `${salon.total ? Math.max(2, (v.total / salon.total) * 100) : 0}%` }} />
                    <small>{salon.total ? pct((v.total / salon.total) * 100) : ''}</small>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(kpi.noCostRevenue > 0 || missingCost.length > 0) && (
            <div className="finance-warning">
              <AlertTriangle size={18} />
              <p>
                {kpi.noCostRevenue > 0 && (
                  <>
                    <strong>{money(kpi.noCostRevenue)}</strong> do faturamento é de produtos sem custo informado, então o lucro desses itens aparece igual ao valor vendido.{' '}
                  </>
                )}
                {missingCost.length > 0 && (
                  <>
                    Informe o custo em: {missingCost.slice(0, 4).map((p, i) => (
                      <span key={p.id}>
                        {i > 0 && ', '}
                        <button type="button" className="text-button" onClick={() => onEditProduct(p)}>
                          {p.name}
                        </button>
                      </span>
                    ))}
                    {missingCost.length > 4 && ` e mais ${missingCost.length - 4}`}.
                  </>
                )}
              </p>
            </div>
          )}

          {!lines.length ? (
            <div className="admin-card admin-empty-small">
              <BarChart3 size={27} />
              <h3>Nenhuma venda neste filtro</h3>
              <p>Escolha outro período, categoria ou produto.</p>
            </div>
          ) : (
            <>
              <div className="finance-charts">
                <section className="admin-card">
                  <div className="admin-section-title">
                    <h2>
                      <TrendingUp size={18} /> Faturamento, custo e lucro por dia
                    </h2>
                  </div>
                  <DailyChart data={byDay} />
                  <div className="finance-legend">
                    <span className="is-revenue">Faturamento</span>
                    <span className="is-cost">Custo</span>
                    <span className="is-profit">Lucro</span>
                  </div>
                </section>
                <section className="admin-card">
                  <div className="admin-section-title">
                    <h2>Faturamento por categoria</h2>
                  </div>
                  <ul className="finance-bars">
                    {byCategory.map(([name, value]) => (
                      <li key={name}>
                        <div>
                          <span>{name}</span>
                          <strong>{money(value)}</strong>
                        </div>
                        <i style={{ width: `${kpi.revenue ? Math.max(2, (value / kpi.revenue) * 100) : 0}%` }} />
                        <small>{kpi.revenue ? pct((value / kpi.revenue) * 100) : ''}</small>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <section className="admin-card">
                <div className="admin-section-title finance-table-head">
                  <h2>Resultado por {groupBy === 'product' ? 'produto' : 'categoria'}</h2>
                  <div className="admin-category-tabs">
                    <button type="button" className={groupBy === 'product' ? 'active' : ''} onClick={() => setGroupBy('product')}>
                      Produtos
                    </button>
                    <button type="button" className={groupBy === 'category' ? 'active' : ''} onClick={() => setGroupBy('category')}>
                      Categorias
                    </button>
                  </div>
                </div>
                <div className="finance-table-wrap">
                  <table className="finance-table">
                    <thead>
                      <tr>
                        <th scope="col">{groupBy === 'product' ? 'Produto' : 'Categoria'}</th>
                        <th scope="col">Qtd.</th>
                        <th scope="col">Faturamento</th>
                        <th scope="col">Custo</th>
                        <th scope="col">Lucro líquido</th>
                        <th scope="col">Margem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groups.map(g => {
                        const profit = g.revenue - g.cost;
                        const margin = g.revenue ? (profit / g.revenue) * 100 : 0;
                        return (
                          <tr key={g.key}>
                            <th scope="row">
                              {g.label}
                              {!g.hasCost && <small className="finance-nocost">sem custo</small>}
                            </th>
                            <td>{g.qty}</td>
                            <td>{money(g.revenue)}</td>
                            <td>{money(g.cost)}</td>
                            <td className={profit < 0 ? 'is-bad' : 'is-good'}>{money(profit)}</td>
                            <td>
                              <span className={`finance-margin ${margin < 0 ? 'is-bad' : margin < 20 ? 'is-warn' : 'is-good'}`}>{pct(margin)}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row">Total</th>
                        <td>{kpi.items}</td>
                        <td>{money(kpi.revenue)}</td>
                        <td>{money(kpi.cost)}</td>
                        <td>{money(kpi.profit)}</td>
                        <td>{kpi.revenue ? pct(kpi.margin) : '—'}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="admin-muted finance-note">
                  Valores dos itens, sem a taxa de entrega. O custo usa os valores cadastrados hoje em cada produto e ingrediente.
                </p>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Kpi({
  Icon,
  label,
  value,
  note,
  tone = '',
}: {
  Icon: typeof DollarSign;
  label: string;
  value: string;
  note: string;
  tone?: '' | 'good' | 'warn' | 'bad';
}) {
  return (
    <section className={`finance-kpi ${tone ? `is-${tone}` : ''}`}>
      <span>
        <Icon size={20} />
      </span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </section>
  );
}

/** Gráfico de barras (faturamento e custo) com a linha do lucro. */
function DailyChart({ data }: { data: { day: string; revenue: number; cost: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 240;
  const pad = { l: 56, r: 12, t: 12, b: 28 };
  const max = Math.max(1, ...data.map(d => Math.max(d.revenue, d.cost)));
  const min = Math.min(0, ...data.map(d => d.revenue - d.cost));
  const span = max - min || 1;
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const step = innerW / Math.max(1, data.length);
  const bw = Math.max(2, Math.min(18, step / 2.6));
  const y = (v: number) => pad.t + innerH - ((v - min) / span) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => min + span * t);
  const labelEvery = Math.ceil(data.length / 8);
  const profitPath = data.map((d, i) => `${i ? 'L' : 'M'}${pad.l + step * i + step / 2},${y(d.revenue - d.cost)}`).join(' ');
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="finance-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Faturamento, custo e lucro por dia" onMouseLeave={() => setHover(null)}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="finance-grid" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="finance-axis">
              {money(Math.round(t)).replace(',00', '')}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + step * i + step / 2;
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)}>
              <rect x={pad.l + step * i} y={pad.t} width={step} height={innerH} fill="transparent" />
              <rect x={x - bw - 1} y={y(d.revenue)} width={bw} height={Math.max(0, y(0) - y(d.revenue))} rx={3} className="finance-bar-revenue" />
              <rect x={x + 1} y={y(d.cost)} width={bw} height={Math.max(0, y(0) - y(d.cost))} rx={3} className="finance-bar-cost" />
              {i % labelEvery === 0 && (
                <text x={x} y={H - 8} textAnchor="middle" className="finance-axis">
                  {shortDay(d.day)}
                </text>
              )}
            </g>
          );
        })}
        <path d={profitPath} className="finance-profit-line" />
        {data.map((d, i) => (
          <circle key={d.day} cx={pad.l + step * i + step / 2} cy={y(d.revenue - d.cost)} r={hover === i ? 4.5 : 2.5} className="finance-profit-dot" />
        ))}
      </svg>
      {h && (
        <div className="finance-tooltip" role="status">
          <strong>{shortDay(h.day)}</strong>
          <span>Faturamento: {money(h.revenue)}</span>
          <span>Custo: {money(h.cost)}</span>
          <span>Lucro: {money(h.revenue - h.cost)}</span>
        </div>
      )}
    </div>
  );
}
