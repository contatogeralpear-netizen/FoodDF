import type { Metadata } from 'next';
import { ArrowRight, Banknote, Bike, CheckCircle2, CreditCard, QrCode, ShieldCheck, Star } from 'lucide-react';
import HowItWorksClient, { type FaqItem } from '@/components/how-it-works-client';
import { FaqList } from '@/components/home/home-landing-sections';
import { guidePath } from '@/lib/guides';
import { siteOrigin, ogDefaults, twitterDefaults, indexableRobots } from '@/lib/seo';
import './how-it-works.css';
import '../home-landing.css';

const title = 'Como Funciona o FOODDF: Pedido pelo WhatsApp Passo a Passo';
const description =
  'Como pedir comida pelo FOODDF: escolha o restaurante, monte o pedido no cardápio digital, pague por Pix, dinheiro ou cartão e envie direto ao WhatsApp da loja.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  keywords: ['como funciona o FOODDF', 'como pedir comida pelo WhatsApp', 'pedido pelo WhatsApp', 'cardápio digital', 'pagar delivery por Pix', 'delivery sem aplicativo'],
  alternates: { canonical: '/como-funciona' },
  robots: indexableRobots,
  openGraph: ogDefaults('/como-funciona', title, description),
  twitter: twitterDefaults,
};

const ORDER_STEPS = [
  {
    title: 'Escolha sua cidade',
    text: 'Selecione o estado e a cidade para ver os restaurantes publicados na sua região. Você também pode abrir o cardápio direto pelo link que o restaurante divulga no Instagram ou no WhatsApp.',
  },
  {
    title: 'Escolha o restaurante',
    text: 'Compare cardápios, fotos, preços, horário de funcionamento e formas de entrega antes de decidir. Tudo aparece na página da loja, sem login.',
  },
  {
    title: 'Monte o pedido no cardápio digital',
    text: 'Coloque os pratos na sacola, escolha tamanhos, sabores e adicionais e deixe observações como "sem cebola". O total é calculado na hora, sem surpresa.',
  },
  {
    title: 'Informe entrega ou retirada e o pagamento',
    text: 'Digite o CEP para preencher o endereço ou escolha retirar no local. Depois, selecione Pix, dinheiro ou cartão na entrega, conforme o restaurante aceitar, e revise o resumo.',
  },
  {
    title: 'Envie o pedido pelo WhatsApp',
    text: 'Um toque abre a conversa com o restaurante e a mensagem já vem pronta. Confira e envie: o restaurante confirma o pedido, o prazo e o pagamento direto com você.',
  },
] as const;

const PAYMENTS = [
  {
    Icon: QrCode,
    title: 'Pix direto ao restaurante',
    text: 'QR Code ou Pix copia e cola com o valor exato, na chave do próprio restaurante. Confira o nome do recebedor no app do banco e envie o comprovante na conversa em até 10 minutos, ou o pedido pode ser cancelado.',
  },
  {
    Icon: Banknote,
    title: 'Dinheiro',
    text: 'Pague na entrega ou na retirada. Se precisar de troco, informe o valor no pedido e o restaurante já leva o troco certo.',
  },
  {
    Icon: CreditCard,
    title: 'Cartão na entrega',
    text: 'Crédito ou débito na maquininha do restaurante. Se tiver dúvida sobre as bandeiras aceitas, pergunte na conversa do WhatsApp.',
  },
] as const;

const SAFETY_TIPS = [
  'Confira se o número de WhatsApp que abriu é o mesmo mostrado na página do restaurante.',
  'Antes de pagar o Pix, confira o nome do recebedor e o valor no aplicativo do banco.',
  'Envie o comprovante na mesma conversa em que fez o pedido.',
  'Desconfie de pedidos de pagamento extra fora da conversa com o restaurante.',
] as const;

const HOW_FAQS: readonly FaqItem[] = [
  {
    question: 'Preciso baixar aplicativo ou criar conta para pedir?',
    answer: 'Não. O cardápio abre no navegador do celular ou do computador. Você informa nome e WhatsApp apenas para aquele pedido e envia tudo pelo WhatsApp.',
  },
  {
    question: 'O FOODDF cobra alguma taxa do cliente?',
    answer: 'Não. O FOODDF não cobra taxa de quem pede. O valor do pedido e a eventual taxa de entrega são definidos pelo próprio restaurante e aparecem no resumo antes do envio.',
  },
  {
    question: 'Quem confirma o pedido e o pagamento?',
    answer: 'O restaurante. Ele recebe a mensagem no WhatsApp, confirma o pedido e o prazo e confere o pagamento. No Pix, confira sempre o nome do recebedor antes de pagar.',
  },
  {
    question: 'Quanto tempo tenho para enviar o comprovante do Pix?',
    answer: 'Envie o comprovante na conversa do WhatsApp em até 10 minutos. Depois desse prazo, o restaurante pode cancelar o pedido.',
  },
  {
    question: 'Como acompanho meu pedido?',
    answer: 'Nos restaurantes que recebem pedidos pelo FOODDF, você recebe um número de pedido e acompanha o andamento pela opção Acompanhar pedido, informando o número e o WhatsApp usado na compra.',
  },
  {
    question: 'Posso retirar o pedido no restaurante?',
    answer: 'Sim, quando a loja oferece retirada. Escolha Retirada na etapa de entrega e o endereço do restaurante aparece no resumo do pedido.',
  },
  {
    question: 'Quem faz a entrega?',
    answer: 'O próprio restaurante, com a equipe ou o parceiro de entrega dele. A área atendida, a taxa e o tempo estimado são definidos por cada loja.',
  },
  {
    question: 'O Brasa Burger é real?',
    answer: 'Não. É um cardápio fictício de demonstração para você testar o fluxo completo. Não faça pagamentos no teste.',
  },
  {
    question: 'Como cadastro meu estabelecimento?',
    answer: 'Acesse a página Para restaurantes e crie sua conta grátis. O cardápio com até 10 itens não tem custo, e nenhum plano cobra comissão por pedido.',
  },
];

export default function HowItWorksPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: HOW_FAQS.map(item => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Como funciona', item: `${siteOrigin}/como-funciona` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([faqSchema, breadcrumbSchema]).replace(/</g, '\\u003c') }}
      />
      <HowItWorksClient>
        <section className="hl-section hl-guides-section" aria-labelledby="passo-a-passo-heading">
          <div className="hl-inner">
            <p className="hl-eyebrow hl-center">Passo a passo</p>
            <h2 id="passo-a-passo-heading" className="hl-title hl-center">Como fazer seu pedido, do começo ao fim</h2>
            <p className="hl-lead hl-center">
              O pedido leva poucos minutos e não passa por intermediário: você escolhe no cardápio digital e conversa direto com quem prepara a sua comida.
            </p>
            <ol className="hl-detail-steps">
              {ORDER_STEPS.map((step, i) => (
                <li key={step.title}>
                  <span className="hl-step-num" aria-hidden="true">{i + 1}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="hl-section hl-plans-section" aria-labelledby="pagamento-heading">
          <div className="hl-inner">
            <p className="hl-eyebrow hl-center">Pagamento</p>
            <h2 id="pagamento-heading" className="hl-title hl-center">Você paga direto ao restaurante</h2>
            <p className="hl-lead hl-center">
              O FOODDF não intermedeia o pagamento. Cada restaurante escolhe as formas que aceita, e você vê as opções antes de enviar o pedido.
            </p>
            <ul className="hl-cards-3">
              {PAYMENTS.map(({ Icon, title: cardTitle, text }) => (
                <li key={cardTitle}>
                  <span className="hl-card-icon" aria-hidden="true"><Icon size={24} /></span>
                  <h3>{cardTitle}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
            <p className="hl-center">
              <a className="hl-link" href={guidePath('pagamento-por-pix-direto-ao-restaurante')}>
                Entenda o pagamento por Pix direto ao restaurante <ArrowRight size={16} aria-hidden="true" />
              </a>
            </p>
          </div>
        </section>

        <section className="hl-section hl-steps-section" aria-label="Entrega, acompanhamento e avaliação">
          <div className="hl-inner hl-two-col">
            <article className="hl-panel">
              <span className="hl-card-icon" aria-hidden="true"><Bike size={24} /></span>
              <h2 className="hl-subtitle">Entrega ou retirada, você escolhe</h2>
              <p>
                Cada restaurante define a área de entrega, a taxa, o pedido mínimo e o tempo estimado. Prefere buscar? Escolha retirar no local e o
                endereço da loja aparece no resumo do pedido.
              </p>
            </article>
            <article className="hl-panel">
              <span className="hl-card-icon" aria-hidden="true"><Star size={24} /></span>
              <h2 className="hl-subtitle">Acompanhe e avalie seu pedido</h2>
              <p>
                Nos restaurantes que recebem pedidos pelo FOODDF, você recebe um número de pedido e acompanha o andamento informando esse número e o
                WhatsApp da compra. Depois, pode avaliar o atendimento e a refeição.
              </p>
            </article>
          </div>
        </section>

        <section className="hl-section hl-compare-section" aria-labelledby="seguranca-heading">
          <div className="hl-inner hl-safety">
            <div>
              <p className="hl-eyebrow">Segurança</p>
              <h2 id="seguranca-heading" className="hl-title">4 cuidados para pedir pelo WhatsApp com tranquilidade</h2>
              <p className="hl-lead">
                Pedir direto ao restaurante é seguro quando você confere quem está do outro lado. Leva poucos segundos e evita golpes comuns no delivery.
              </p>
              <a className="hl-link" href={guidePath('como-pedir-pelo-whatsapp-com-seguranca')}>
                Leia o guia completo de pedidos seguros <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
            <ul className="hl-checklist">
              {SAFETY_TIPS.map(tip => (
                <li key={tip}><ShieldCheck size={20} aria-hidden="true" />{tip}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="hl-section hl-pitch" aria-labelledby="restaurante-heading">
          <div className="hl-inner hl-safety">
            <div>
              <p className="hl-eyebrow">Para restaurantes</p>
              <h2 id="restaurante-heading" className="hl-title">Tem um restaurante? Receba pedidos assim, sem comissão</h2>
              <p className="hl-lead">
                Do lado do restaurante, o FOODDF é um cardápio digital com link próprio. O pedido chega pronto no seu WhatsApp, o Pix cai na sua conta e
                você não paga porcentagem sobre nenhuma venda.
              </p>
              <div className="hl-actions">
                <a className="hl-btn hl-btn-primary" href="/painel?cadastro=1">Criar meu cardápio grátis <ArrowRight size={18} /></a>
                <a className="hl-btn hl-btn-ghost" href="/para-restaurantes">Ver vantagens e planos</a>
              </div>
            </div>
            <ul className="hl-checklist">
              <li><CheckCircle2 size={20} aria-hidden="true" />Cardápio com até 10 itens grátis</li>
              <li><CheckCircle2 size={20} aria-hidden="true" />0% de comissão em qualquer plano</li>
              <li><CheckCircle2 size={20} aria-hidden="true" />Pedidos organizados no seu WhatsApp</li>
              <li><CheckCircle2 size={20} aria-hidden="true" />Pix direto na conta do restaurante</li>
            </ul>
          </div>
        </section>

        <section className="hl-section hl-faq-section" aria-labelledby="duvidas-heading">
          <div className="hl-inner hl-faq-inner">
            <p className="hl-eyebrow hl-center">Dúvidas frequentes</p>
            <h2 id="duvidas-heading" className="hl-title hl-center">Perguntas sobre como pedir pelo FOODDF</h2>
            <FaqList items={HOW_FAQS} />
          </div>
        </section>

        <section className="hl-final" aria-labelledby="como-final-heading">
          <div className="hl-inner hl-final-inner">
            <h2 id="como-final-heading">Bateu a fome? Seu próximo pedido está a poucos toques.</h2>
            <p>Encontre os cardápios da sua cidade e peça direto ao restaurante, pelo WhatsApp, sem aplicativo.</p>
            <div className="hl-actions hl-center-row">
              <a className="hl-btn hl-btn-primary" href="/buscas">Explorar cardápios <ArrowRight size={18} /></a>
              <a className="hl-btn hl-btn-light" href="/para-restaurantes">Sou restaurante</a>
            </div>
          </div>
        </section>
      </HowItWorksClient>
    </>
  );
}
