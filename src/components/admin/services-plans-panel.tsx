'use client';

import { useState } from 'react';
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
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react';
import { adminClient } from '@/lib/admin';

export interface RestaurantServicePlanOrder {
  id: string;
  offer_id: string;
  offer_kind: 'plan' | 'service';
  offer_title: string;
  price_label: string;
  status: 'requested' | 'active' | 'expired' | 'removed';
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
    featured: true,
  },
  {
    id: 'plano-ilimitado',
    kind: 'plan',
    title: 'Cadastro ilimitado',
    badge: 'Liberdade total',
    description:
      'Amplie seu cardápio com novos sabores, linhas completas, combos da semana e bebidas sem nenhum limite de itens cadastrados.',
    advantages: [
      'Cadastro ilimitado de itens e categorias sem restrições',
      'Ideal para restaurantes com grande variedade no almoço e jantar',
      'Máxima escala de faturamento com 0% de taxa sobre pedidos',
    ],
    priceLabel: 'R$ 119,90/mês',
    Icon: InfinityIcon,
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

  const normalizedPlan = activePlan === 'pro' ? 'plano-ilimitado' : activePlan;
  const activePlanObj = MONTHLY_PLANS.find(p => p.id === normalizedPlan);
  const activeServiceObjs = RESTAURANT_SERVICES.filter(s => activeServices.includes(s.id));

  async function handleAcquireClick(item: OfferItem) {
    setSelectedOffer(item);
    setRequestSaved(false);
    if (!restaurantId) return;
    try {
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
    } catch {
      // silencioso em ambientes de teste isolados
    }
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
              quality={90}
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
                      onClick={() => void handleAcquireClick(item)}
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
              </article>
            );
          })}
        </div>
      </section>

      {/* MODAL PERSUASIVO AO CLICAR EM "ADQUIRIR" */}
      {selectedOffer && (
        <div className="admin-modal-backdrop" onClick={() => setSelectedOffer(null)}>
          <section
            className="admin-modal sp-coming-soon-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sp-modal-title"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              autoFocus
              className="admin-modal-close"
              aria-label="Fechar aviso"
              onClick={() => setSelectedOffer(null)}
            >
              <X size={21} />
            </button>

            <span className="sp-modal-icon">
              <Sparkles size={30} />
            </span>

            <span className="sp-modal-tag">
              {selectedOffer.title} · {selectedOffer.priceLabel}
            </span>

            <h2 id="sp-modal-title">
              Calma que em breve esta função irá funcionar, trazendo uma nova experiência para você.
            </h2>

            <p className="sp-modal-subtext">
              {requestSaved
                ? `Registramos seu interesse em "${selectedOffer.title}" para nossa equipe! Assim que ativado, seu painel será liberado automaticamente.`
                : `Estamos finalizando a ativação automática em 1 clique para você contratar ${selectedOffer.title} com liberação imediata no FOODDF!`}
            </p>

            <button
              type="button"
              className="button primary wide"
              onClick={() => setSelectedOffer(null)}
            >
              Entendi, quero ser avisado
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
