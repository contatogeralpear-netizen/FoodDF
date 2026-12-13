'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  Flame,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  List,
  Megaphone,
  Receipt,
  Settings,
  ShieldCheck,
  Snowflake,
  Tag,
  TicketPercent,
  TrendingUp,
  X,
} from 'lucide-react';
import { adminClient } from '@/lib/admin';
import { money } from '@/lib/domain';

type Quote = { offer_id: string; offer_kind: 'service' | 'plan'; title: string; list_price: number; discount: number; amount: number; coupon_code: string | null; coupon_label: string | null };
type StatementPurchase = {
  id: string; offer_id: string; offer_kind: 'service' | 'plan'; title: string; list_price: number; discount: number; amount: number;
  coupon_code: string | null; status: string; created_at: string; paid_at: string | null; cancelled_at: string | null; next_payment_at: string | null;
  payments: { amount: number; status: string; paid_at: string | null }[];
};
type Statement = { purchases: StatementPurchase[]; frozen_items: number };
type Notice = { kind: 'ok' | 'warn' | 'error'; text: string };

const PURCHASE_STATUS: Record<string, string> = {
  pending: 'Aguardando pagamento', approved: 'Pago', authorized: 'Assinatura ativa', rejected: 'Recusado',
  cancelled: 'Cancelado', paused: 'Pausada', refunded: 'Estornado',
};
const shortDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—');

async function billingApi(path: string, payload: Record<string, unknown>) {
  const { data: { session } } = await adminClient().auth.getSession();
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

export interface RestaurantServicePlanOrder {
  id: string;
  offer_id: string;
  offer_kind: 'plan' | 'service';
  offer_title: string;
  price_label: string;
  status: 'requested' | 'active' | 'expired' | 'removed' | 'completed' | 'cancelled';
  starts_on: string | null;
  expires_on: string | null;
  requested_at: string;
}

interface OfferItem {
  id: string;
  kind: 'plan' | 'service';
  title: string;
  badge?: string;
  description: string;
  advantages: string[];
  priceLabel: string;
  priceSub?: string;
  Icon: typeof ImageIcon;
  featured?: boolean;
}

const RESTAURANT_SERVICES: OfferItem[] = [
  {
    id: 'criacao-imagens',
    kind: 'service',
    title: 'Criação de imagens para restaurante',
    badge: 'Visual que vende',
    description:
      'Criamos suas imagens do seu cardápio em qualidade HD e persuasivas, deixando um visual bonito e moderno, pois o cliente é atraído pelos olhos antes de comprar.',
    advantages: [
      'Fotos em alta definição (HD e WebP) que despertam o apetite na hora',
      'Visual moderno e profissional que valoriza cada prato da sua casa',
      'Mais desejo imediato e aumento real na conversão de pedidos',
    ],
    priceLabel: 'R$ 74,90',
    priceSub: 'Serviço único',
    Icon: ImageIcon,
  },
  {
    id: 'configuracao-restaurante',
    kind: 'service',
    title: 'Configuração do restaurante',
    badge: 'Pronto para vender',
    description:
      'Configuramos o seu restaurante sem você precisar ter o trabalho: basta enviar as informações e fazemos o resto, deixando atraente e pronto para venda.',
    advantages: [
      'Montagem completa de categorias, pratos, preços, horários e Pix',
      'Banner promocional configurado e vitrine otimizada para conversão',
      'Economize horas de trabalho e receba sua loja pronta para divulgar',
    ],
    priceLabel: 'R$ 149,90',
    priceSub: 'Entrega completa',
    Icon: Settings,
    featured: true,
  },
  {
    id: 'destaque-restaurante',
    kind: 'service',
    title: 'Destaque do restaurante',
    badge: 'Mais clientes na região',
    description:
      'Serviço oferecido para destacar o seu restaurante na sua região escolhida, colocando sua marca na frente da concorrência quando a fome bater.',
    advantages: [
      'Posição de destaque para clientes da sua cidade e região no DF',
      'Atraia novos compradores todos os dias direto para o seu WhatsApp',
      'Mais visibilidade nos horários de pico de almoço e jantar',
    ],
    priceLabel: 'R$ 49,90',
    priceSub: 'Destaque regional',
    Icon: Megaphone,
  },
];

const MONTHLY_PLANS: OfferItem[] = [
  {
    id: 'plano-20-itens',
    kind: 'plan',
    title: 'Até 20 itens',
    badge: 'Dobre seu cardápio',
    description:
      'Cadastro de até 20 itens para um cardápio enxuto e lucrativo, reunindo os favoritos da casa, porções e bebidas que aumentam cada pedido.',
    advantages: [
      'Cadastro de até 20 itens ativos no seu cardápio digital',
      'Selo de Promoção, Banner em HD e avaliações liberados',
      'Apenas R$ 0,66 por dia — 1 único pedido no mês já paga o plano',
    ],
    priceLabel: 'R$ 19,90/mês',
    Icon: Tag,
  },
  {
    id: 'plano-50-itens',
    kind: 'plan',
    title: 'Até 50 itens',
    badge: 'Melhor vantagem',
    description:
      'Cadastro de até 50 itens: inclua pratos principais, combos promocionais, sobremesas, acompanhamentos e bebidas em um só cardápio completo.',
    advantages: [
      'Cadastro de até 50 itens com 5× mais variedade para seus clientes',
      'Aumente o ticket médio oferecendo combos e bebidas junto aos pratos',
      'Zero comissão por venda — 100% do valor vai para o seu restaurante',
    ],
    priceLabel: 'R$ 49,90/mês',
    Icon: List,
  },
  {
    id: 'plano-ilimitado',
    kind: 'plan',
    title: 'Cadastro ilimitado',
    badge: 'Recomendado',
    description:
      'Amplie seu cardápio com novos sabores, linhas completas, combos da semana e bebidas sem nenhum limite de itens cadastrados.',
    advantages: [
      'Destaque nas buscas com maior avaliação',
      'Cadastro ilimitado de itens e categorias sem restrições',
      'Reservas online: botão "Realizar reserva" no cardápio e menu Reservas no painel',
      'WhatsApp no cardápio: balão de conversa com o cliente e menu WhatsApp no painel',
      'Redes sociais em destaque no cardápio (Instagram, TikTok e Facebook)',
      'Custos e margem de lucro: custo real, preço sugerido e calculadoras de energia, gás e mão de obra',
      'Financeiro com lucro líquido real, gráficos e ranking por produto e categoria',
      'Ideal para restaurantes com grande variedade no almoço e jantar',
      'Máxima escala de faturamento com 0% de taxa sobre pedidos',
    ],
    priceLabel: 'R$ 119,90/mês',
    Icon: InfinityIcon,
    featured: true,
  },
];

function formatDateBr(isoDate?: string | null): string {
  if (!isoDate) return '';
  const d = new Date(isoDate.slice(0, 10) + 'T12:00:00');
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR');
}

function SectionSparks() {
  return (
    <svg
      className="sp-heading-sparks"
      width="26"
      height="24"
      viewBox="0 0 28 26"
      fill="none"
      aria-hidden="true"
    >
      <line x1="5" y1="14" x2="9" y2="3" stroke="#ef5a0c" strokeWidth="3.1" strokeLinecap="round" />
      <line x1="12" y1="18" x2="21" y2="9" stroke="#ef5a0c" strokeWidth="3.1" strokeLinecap="round" />
      <line x1="15" y1="23" x2="25" y2="20" stroke="#ef5a0c" strokeWidth="3.1" strokeLinecap="round" />
    </svg>
  );
}

export default function ServicesPlansPanel({
  restaurantId,
  productsCount,
  itemLimit,
  activePlan = 'none',
  activeServices = [],
  orders = [],
  onRequested,
}: {
  restaurantId?: string;
  productsCount: number;
  itemLimit: number | null;
  activePlan?: string;
  activeServices?: string[];
  orders?: RestaurantServicePlanOrder[];
  onRequested?: () => void;
}) {
  const [selectedOffer, setSelectedOffer] = useState<OfferItem | null>(null);
  const [requestSaved, setRequestSaved] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [payerEmail, setPayerEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState('');
  const [statement, setStatement] = useState<Statement | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const normalizedPlan = activePlan === 'pro' ? 'plano-ilimitado' : activePlan;
  const activePlanObj = MONTHLY_PLANS.find(p => p.id === normalizedPlan);
  const activeServiceObjs = RESTAURANT_SERVICES.filter(s => activeServices.includes(s.id));

  const loadStatement = useCallback(async () => {
    if (!restaurantId) return;
    const { data, error } = await adminClient().rpc('fooddf_billing_statement', { rid: restaurantId });
    if (!error && data) setStatement(data as Statement);
  }, [restaurantId]);
  useEffect(() => { void loadStatement(); }, [loadStatement]);

  // Volta do Mercado Pago: mostra o resultado e atualiza o painel quando o webhook confirmar.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('pagamento');
    const subscription = params.get('assinatura');
    if (!payment && !subscription) return;
    setNotice(
      payment === 'aprovado' ? { kind: 'ok', text: 'Pagamento aprovado! A liberação é automática assim que o Mercado Pago confirmar (normalmente em segundos).' }
      : payment === 'pendente' ? { kind: 'warn', text: 'Pagamento pendente. Assim que o Mercado Pago confirmar (Pix ou boleto), liberamos automaticamente.' }
      : payment === 'falhou' ? { kind: 'error', text: 'O pagamento não foi concluído. Você pode tentar novamente.' }
      : { kind: 'ok', text: 'Assinatura enviada ao Mercado Pago. Assim que for autorizada, seu plano é liberado automaticamente.' }
    );
    params.delete('pagamento');
    params.delete('assinatura');
    const qs = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : ''));
    const timer = window.setTimeout(() => { onRequested?.(); void loadStatement(); }, 5000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAcquireClick(item: OfferItem) {
    setSelectedOffer(item);
    setRequestSaved(false);
    setCoupon('');
    setQuote(null);
    setModalError('');
    if (!restaurantId) return;
    const { data: { user } } = await adminClient().auth.getUser();
    setPayerEmail(user?.email || '');
    const result = await billingApi('/api/billing/quote', { restaurantId, offerId: item.id });
    if (result.ok) setQuote(result.data as Quote);
  }

  async function applyCoupon() {
    if (!selectedOffer || !restaurantId || !coupon.trim()) return;
    setBusy(true);
    const result = await billingApi('/api/billing/quote', { restaurantId, offerId: selectedOffer.id, couponCode: coupon.trim() });
    setBusy(false);
    if (!result.ok) { setModalError(result.data.error || 'Cupom inválido.'); return; }
    setModalError('');
    setQuote(result.data as Quote);
  }

  // Sem pagamento online configurado: registra o interesse para a equipe liberar (fluxo anterior).
  async function registerInterest(item: OfferItem) {
    if (!restaurantId) return;
    const { error } = await adminClient().rpc('fooddf_request_service_plan', {
      p_restaurant_id: restaurantId,
      p_offer_id: item.id,
      p_offer_kind: item.kind,
      p_offer_title: item.title,
      p_price_label: item.priceLabel,
    });
    if (!error) {
      setRequestSaved(true);
      onRequested?.();
    }
  }

  async function pay() {
    if (!selectedOffer || !restaurantId) return;
    setBusy(true);
    setModalError('');
    try {
      const result = await billingApi('/api/billing/checkout', {
        restaurantId, offerId: selectedOffer.id, couponCode: quote?.coupon_code ? coupon.trim() : '', payerEmail,
      });
      if (result.ok && result.data.url) { window.location.href = result.data.url; return; }
      if (result.ok && result.data.free) {
        setNotice({ kind: 'ok', text: `${selectedOffer.title} liberado com o cupom!` });
        setSelectedOffer(null);
        onRequested?.();
        void loadStatement();
        return;
      }
      if (result.status === 503 && result.data.code === 'not_configured') { await registerInterest(selectedOffer); return; }
      setModalError(result.data.error || 'Não foi possível abrir o pagamento.');
    } finally {
      setBusy(false);
    }
  }

  async function cancelPlan() {
    if (!restaurantId) return;
    setBusy(true);
    const result = await billingApi('/api/billing/cancel', { restaurantId });
    setBusy(false);
    setConfirmCancel(false);
    if (!result.ok) { setNotice({ kind: 'error', text: result.data.error || 'Não foi possível cancelar agora.' }); return; }
    setNotice({ kind: 'ok', text: 'Assinatura cancelada. Seu cardápio voltou ao plano padrão (10 itens): os itens excedentes foram congelados, não excluídos.' });
    onRequested?.();
    void loadStatement();
  }

  function findOrderFor(offerId: string): RestaurantServicePlanOrder | undefined {
    return (
      orders.find(o => o.offer_id === offerId && o.status === 'active') ||
      orders.find(o => o.offer_id === offerId && o.status === 'requested')
    );
  }

  return (
    <div className="sp-page">
      {/* BANNER HERO SERVIÇOS E PLANOS */}
      <section className="sp-hero-banner" aria-label="Serviços e Planos">
        <div className="sp-hero-photo">
          <Image
            src="/images/admin/servicos-planos-hero.webp"
            alt="Prato brasileiro com bife grelhado, arroz, feijão, batata frita e salada ao lado do celular com FOODDF"
            fill
            sizes="(max-width: 900px) 100vw, 68vw"
            quality={92}
            className="sp-hero-img"
          />
          <div className="sp-hero-phone-brand" aria-hidden="true">
            <Image
              src="/images/home/fooddf-logo-white-hd.webp"
              alt=""
              width={96}
              height={26}
              quality={75}
            />
          </div>
        </div>

        <svg
          className="sp-hero-curve"
          viewBox="0 0 520 280"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 0 L418 0 Q512 140 398 280 L0 280 Z" fill="#4b0b28" />
        </svg>

        <div className="sp-hero-copy">
          <h1>Serviços e Planos</h1>
          <p>Valorize seus pratos e facilite a escolha de quem vai pedir.</p>
        </div>
      </section>

      {notice && (
        <div className={`sp-pay-notice is-${notice.kind}`} role="status">
          <span>{notice.text}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setNotice(null)}><X size={16} /></button>
        </div>
      )}

      {/* RESUMO DOS SERVIÇOS E PLANOS ATIVOS LIBERADOS PELO PAINEL MASTER */}
      {(activePlanObj || activeServiceObjs.length > 0) && (
        <div className="sp-active-banner" role="status">
          <div className="sp-active-banner-head">
            <ShieldCheck size={20} />
            <strong>Ativos no seu restaurante:</strong>
          </div>
          <div className="sp-active-pills">
            {activePlanObj && (() => {
              const ord = findOrderFor(activePlanObj.id);
              const exp = formatDateBr(ord?.expires_on);
              return (
                <span className="sp-active-pill is-plan">
                  <CheckCircle2 size={14} /> Plano {activePlanObj.title} ({itemLimit === null ? 'Ilimitado' : `até ${itemLimit} itens`})
                  {exp ? ` · Vence em ${exp}` : ''}
                </span>
              );
            })()}
            {activeServiceObjs.map(svc => {
              const ord = findOrderFor(svc.id);
              const exp = formatDateBr(ord?.expires_on);
              return (
                <span key={svc.id} className="sp-active-pill is-service">
                  <CheckCircle2 size={14} /> {svc.title}
                  {exp ? ` · Até ${exp}` : ''}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* FAIXA DE GATILHO PERSUASIVO E USO ATUAL */}
      <div className="sp-persuasive-strip">
        <div className="sp-persuasive-left">
          <TrendingUp size={20} />
          <span>
            <strong>Cardápios completos e bem apresentados vendem até 3× mais!</strong> Invista na apresentação da sua loja e receba 100% do valor dos pedidos sem pagar comissão.
          </span>
        </div>
        <span className="sp-current-quota-pill">
          <Flame size={15} />
          {itemLimit === null
            ? `Plano Ilimitado ativo (${productsCount} itens)`
            : `Seu limite atual: ${productsCount} de ${itemLimit} itens`}
        </span>
      </div>

      {/* SEÇÃO 1: SERVIÇOS PARA O RESTAURANTE */}
      <section className="sp-section" aria-labelledby="sp-services-heading">
        <div className="sp-section-heading">
          <h2 id="sp-services-heading">Serviços para o restaurante</h2>
          <SectionSparks />
        </div>

        <div className="sp-cards-grid">
          {RESTAURANT_SERVICES.map(item => {
            const Icon = item.Icon;
            const isServiceActive = activeServices.includes(item.id);
            const orderInfo = findOrderFor(item.id);
            const isRequested = !isServiceActive && orderInfo?.status === 'requested';
            const expLabel = formatDateBr(orderInfo?.expires_on);
            return (
              <article
                key={item.id}
                className={`sp-offer-card ${item.featured ? 'is-featured' : ''} ${isServiceActive ? 'is-active-offer' : ''}`}
              >
                <span className={`sp-card-ribbon ${isServiceActive ? 'is-active-ribbon' : ''}`}>
                  {isServiceActive ? 'Serviço ativo' : isRequested ? 'Solicitado' : item.badge}
                </span>

                <div className="sp-card-head">
                  <span className="sp-icon-box" aria-hidden="true">
                    <Icon size={25} strokeWidth={2} />
                  </span>
                  <h3>{item.title}</h3>
                </div>

                <p className="sp-card-desc">{item.description}</p>

                <ul className="sp-card-benefits">
                  {item.advantages.map(adv => (
                    <li key={adv}>
                      <CheckCircle2 size={15} />
                      <span>{adv}</span>
                    </li>
                  ))}
                </ul>

                {isServiceActive && expLabel && (
                  <div className="sp-deadline-pill">
                    <CalendarClock size={14} /> Vigente até <strong>{expLabel}</strong>
                  </div>
                )}
                {isRequested && (
                  <div className="sp-deadline-pill">
                    <Clock3 size={14} /> Pedido recebido: nossa equipe já está cuidando dele
                  </div>
                )}

                <div className="sp-card-footer">
                  <div className="sp-price-wrap">
                    <strong>{item.priceLabel}</strong>
                    {item.priceSub && <small>{item.priceSub}</small>}
                  </div>
                  {isServiceActive ? (
                    <span className="sp-active-badge-btn">
                      <CheckCircle2 size={15} /> ATIVO
                    </span>
                  ) : isRequested ? (
                    <button
                      type="button"
                      className="sp-acquire-btn is-requested"
                      disabled
                      aria-disabled="true"
                      title="Pedido em andamento. Quando nossa equipe concluir, você pode contratar de novo."
                    >
                      <Clock3 size={14} /> SOLICITADO
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="sp-acquire-btn"
                      onClick={() => void handleAcquireClick(item)}
                    >
                      ADQUIRIR
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* SEÇÃO 2: PLANOS MENSAIS DE CADASTRO DE ITENS */}
      <section className="sp-section" aria-labelledby="sp-plans-heading">
        <div className="sp-section-heading">
          <h2 id="sp-plans-heading">Planos mensais de cadastro de itens</h2>
          <SectionSparks />
        </div>

        <div className="sp-cards-grid">
          {MONTHLY_PLANS.map(plan => {
            const Icon = plan.Icon;
            const isPlanActive = normalizedPlan === plan.id;
            const orderInfo = findOrderFor(plan.id);
            const isRequested = !isPlanActive && orderInfo?.status === 'requested';
            const expLabel = formatDateBr(orderInfo?.expires_on);
            return (
              <article
                key={plan.id}
                className={`sp-offer-card ${plan.featured ? 'is-featured' : ''} ${isPlanActive ? 'is-active-offer' : ''}`}
              >
                <span className={`sp-card-ribbon ${isPlanActive ? 'is-active-ribbon' : ''}`}>
                  {isPlanActive ? 'Seu plano atual' : isRequested ? 'Solicitado' : plan.badge}
                </span>

                <div className="sp-card-head">
                  <span className="sp-icon-box" aria-hidden="true">
                    <Icon size={25} strokeWidth={2.1} />
                  </span>
                  <h3>{plan.title}</h3>
                </div>

                <p className="sp-card-desc">{plan.description}</p>

                <ul className="sp-card-benefits">
                  {plan.advantages.map(adv => (
                    <li key={adv}>
                      <CheckCircle2 size={15} />
                      <span>{adv}</span>
                    </li>
                  ))}
                </ul>

                {isPlanActive && expLabel && (
                  <div className="sp-deadline-pill">
                    <CalendarClock size={14} /> Vigente até <strong>{expLabel}</strong>
                  </div>
                )}

                <div className="sp-card-footer">
                  <div className="sp-price-wrap">
                    <strong>{plan.priceLabel}</strong>
                    <small>Sem fidelidade · 0% comissão</small>
                  </div>
                  {isPlanActive ? (
                    <span className="sp-active-badge-btn">
                      <CheckCircle2 size={15} /> PLANO ATIVO
                    </span>
                  ) : isRequested ? (
                    <button
                      type="button"
                      className="sp-acquire-btn is-requested"
                      onClick={() => void handleAcquireClick(plan)}
                    >
                      <Clock3 size={14} /> SOLICITADO
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="sp-acquire-btn"
                      onClick={() => void handleAcquireClick(plan)}
                    >
                      ADQUIRIR
                    </button>
                  )}
                </div>
                {isPlanActive && (
                  confirmCancel ? (
                    <div className="sp-cancel-row" role="alert">
                      <span>Cancelar a assinatura? A cobrança para e o cardápio volta para 10 itens; os excedentes ficam congelados (não são excluídos).</span>
                      <div>
                        <button type="button" className="button outline small" onClick={() => setConfirmCancel(false)}>Manter plano</button>
                        <button type="button" className="button small sp-cancel-confirm" disabled={busy} onClick={() => void cancelPlan()}>
                          {busy ? 'Cancelando…' : 'Confirmar cancelamento'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="sp-cancel-link" onClick={() => setConfirmCancel(true)}>Cancelar assinatura</button>
                  )
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* EXTRATO DE SERVIÇOS E PLANOS ADQUIRIDOS */}
      <section className="sp-section sp-statement" aria-labelledby="sp-statement-heading">
        <div className="sp-section-heading">
          <h2 id="sp-statement-heading">Extrato de serviços e planos</h2>
          <SectionSparks />
        </div>
        {statement && statement.frozen_items > 0 && (
          <div className="sp-frozen-alert" role="status">
            <Snowflake size={18} />
            <span>
              <strong>{statement.frozen_items} {statement.frozen_items === 1 ? 'item congelado' : 'itens congelados'}</strong> no seu cardápio:
              continuam salvos, mas ficam fora do ar até você contratar um plano com mais itens.
            </span>
          </div>
        )}
        {statement?.purchases.length ? (
          <div className="sp-statement-wrap">
            <table className="sp-statement-table">
              <thead>
                <tr><th>Data</th><th>Item</th><th>Tipo</th><th>Valor</th><th>Situação</th><th>Detalhes</th></tr>
              </thead>
              <tbody>
                {statement.purchases.map(p => {
                  const charges = p.payments.filter(x => x.status === 'approved' || x.status === 'processed').length;
                  return (
                    <tr key={p.id}>
                      <td>{shortDate(p.paid_at || p.created_at)}</td>
                      <td className="sp-statement-title">{p.title}</td>
                      <td>{p.offer_kind === 'plan' ? 'Assinatura mensal' : 'Avulso'}</td>
                      <td>
                        <strong>{money(p.amount)}{p.offer_kind === 'plan' ? '/mês' : ''}</strong>
                        {p.discount > 0 && <small>Cupom {p.coupon_code} (−{money(p.discount)})</small>}
                      </td>
                      <td><span className={`sp-status sp-status-${p.status}`}>{PURCHASE_STATUS[p.status] || p.status}</span></td>
                      <td className="sp-statement-details">
                        {p.offer_kind === 'plan' && p.status === 'authorized' && p.next_payment_at ? `Próxima cobrança em ${shortDate(p.next_payment_at)}` : ''}
                        {p.cancelled_at ? `Encerrado em ${shortDate(p.cancelled_at)}` : ''}
                        {charges > 0 ? `${p.cancelled_at || p.next_payment_at ? ' · ' : ''}${charges} ${charges === 1 ? 'cobrança paga' : 'cobranças pagas'}` : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="sp-statement-empty"><Receipt size={18} /> Nenhuma compra registrada ainda. Os serviços e planos contratados aparecem aqui.</p>
        )}
      </section>

      {/* MODAL DE PAGAMENTO (MERCADO PAGO) */}
      {selectedOffer && (
        <div className="admin-modal-backdrop" onClick={() => !busy && setSelectedOffer(null)}>
          <section
            className="admin-modal sp-checkout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sp-modal-title"
            onClick={e => e.stopPropagation()}
          >
            <button type="button" autoFocus className="admin-modal-close" aria-label="Fechar" onClick={() => setSelectedOffer(null)}>
              <X size={21} />
            </button>
            <span className="sp-modal-tag">{selectedOffer.kind === 'plan' ? 'Assinatura mensal · sem fidelidade' : 'Pagamento único'}</span>
            <h2 id="sp-modal-title">{selectedOffer.title}</h2>

            {requestSaved ? (
              <>
                <p className="sp-modal-subtext">
                  O pagamento online está sendo ativado. Registramos seu interesse em &ldquo;{selectedOffer.title}&rdquo; e nossa equipe vai liberar para você.
                </p>
                <button type="button" className="button primary wide" onClick={() => setSelectedOffer(null)}>Entendi</button>
              </>
            ) : (
              <>
                <div className="sp-checkout-summary">
                  <div><span>Valor</span><strong>{quote ? money(quote.list_price) : selectedOffer.priceLabel}{selectedOffer.kind === 'plan' && quote ? '/mês' : ''}</strong></div>
                  {quote && quote.discount > 0 && (
                    <div className="is-discount"><span>Cupom {quote.coupon_code}</span><strong>− {money(quote.discount)}</strong></div>
                  )}
                  {quote && (
                    <div className="is-total"><span>Total{selectedOffer.kind === 'plan' ? ' por mês' : ''}</span><strong>{money(quote.amount)}</strong></div>
                  )}
                </div>

                <label className="sp-checkout-field">
                  <span><TicketPercent size={15} /> Cupom de desconto</span>
                  <div className="sp-coupon-row">
                    <input value={coupon} maxLength={30} placeholder="Digite o código" onChange={e => setCoupon(e.target.value.toUpperCase())} />
                    <button type="button" className="button outline" disabled={busy || !coupon.trim()} onClick={() => void applyCoupon()}>Aplicar</button>
                  </div>
                </label>

                {selectedOffer.kind === 'plan' && (
                  <label className="sp-checkout-field">
                    <span>E-mail da sua conta Mercado Pago</span>
                    <input type="email" value={payerEmail} maxLength={200} onChange={e => setPayerEmail(e.target.value)} />
                    <small>A cobrança é mensal no cartão e pode ser cancelada aqui no painel a qualquer momento.</small>
                  </label>
                )}

                {modalError && <p className="sp-checkout-error" role="alert">{modalError}</p>}

                <button type="button" className="button primary wide" disabled={busy} onClick={() => void pay()}>
                  {busy ? 'Abrindo…' : quote && quote.amount === 0 ? 'Ativar grátis com o cupom' : 'Pagar com Mercado Pago'}
                </button>
                <p className="sp-checkout-secure">
                  <ShieldCheck size={14} /> Pagamento processado pelo Mercado Pago{selectedOffer.kind === 'plan' ? ' (cartão de crédito)' : ' (Pix, cartão ou boleto)'}. Liberação automática após a confirmação.
                </p>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
