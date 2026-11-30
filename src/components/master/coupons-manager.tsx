'use client';
import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, TicketPercent, Trash2, TrendingDown, Users } from 'lucide-react';
import { adminClient } from '@/lib/admin';
import { money } from '@/lib/domain';

type Coupon = {
  id: string; code: string; description: string; discount_type: 'percent' | 'fixed'; discount_value: number;
  applies_to: 'all' | 'services' | 'plans'; offer_ids: string[]; max_redemptions: number | null; per_restaurant_limit: number;
  valid_from: string | null; valid_until: string | null; active: boolean; created_at: string; redemptions: number; discount_total: number;
};
type Form = {
  id: string | null; code: string; description: string; discount_type: 'percent' | 'fixed'; value: string;
  applies_to: 'all' | 'services' | 'plans'; offer_ids: string[]; max_redemptions: string; per_restaurant_limit: string;
  valid_from: string; valid_until: string; active: boolean;
};

const OFFERS = [
  { id: 'criacao-imagens', kind: 'services', label: 'Criação de imagens (R$ 74,90)' },
  { id: 'configuracao-restaurante', kind: 'services', label: 'Configuração do restaurante (R$ 149,90)' },
  { id: 'destaque-restaurante', kind: 'services', label: 'Destaque do restaurante (R$ 49,90)' },
  { id: 'plano-20-itens', kind: 'plans', label: 'Plano até 20 itens (R$ 19,90/mês)' },
  { id: 'plano-50-itens', kind: 'plans', label: 'Plano até 50 itens (R$ 49,90/mês)' },
  { id: 'plano-ilimitado', kind: 'plans', label: 'Plano ilimitado (R$ 119,90/mês)' },
] as const;
const APPLIES_LABEL = { all: 'Serviços e planos', services: 'Só serviços avulsos', plans: 'Só planos mensais' };
const emptyForm: Form = { id: null, code: '', description: '', discount_type: 'percent', value: '10', applies_to: 'all', offer_ids: [], max_redemptions: '', per_restaurant_limit: '1', valid_from: '', valid_until: '', active: true };

const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
const shortDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '');

function couponState(c: Coupon) {
  const now = Date.now();
  if (!c.active) return { label: 'Pausado', cls: 'is-paused' };
  if (c.valid_until && Date.parse(c.valid_until) < now) return { label: 'Expirado', cls: 'is-expired' };
  if (c.valid_from && Date.parse(c.valid_from) > now) return { label: 'Agendado', cls: 'is-scheduled' };
  if (c.max_redemptions !== null && c.redemptions >= c.max_redemptions) return { label: 'Esgotado', cls: 'is-expired' };
  return { label: 'Ativo', cls: 'is-active' };
}

export function CouponsManager() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data, error: e } = await adminClient().rpc('fooddf_master_coupons');
    if (e) { setError('Não foi possível carregar os cupons.'); return; }
    setCoupons((data || []) as Coupon[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 4500); return () => clearTimeout(t); }, [notice]);

  const set = (patch: Partial<Form>) => setForm(f => (f ? { ...f, ...patch } : f));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError('');
    const raw = form.value.replace(',', '.').trim();
    const value = form.discount_type === 'percent' ? Math.round(Number(raw)) : Math.round(Number(raw) * 100);
    if (!Number.isFinite(value) || value < 1 || (form.discount_type === 'percent' && value > 100)) {
      setError(form.discount_type === 'percent' ? 'Informe um desconto entre 1% e 100%.' : 'Informe um desconto em reais maior que zero.');
      return;
    }
    const max = form.max_redemptions.trim() ? Math.round(Number(form.max_redemptions)) : null;
    const perRestaurant = Math.max(1, Math.round(Number(form.per_restaurant_limit) || 1));
    const offerIds = form.offer_ids.filter(id => form.applies_to === 'all' || OFFERS.find(o => o.id === id)?.kind === form.applies_to);
    setBusy(true);
    const { error: e2 } = await adminClient().rpc('fooddf_master_coupon_save', {
      p_id: form.id, p_code: form.code, p_description: form.description, p_discount_type: form.discount_type, p_discount_value: value,
      p_applies_to: form.applies_to, p_offer_ids: offerIds, p_max_redemptions: max, p_per_restaurant_limit: perRestaurant,
      p_valid_from: fromLocalInput(form.valid_from), p_valid_until: fromLocalInput(form.valid_until), p_active: form.active,
    });
    setBusy(false);
    if (e2) { setError(e2.code === '23514' ? 'Confira os valores: datas, limites e desconto.' : e2.message); return; }
    setNotice(form.id ? `Cupom ${form.code.toUpperCase()} atualizado.` : `Cupom ${form.code.toUpperCase()} criado.`);
    setForm(null);
    await load();
  }

  async function toggle(c: Coupon) {
    setBusy(true);
    const { error: e } = await adminClient().rpc('fooddf_master_coupon_save', {
      p_id: c.id, p_code: c.code, p_description: c.description, p_discount_type: c.discount_type, p_discount_value: c.discount_value,
      p_applies_to: c.applies_to, p_offer_ids: c.offer_ids, p_max_redemptions: c.max_redemptions, p_per_restaurant_limit: c.per_restaurant_limit,
      p_valid_from: c.valid_from, p_valid_until: c.valid_until, p_active: !c.active,
    });
    setBusy(false);
    if (e) { setError(e.message); return; }
    setNotice(c.active ? `Cupom ${c.code} pausado.` : `Cupom ${c.code} ativado.`);
    await load();
  }

  async function remove(c: Coupon) {
    setBusy(true);
    const { error: e } = await adminClient().rpc('fooddf_master_coupon_delete', { p_id: c.id });
    setBusy(false);
    setConfirmDelete(null);
    if (e) { setError(e.message); return; }
    setNotice(`Cupom ${c.code} excluído. Compras já feitas com ele continuam no extrato.`);
    await load();
  }

  const edit = (c: Coupon) => setForm({
    id: c.id, code: c.code, description: c.description, discount_type: c.discount_type,
    value: c.discount_type === 'percent' ? String(c.discount_value) : (c.discount_value / 100).toFixed(2).replace('.', ','),
    applies_to: c.applies_to, offer_ids: c.offer_ids, max_redemptions: c.max_redemptions ? String(c.max_redemptions) : '',
    per_restaurant_limit: String(c.per_restaurant_limit), valid_from: toLocalInput(c.valid_from), valid_until: toLocalInput(c.valid_until), active: c.active,
  });

  const activeCount = coupons.filter(c => couponState(c).cls === 'is-active').length;
  const totalUses = coupons.reduce((s, c) => s + c.redemptions, 0);
  const totalDiscount = coupons.reduce((s, c) => s + Number(c.discount_total || 0), 0);

  return (
    <div className="master-fade master-coupons">
      <div className="master-stats">
        <article><span><TicketPercent /></span><p>Cupons ativos</p><strong>{activeCount}</strong><small>{coupons.length} cadastrados</small></article>
        <article><span className="green"><Users /></span><p>Usos confirmados</p><strong>{totalUses}</strong><small>Compras pagas com cupom</small></article>
        <article><span className="orange"><TrendingDown /></span><p>Desconto concedido</p><strong>{money(totalDiscount)}</strong><small>Soma dos descontos</small></article>
        <article><span className="purple"><Plus /></span><p>Novo cupom</p><strong style={{ fontSize: 16 }}><button type="button" className="master-primary" style={{ marginTop: 4 }} onClick={() => { setForm({ ...emptyForm }); setError(''); }}>Criar cupom</button></strong><small>Para serviços e planos</small></article>
      </div>

      {error && <div className="master-notice master-coupon-error" role="alert">{error}</div>}
      {notice && <div className="master-notice" role="status">{notice}</div>}

      {form && (
        <section className="master-card">
          <div className="master-card-title"><div><span className="master-kicker">{form.id ? 'EDITAR CUPOM' : 'NOVO CUPOM'}</span><h2>{form.id ? form.code : 'Criar cupom de desconto'}</h2></div></div>
          <form onSubmit={save} className="master-coupon-form">
            <div className="master-two">
              <label className="master-label">Código (o restaurante digita)<input required value={form.code} maxLength={30} placeholder="BEMVINDO10" onChange={e => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} /></label>
              <label className="master-label">Descrição interna<input value={form.description} maxLength={200} placeholder="Campanha de lançamento" onChange={e => set({ description: e.target.value })} /></label>
            </div>
            <div className="master-two">
              <label className="master-label">Tipo de desconto
                <select value={form.discount_type} onChange={e => set({ discount_type: e.target.value as Form['discount_type'], value: '' })}>
                  <option value="percent">Percentual (%)</option>
                  <option value="fixed">Valor fixo (R$)</option>
                </select>
              </label>
              <label className="master-label">{form.discount_type === 'percent' ? 'Desconto (%)' : 'Desconto (R$)'}
                <input required inputMode="decimal" value={form.value} placeholder={form.discount_type === 'percent' ? '10' : '5,00'} onChange={e => set({ value: e.target.value })} />
              </label>
            </div>
            <label className="master-label">Vale para
              <select value={form.applies_to} onChange={e => set({ applies_to: e.target.value as Form['applies_to'], offer_ids: [] })}>
                <option value="all">Serviços avulsos e planos mensais</option>
                <option value="services">Só serviços avulsos</option>
                <option value="plans">Só planos mensais (desconto em todas as mensalidades)</option>
              </select>
            </label>
            <fieldset className="master-coupon-offers">
              <legend>Itens específicos (nenhum marcado = todos do tipo escolhido)</legend>
              {OFFERS.filter(o => form.applies_to === 'all' || o.kind === form.applies_to).map(o => (
                <label key={o.id}>
                  <input type="checkbox" checked={form.offer_ids.includes(o.id)} onChange={e => set({ offer_ids: e.target.checked ? [...form.offer_ids, o.id] : form.offer_ids.filter(x => x !== o.id) })} />
                  {o.label}
                </label>
              ))}
            </fieldset>
            <div className="master-two">
              <label className="master-label">Limite total de usos (vazio = ilimitado)<input inputMode="numeric" value={form.max_redemptions} onChange={e => set({ max_redemptions: e.target.value.replace(/\D/g, '') })} /></label>
              <label className="master-label">Usos por restaurante<input inputMode="numeric" value={form.per_restaurant_limit} onChange={e => set({ per_restaurant_limit: e.target.value.replace(/\D/g, '') })} /></label>
            </div>
            <div className="master-two">
              <label className="master-label">Válido a partir de (opcional)<input type="datetime-local" value={form.valid_from} onChange={e => set({ valid_from: e.target.value })} /></label>
              <label className="master-label">Válido até (opcional)<input type="datetime-local" value={form.valid_until} onChange={e => set({ valid_until: e.target.value })} /></label>
            </div>
            <label className="master-coupon-active"><input type="checkbox" checked={form.active} onChange={e => set({ active: e.target.checked })} /> Cupom ativo</label>
            <div className="master-control-buttons">
              <button className="master-primary" style={{ marginTop: 0 }} disabled={busy}>{busy ? 'Salvando…' : form.id ? 'Salvar alterações' : 'Criar cupom'}</button>
              <button type="button" className="master-outline" onClick={() => setForm(null)}>Cancelar</button>
            </div>
          </form>
        </section>
      )}

      <section className="master-card">
        <div className="master-card-title"><div><span className="master-kicker">CUPONS</span><h2>Cupons de desconto</h2><p>O restaurante aplica o código ao contratar um serviço ou plano em &ldquo;Serviços e Planos&rdquo;.</p></div></div>
        {coupons.length ? (
          <div className="master-table-wrap">
            <table>
              <thead><tr><th>Código</th><th>Desconto</th><th>Vale para</th><th>Usos</th><th>Validade</th><th>Situação</th><th>Ações</th></tr></thead>
              <tbody>
                {coupons.map(c => {
                  const state = couponState(c);
                  return (
                    <tr key={c.id}>
                      <td><strong>{c.code}</strong>{c.description && <><br /><small>{c.description}</small></>}</td>
                      <td>{c.discount_type === 'percent' ? `${c.discount_value}%` : money(c.discount_value)}</td>
                      <td>{APPLIES_LABEL[c.applies_to]}{c.offer_ids.length > 0 && <><br /><small>{c.offer_ids.length} item(ns) específico(s)</small></>}</td>
                      <td>{c.redemptions}{c.max_redemptions ? ` / ${c.max_redemptions}` : ''}<br /><small>{c.per_restaurant_limit}x por restaurante</small></td>
                      <td>{c.valid_from || c.valid_until ? `${shortDate(c.valid_from) || '—'} até ${shortDate(c.valid_until) || 'sem fim'}` : 'Sem prazo'}</td>
                      <td><span className={`master-coupon-pill ${state.cls}`}>{state.label}</span></td>
                      <td>
                        <div className="master-control-buttons" style={{ marginTop: 0 }}>
                          <button type="button" className="master-outline" onClick={() => edit(c)}><Pencil size={13} /> Editar</button>
                          <button type="button" className="master-outline" disabled={busy} onClick={() => void toggle(c)}>{c.active ? 'Pausar' : 'Ativar'}</button>
                          {confirmDelete === c.id ? (
                            <>
                              <button type="button" className="master-danger" disabled={busy} onClick={() => void remove(c)}>Confirmar exclusão</button>
                              <button type="button" className="master-outline" onClick={() => setConfirmDelete(null)}>Cancelar</button>
                            </>
                          ) : (
                            <button type="button" className="master-danger" onClick={() => setConfirmDelete(c.id)}><Trash2 size={13} /> Excluir</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="master-empty">Nenhum cupom criado ainda.</p>}
      </section>
    </div>
  );
}
