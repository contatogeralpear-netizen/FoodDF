// Seções editoriais da página inicial, renderizadas no servidor (texto completo no HTML para o Google).
import { ArrowRight, BadgePercent, Check, ChevronDown, Globe2, LayoutDashboard, Link2, MessageCircle, QrCode, Smartphone, Store, UtensilsCrossed, Wallet, X } from 'lucide-react';
import CommissionCalculator from './commission-calculator';
import { DEMO_HREF, HOME_FAQ, HOME_FEATURED_GUIDES, HOME_PLANS, SIGNUP_HREF } from '@/lib/home-content';
import { getGuide, guidePath } from '@/lib/guides';

const TRUST_ITEMS = [
  { Icon: Wallet, big: 'R$ 0', text: 'para começar, com até 10 itens' },
  { Icon: BadgePercent, big: '0%', text: 'de comissão em qualquer plano' },
  { Icon: QrCode, big: 'Pix', text: 'direto na conta do restaurante' },
  { Icon: Smartphone, big: 'Sem app', text: 'o cliente pede pelo navegador' },
] as const;

const PITCH_POINTS = [
  { Icon: Link2, text: 'Link próprio do cardápio para o Instagram, o WhatsApp e o QR Code do balcão.' },
  { Icon: MessageCircle, text: 'Pedido chega pronto no seu WhatsApp: itens, adicionais, endereço e forma de pagamento.' },
  { Icon: QrCode, text: 'Pix com QR Code no valor exato do pedido, pago direto na sua chave.' },
  { Icon: LayoutDashboard, text: 'Painel com pedidos, visitas ao cardápio e cliques no WhatsApp para saber o que vende.' },
] as const;

const COMPARISON = [
  { topic: 'Comissão por pedido', app: 'Porcentagem sobre cada venda', fooddf: '0%, em todos os planos' },
  { topic: 'Pagamento', app: 'Pode passar pela plataforma antes de chegar a você', fooddf: 'Pix direto na sua conta' },
  { topic: 'Contato com o cliente', app: 'Conversa intermediada pelo aplicativo', fooddf: 'O cliente fala com você no WhatsApp' },
  { topic: 'Vitrine', app: 'Sua loja ao lado dos concorrentes', fooddf: 'Link próprio, só com os seus pratos' },
  { topic: 'Para começar', app: 'Taxas e mensalidade variam por contrato', fooddf: 'R$ 0 com até 10 itens' },
] as const;

const RESTAURANT_STEPS = [
  { title: 'Crie sua conta grátis', text: 'Informe o nome da loja, o WhatsApp e o endereço. Leva poucos minutos.' },
  { title: 'Cadastre pratos, fotos e preços', text: 'Organize por categorias e configure adicionais, tamanhos e sabores de pizza.' },
  { title: 'Divulgue o link e receba pedidos', text: 'Compartilhe no Instagram, no WhatsApp e no QR Code do balcão. Os pedidos chegam no seu WhatsApp.' },
] as const;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="hl-eyebrow">{children}</p>;
}

type FaqEntry = { readonly question: string; readonly answer: string };

/** Faixa com os quatro argumentos curtos (R$ 0, 0%, Pix, sem app). */
export function TrustStrip() {
  return (
    <section className="hl-trust" aria-label="Por que usar o FOODDF">
      <ul className="hl-trust-list">
        {TRUST_ITEMS.map(({ Icon, big, text }) => (
          <li key={big}>
            <Icon size={26} aria-hidden="true" />
            <span><strong>{big}</strong> {text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Tabela "app de delivery com comissão × FOODDF" com nota de transparência. */
export function ComparisonTable() {
  return (
    <>
      <div className="hl-compare-wrap">
        <table className="hl-compare">
          <caption className="sr-only">Comparação entre um aplicativo de delivery com comissão e o FOODDF</caption>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Critério</span></th>
              <th scope="col">App de delivery com comissão</th>
              <th scope="col" className="hl-compare-us">FOODDF</th>
            </tr>
          </thead>
          <tbody>
            {COMPARISON.map(row => (
              <tr key={row.topic}>
                <th scope="row">{row.topic}</th>
                <td><X size={17} className="hl-no" aria-hidden="true" />{row.app}</td>
                <td className="hl-compare-us"><Check size={17} className="hl-yes" aria-hidden="true" />{row.fooddf}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hl-footnote">
        As condições dos aplicativos de delivery variam por contrato e plano: compare com o seu.{' '}
        <a href={guidePath('como-vender-delivery-sem-ifood')}>Veja como vender delivery sem depender do iFood</a>.
      </p>
    </>
  );
}

/** Cartões dos planos, lidos de MASTER_PLAN_OPTIONS. */
export function PlansGrid() {
  return (
    <ul className="hl-plans">
      {HOME_PLANS.map(plan => (
        <li key={plan.id} className={plan.highlight ? 'hl-plan is-highlight' : 'hl-plan'}>
          {plan.highlight && <span className="hl-plan-tag">Mais completo</span>}
          <h3>{plan.name}</h3>
          <p className="hl-plan-price"><strong>{plan.price}</strong> <span>{plan.period}</span></p>
          <p className="hl-plan-limit"><Check size={16} aria-hidden="true" /> {plan.limit}</p>
          <p className="hl-plan-limit"><Check size={16} aria-hidden="true" /> 0% de comissão</p>
          <p className="hl-plan-pitch">{plan.pitch}</p>
        </li>
      ))}
    </ul>
  );
}

/** Perguntas frequentes em <details>: respostas sempre no HTML, primeira aberta. */
export function FaqList({ items }: { items: readonly FaqEntry[] }) {
  return (
    <div className="hl-faq">
      {items.map((item, i) => (
        <details key={item.question} className="hl-faq-item" open={i === 0}>
          <summary><h3>{item.question}</h3><ChevronDown size={20} aria-hidden="true" /></summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

/** Faixa de confiança + argumento de venda para restaurantes, comparativo, passos e planos. */
export function HomeRestaurantSections() {
  return (
    <>
      <TrustStrip />

      <section className="hl-section hl-pitch" aria-labelledby="hl-pitch-title" id="para-restaurantes">
        <div className="hl-inner hl-pitch-grid">
          <div className="hl-pitch-copy">
            <Eyebrow>Para restaurantes, lanchonetes e pizzarias</Eyebrow>
            <h2 id="hl-pitch-title" className="hl-title">Pare de dividir o seu lucro com aplicativo de delivery</h2>
            <p className="hl-lead">
              Cada pedido que passa por um app com comissão deixa parte do valor pelo caminho. No FOODDF, o cliente monta o pedido no
              seu <strong>cardápio digital</strong>, envia pelo <strong>seu WhatsApp</strong> e paga <strong>direto para você</strong>.
              Sem porcentagem, sem intermediário e sem esperar repasse.
            </p>
            <ul className="hl-points">
              {PITCH_POINTS.map(({ Icon, text }) => (
                <li key={text}><span aria-hidden="true"><Icon size={20} /></span>{text}</li>
              ))}
            </ul>
            <div className="hl-actions">
              <a className="hl-btn hl-btn-primary" href={SIGNUP_HREF}>Criar meu cardápio grátis <ArrowRight size={18} /></a>
              <a className="hl-btn hl-btn-ghost" href={DEMO_HREF}>Ver um cardápio de exemplo</a>
            </div>
          </div>
          <CommissionCalculator />
        </div>
      </section>

      <section className="hl-section hl-compare-section" aria-labelledby="hl-compare-title">
        <div className="hl-inner">
          <Eyebrow>Delivery sem comissão</Eyebrow>
          <h2 id="hl-compare-title" className="hl-title hl-center">FOODDF ou app de delivery: o que muda no seu caixa</h2>
          <ComparisonTable />
        </div>
      </section>

      <section className="hl-section hl-steps-section" aria-labelledby="hl-steps-title">
        <div className="hl-inner">
          <Eyebrow>Como funciona para o restaurante</Eyebrow>
          <h2 id="hl-steps-title" className="hl-title hl-center">Seu cardápio digital no ar em 3 passos</h2>
          <ol className="hl-steps">
            {RESTAURANT_STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="hl-step-num" aria-hidden="true">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="hl-section hl-plans-section" aria-labelledby="hl-plans-title">
        <div className="hl-inner">
          <Eyebrow>Planos e preços</Eyebrow>
          <h2 id="hl-plans-title" className="hl-title hl-center">Comece grátis. Cresça sem pagar comissão.</h2>
          <p className="hl-lead hl-center">Você só paga uma mensalidade fixa se o cardápio crescer. Comissão zero em todos os planos, e você cancela quando quiser.</p>
          <PlansGrid />
          <div className="hl-actions hl-center-row">
            <a className="hl-btn hl-btn-primary" href={SIGNUP_HREF}>Começar grátis agora <ArrowRight size={18} /></a>
            <a className="hl-btn hl-btn-ghost" href="/pararestaurantes">Ver todos os recursos</a>
          </div>
        </div>
      </section>
    </>
  );
}

/** Guias, perguntas frequentes e chamada final. */
export function HomeClosingSections() {
  const guides = HOME_FEATURED_GUIDES.map(slug => getGuide(slug));
  return (
    <>
      <section className="hl-section hl-guides-section" aria-labelledby="hl-guides-title">
        <div className="hl-inner">
          <Eyebrow>Guias gratuitos</Eyebrow>
          <h2 id="hl-guides-title" className="hl-title hl-center">Aprenda a vender mais e a pedir com segurança</h2>
          <ul className="hl-guides">
            {guides.map(guide => (
              <li key={guide.slug}>
                <a href={guidePath(guide.slug)} className="hl-guide">
                  <h3>{guide.seoTitle}</h3>
                  <p>{guide.description}</p>
                  <span className="hl-guide-more">Ler o guia <ArrowRight size={16} aria-hidden="true" /></span>
                </a>
              </li>
            ))}
          </ul>
          <p className="hl-center"><a className="hl-link" href="/guias">Ver todos os guias <ArrowRight size={16} aria-hidden="true" /></a></p>
        </div>
      </section>

      <section className="hl-section hl-faq-section" aria-labelledby="hl-faq-title">
        <div className="hl-inner hl-faq-inner">
          <Eyebrow>Perguntas frequentes</Eyebrow>
          <h2 id="hl-faq-title" className="hl-title hl-center">Tudo o que você precisa saber sobre o FOODDF</h2>
          <FaqList items={HOME_FAQ} />
        </div>
      </section>

      <section className="hl-final" aria-labelledby="hl-final-title">
        <div className="hl-inner hl-final-inner">
          <span className="hl-final-icons" aria-hidden="true"><Store size={26} /><UtensilsCrossed size={26} /><Globe2 size={26} /></span>
          <h2 id="hl-final-title">Seu cardápio digital no ar hoje, por R$ 0.</h2>
          <p>Cadastre os 10 pratos que mais vendem, divulgue o link e receba o próximo pedido direto no seu WhatsApp, sem comissão.</p>
          <div className="hl-actions hl-center-row">
            <a className="hl-btn hl-btn-primary" href={SIGNUP_HREF}>Criar meu cardápio grátis <ArrowRight size={18} /></a>
            <a className="hl-btn hl-btn-light" href="/restaurantes/brasa-burger">Ver cardápio de exemplo</a>
          </div>
        </div>
      </section>
    </>
  );
}
