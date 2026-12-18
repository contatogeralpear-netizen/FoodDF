import { MASTER_PLAN_OPTIONS, MASTER_SERVICE_OPTIONS } from '@/lib/domain';
import type { Metadata } from 'next';
import Image from 'next/image';
import { WhatsAppLogo } from '@/components/whatsapp-logo';
import { Armchair, ArrowRight, Bike, Calculator, CalendarCheck, Check, ChefHat, ChevronRight, ClipboardX, ConciergeBell, Gift, Menu, MessageCircleX, Percent, Pizza, Plus, QrCode, Search, Share2, ShoppingBag, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import CommissionCalculator from '@/components/home/commission-calculator';
import { ComparisonTable, PlansGrid, TrustStrip } from '@/components/home/home-landing-sections';
import SiteFooter from '@/components/footer';
import { RestaurantLandingTopbar } from '@/components/public-topbar';
import { siteOrigin, ogDefaults, twitterDefaults, indexableRobots } from '@/lib/seo';
import { NICHES, nichePath } from '@/lib/niches';
import './restaurant-landing.css';
import '../home-landing.css';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  const title = 'Cardápio Digital Grátis para Restaurante';
  const description =
    'Cadastro grátis, sem pagar antes de testar: cardápio digital com pedidos no WhatsApp, Pix na sua conta, 0% de comissão, garçom no celular e cozinha organizada.';
  const image = `${siteOrigin}/images/og/pararestaurantes.jpg`;
  return {
    title,
    description,
    keywords: ['cardápio digital grátis', 'cardápio digital para restaurante', 'cardápio online grátis', 'cardápio digital com WhatsApp', 'cardápio digital para pizzaria', 'delivery sem comissão', 'vender sem iFood', 'pedidos pelo WhatsApp', 'sistema para garçom', 'comanda digital', 'monitor de cozinha'],
    alternates: { canonical: '/pararestaurantes' },
    robots: indexableRobots,
    openGraph: { ...ogDefaults('/pararestaurantes', title, description), images: [{ url: image, width: 1200, height: 630, alt: 'Cardápio digital do Brasa Burger no FOODDF' }] },
    twitter: { ...twitterDefaults, title, description, images: [image] },
  };
}

const PHONE_ITEMS = [
  {
    name: 'Hambúrguer Artesanal',
    desc: 'Pão brioche, burger, queijo, bacon e salada.',
    price: 'R$ 34,90',
    image: '/images/para-restaurantes/menu-hamburguer-artesanal.webp',
    alt: 'Hambúrguer artesanal com bacon e cheddar',
  },
  {
    name: 'Pizza Marguerita',
    desc: 'Molho de tomate, mussarela e manjericão.',
    price: 'R$ 49,90',
    image: '/images/para-restaurantes/menu-pizza-marguerita.webp',
    alt: 'Pizza Marguerita assada no forno a lenha',
  },
  {
    name: 'Prato Brasileiro',
    desc: 'Arroz, feijão, farofa, salada e sua proteína.',
    price: 'R$ 29,90',
    image: '/images/para-restaurantes/menu-prato-brasileiro.webp',
    alt: 'Prato brasileiro completo com arroz, feijão e acompanhamentos',
  },
] as const;

const FAQ_LIST = [
  {
    question: 'O FOODDF é gratuito para restaurantes?',
    answer: 'Sim. O cadastro é 100% grátis e o cardápio com até 10 itens também, sem comissão por pedido. Você monta a loja, testa com clientes de verdade e só investe se quiser crescer. Planos para mais itens e serviços extras são opcionais.',
  },
  {
    question: 'Quanto custa criar um cardápio digital?',
    answer: 'No FOODDF, nada para até 10 itens. Se precisar de mais, há planos mensais opcionais: R$ 19,90 (até 20 itens), R$ 49,90 (até 50) e R$ 119,90 (ilimitado, com garçom, cozinha, mesas e reservas), sempre sem comissão por pedido.',
  },
  {
    question: 'Serve para restaurante com salão e garçom?',
    answer: 'Sim. No plano Ilimitado, cada garçom entra pelo celular com um código próprio, abre a mesa, lança os itens e envia para a cozinha. A cozinha acompanha tudo em um tablet ou TV e avisa o garçom quando o prato fica pronto. Na hora de fechar, ele registra cartão, dinheiro ou Pix na maquininha e libera a mesa.',
  },
  {
    question: 'O FOODDF cobra comissão sobre as vendas?',
    answer: 'Não. Nenhum plano cobra porcentagem sobre pedidos. Você paga no máximo uma mensalidade fixa, e só se quiser mais de 10 itens ou os recursos do plano Ilimitado.',
  },
  {
    question: 'Onde posso criar um cardápio online grátis?',
    answer: 'Aqui mesmo: crie sua conta, cadastre até 10 itens com fotos e preços e compartilhe o link do cardápio no WhatsApp, no Instagram ou em um QR Code no balcão.',
  },
  {
    question: 'Como recebo os pedidos?',
    answer: 'O cliente monta o pedido no seu cardápio e envia pelo WhatsApp da loja uma mensagem organizada com itens, adicionais, observações, endereço e forma de pagamento. Você confirma direto com ele.',
  },
  {
    question: 'Como recebo o pagamento por Pix?',
    answer: 'O cardápio gera o QR Code e o Pix copia e cola com o valor exato do pedido, usando a chave Pix que você cadastrou. O dinheiro cai na sua conta e o cliente envia o comprovante na conversa do WhatsApp.',
  },
  {
    question: 'Funciona para pizzaria?',
    answer: 'Sim. Você cadastra tamanhos, sabores e bordas, define o preço de cada opção e pode incluir um brinde, como um refrigerante, em um tamanho específico.',
  },
  {
    question: 'Como vender delivery sem depender do iFood?',
    answer: 'Com um canal próprio: cardápio digital com link, pedidos chegando no seu WhatsApp e pagamento por Pix direto na sua conta. Assim você não paga comissão por pedido e fica com o contato do cliente.',
  },
  {
    question: 'Posso usar o FOODDF junto com outros canais de venda?',
    answer: 'Sim. O cardápio do FOODDF é um link próprio da sua loja, que você pode divulgar ao lado dos canais que já usa, como Instagram, WhatsApp, balcão e aplicativos de delivery.',
  },
  {
    question: 'Como os clientes encontram meu restaurante?',
    answer: 'De dois jeitos: pelo link próprio do cardápio, que você divulga no Instagram, no WhatsApp e no balcão, e pela busca do FOODDF, onde o cliente escolhe o estado e a cidade e encontra as lojas publicadas.',
  },
  {
    question: 'Quem pode se cadastrar?',
    answer: 'Restaurantes, lanchonetes, pizzarias, hamburguerias, marmitarias, cafeterias, docerias e outros estabelecimentos de alimentação de qualquer cidade do Brasil.',
  },
] as const;

const tour = [
  { file: 'cardapio', width: 1254, height: 794, title: 'Abra o cardápio como cliente', alt: 'Banner de oferta, categorias, pratos com fotos e sacola do Brasa Burger', copy: 'O cliente vê o prato, o preço e a oferta do dia no mesmo link que você divulga no balcão ou no WhatsApp.' },
  { file: 'pizzaria', width: 1256, height: 798, title: 'Mostre o que muda em cada pizza', alt: 'Sabores de pizza com preço inicial e uma Calabresa grande na sacola', copy: 'Cadastre tamanhos, preços e sabores. Se a pizza grande acompanha um refrigerante, configure o brinde nesse tamanho.' },
  { file: 'ingredientes', width: 481, height: 591, title: 'Receba o prato do jeito que o cliente pediu', alt: 'Seletor de ingredientes do prato com quantidades e valores dos extras', copy: 'Você define o que já vem no prato, quais ingredientes são obrigatórios e quanto custa cada extra. O cliente ajusta as quantidades antes de pedir.' },
  { file: 'pagamento', width: 1355, height: 581, title: 'Deixe o total claro antes de fechar', alt: 'Escolha entre Pix e dinheiro ao lado do subtotal e da taxa de entrega', copy: 'O cliente confere os itens, a entrega e o total, escolhe uma das formas de pagamento da sua loja e segue para a revisão.' },
  { file: 'pedidos', width: 1520, height: 560, title: 'Encontre o pedido que precisa de atenção', alt: 'Painel de pedidos com busca, filtros de período e pedidos pendentes', copy: 'No horário de pico, filtre os pedidos pendentes, confira os itens e compartilhe o andamento com o cliente pelo WhatsApp.' },
  { file: 'gestao', width: 1520, height: 860, title: 'Confira o movimento depois do turno', alt: 'Painel de gestão com visitas ao cardápio, pedidos, avaliações e produtos ativos', copy: 'Compare as visitas ao cardápio com os cliques no WhatsApp e os pedidos registrados para decidir o que destacar no próximo serviço.' },
] as const;

function SparkBurst({ className = 'rest-sparks' }: { className?: string }) {
  return (
    <svg className={className} width="26" height="24" viewBox="0 0 28 26" fill="none" aria-hidden="true">
      <line x1="5" y1="14" x2="9" y2="3" stroke="#f26716" strokeWidth="3.1" strokeLinecap="round" />
      <line x1="12" y1="18" x2="21" y2="9" stroke="#f26716" strokeWidth="3.1" strokeLinecap="round" />
      <line x1="15" y1="23" x2="25" y2="20" stroke="#f26716" strokeWidth="3.1" strokeLinecap="round" />
    </svg>
  );
}

function FeaturePhotoIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="3.5" y="5.5" width="21" height="17" rx="3.2" stroke="#ef5a0c" strokeWidth="2" />
      <circle cx="9.5" cy="11" r="2" stroke="#ef5a0c" strokeWidth="1.8" />
      <path d="M5 20L11.5 14L16 18L19.5 15L23.5 19.5" stroke="#ef5a0c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FeatureRegionIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M5 20.5L9.5 17.5L14 19.2L18.5 17.5L23 20.5L18.2 24L14 22.4L9.8 24L5 20.5Z" stroke="#ef5a0c" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M14 19C14 19 19.5 13.7 19.5 9.5C19.5 6.46 17.04 4 14 4C10.96 4 8.5 6.46 8.5 9.5C8.5 13.7 14 19 14 19Z" stroke="#ef5a0c" strokeWidth="2" fill="#fff6ef" />
      <circle cx="14" cy="9.5" r="2" fill="#ef5a0c" />
    </svg>
  );
}

function FeatureWhatsappIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M14.1 4.2C8.74 4.2 4.4 8.52 4.4 13.85C4.4 15.65 4.9 17.34 5.76 18.78L4.3 23.8L9.46 22.38C10.86 23.14 12.43 23.5 14.1 23.5C19.46 23.5 23.8 19.18 23.8 13.85C23.8 8.52 19.46 4.2 14.1 4.2Z" stroke="#ef5a0c" strokeWidth="2" strokeLinejoin="round" />
      <path d="M11.2 10.1C10.95 9.55 10.68 9.54 10.42 9.53C10.22 9.52 9.98 9.52 9.75 9.52C9.5 9.52 9.13 9.6 8.82 9.94C8.5 10.28 7.62 11.1 7.62 12.78C7.62 14.46 8.85 16.08 9.02 16.32C9.2 16.55 11.4 20.12 14.88 21.48C17.78 22.62 18.38 22.4 19 22.34C19.62 22.28 21.02 21.52 21.3 20.72C21.58 19.92 21.58 19.22 21.5 19.08C21.42 18.94 21.18 18.85 20.84 18.68C20.5 18.5 18.82 17.68 18.5 17.56C18.18 17.44 17.96 17.39 17.73 17.73C17.5 18.08 16.84 18.85 16.64 19.08C16.44 19.3 16.24 19.34 15.9 19.16C15.55 18.99 14.45 18.63 13.14 17.46C12.12 16.55 11.43 15.43 11.23 15.08C11.03 14.74 11.21 14.55 11.38 14.38C11.54 14.23 11.73 13.98 11.9 13.78C12.08 13.58 12.13 13.44 12.25 13.21C12.36 12.98 12.3 12.78 12.22 12.61C12.13 12.44 11.52 10.75 11.2 10.1Z" fill="#ef5a0c" transform="scale(0.82) translate(2.8 2.4)" />
    </svg>
  );
}

function StepStoreIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M11 22V38C11 39.1 11.9 40 13 40H35C36.1 40 37 39.1 37 38V22" stroke="#4a0e27" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="#fffaf6" />
      <path d="M20 40V29H28V40" stroke="#4a0e27" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 18L11.5 10H36.5L40 18" fill="#ef5a0c" stroke="#ef5a0c" strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M8 18C8 20.5 9.8 22.5 12 22.5C14.2 22.5 16 20.5 16 18C16 20.5 17.8 22.5 20 22.5C22.2 22.5 24 20.5 24 18C24 20.5 25.8 22.5 28 22.5C30.2 22.5 32 20.5 32 18C32 20.5 33.8 22.5 36 22.5C38.2 22.5 40 20.5 40 18H8Z" fill="#ef5a0c" />
      <line x1="16.5" y1="10" x2="15.5" y2="19" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="24" y1="10" x2="24" y2="19" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="31.5" y1="10" x2="32.5" y2="19" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function StepMenuBoardIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="10" y="10" width="28" height="30" rx="4" fill="#fffaf6" stroke="#4a0e27" strokeWidth="2.5" />
      <path d="M19 8H29C29.8 8 30.5 8.7 30.5 9.5V12.5C30.5 13.3 29.8 14 29 14H19C18.2 14 17.5 13.3 17.5 12.5V9.5C17.5 8.7 18.2 8 19 8Z" fill="#fffaf6" stroke="#4a0e27" strokeWidth="2.3" />
      <path d="M15.5 18V23.5M18.5 18V23.5M15.5 21.5C15.5 23 18.5 23 18.5 21.5M17 23V33" stroke="#ef5a0c" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 18V25.5M22 18C23.8 18 24.2 21 22 23V33" stroke="#ef5a0c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="27" y1="20" x2="33.5" y2="20" stroke="#4a0e27" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="27" y1="25.5" x2="33.5" y2="25.5" stroke="#4a0e27" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="27" y1="31" x2="32" y2="31" stroke="#4a0e27" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function StepPublishRegionIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M9 33L16 28L24 31L32 28L39 33L31 39L24 36.5L17 39L9 33Z" stroke="#ef5a0c" strokeWidth="2.4" strokeLinejoin="round" fill="#fff3eb" />
      <path d="M24 31C24 31 33 22.2 33 15.5C33 10.53 28.97 6.5 24 6.5C19.03 6.5 15 10.53 15 15.5C15 22.2 24 31 24 31Z" fill="#ef5a0c" />
      <circle cx="24" cy="15.5" r="3.6" fill="#ffffff" />
    </svg>
  );
}

function LaptopStoreIllustration() {
  return (
    <svg className="rest-laptop-svg" width="168" height="112" viewBox="0 0 180 120" fill="none" aria-hidden="true">
      {/* Raios laranjas no canto superior direito */}
      <line x1="150" y1="18" x2="155" y2="5" stroke="#ef5a0c" strokeWidth="3.4" strokeLinecap="round" />
      <line x1="158" y1="24" x2="169" y2="14" stroke="#ef5a0c" strokeWidth="3.4" strokeLinecap="round" />
      <line x1="161" y1="32" x2="174" y2="29" stroke="#ef5a0c" strokeWidth="3.4" strokeLinecap="round" />
      {/* Corpo da tela do notebook */}
      <rect x="26" y="22" width="122" height="78" rx="7" fill="#430b23" />
      <rect x="32" y="28" width="110" height="66" rx="3.5" fill="#fff8f2" />
      {/* Ícone da loja dentro da tela */}
      <path d="M68 58V80C68 81.1 68.9 82 70 82H104C105.1 82 106 81.1 106 80V58" stroke="#430b23" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="#ffffff" />
      <path d="M81 82V67H93V82" stroke="#430b23" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M63 53L68 41H106L111 53" fill="#ef5a0c" stroke="#ef5a0c" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M63 53C63 56.5 65.7 59.2 69 59.2C72.3 59.2 75 56.5 75 53C75 56.5 77.7 59.2 81 59.2C84.3 59.2 87 56.5 87 53C87 56.5 89.7 59.2 93 59.2C96.3 59.2 99 56.5 99 53C99 56.5 101.7 59.2 105 59.2C108.3 59.2 111 56.5 111 53H63Z" fill="#ef5a0c" />
      <line x1="75.5" y1="41" x2="74.5" y2="54" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      <line x1="87" y1="41" x2="87" y2="54" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      <line x1="98.5" y1="41" x2="99.5" y2="54" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      {/* Base do notebook */}
      <path d="M12 100H162C162 104.4 158.4 107 154 107H20C15.6 107 12 104.4 12 100Z" fill="#430b23" />
      <rect x="74" y="100" width="26" height="3" rx="1.5" fill="#7d3a57" />
    </svg>
  );
}

export default function RestaurantsLanding() {
  const softwareSchema = {
    '@context': 'https://schema.org', '@type': 'SoftwareApplication',
    name: 'FOODDF', applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
    description: 'Cardápio digital para restaurantes com pedidos pelo WhatsApp, Pix direto na conta do restaurante, 0% de comissão, painel do garçom e monitor de cozinha.',
    url: siteOrigin + '/pararestaurantes',
    offers: MASTER_PLAN_OPTIONS.map(plan => ({ '@type': 'Offer', name: plan.shortLabel, priceCurrency: 'BRL', price: plan.monthlyPrice })),
  };
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_LIST.map(item => ({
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
      { '@type': 'ListItem', position: 2, name: 'Para restaurantes', item: `${siteOrigin}/pararestaurantes` },
    ],
  };

  return (
    <div className="rest-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([faqSchema, breadcrumbSchema, softwareSchema]).replace(/</g, '\\u003c') }}
      />
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>

      {/* Cabeçalho Superior */}
      <RestaurantLandingTopbar />

      <main id="conteudo" className="rest-main">
        {/* Seção 1: Hero Full-Bleed */}
        <section className="rest-hero" aria-label="Apresentação para restaurantes">
          <div className="rest-hero-photo">
            <Image
              src="/images/para-restaurantes/hero-chef-restaurante.webp"
              alt="Chef preparando hambúrguer artesanal na cozinha iluminada do seu restaurante"
              fill
              sizes="(max-width: 920px) 100vw, 62vw"
              quality={75}
              preload
              className="rest-hero-img"
            />
            <svg className="rest-hero-wave" viewBox="0 0 190 540" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 0L84 0C64 96 156 212 132 325C114 410 56 468 34 540L0 540Z" fill="#4a0b25" />
            </svg>
          </div>

          <div className="rest-hero-container">
            <div className="rest-hero-copy">
              <p className="rest-hero-kicker">Para restaurantes, lanchonetes e pizzarias</p>
              <h1 className="rest-hero-title">
                Cardápio digital grátis{' '}
                <span>com pedidos no WhatsApp.</span>
              </h1>
              <p className="rest-hero-subtitle">
                Pare de pagar comissão e de perder pedido no WhatsApp. Coloque o cardápio no ar hoje, receba o pedido pronto, o Pix direto na sua conta e organize salão e cozinha no mesmo painel. Até 10 itens grátis, para sempre.
              </p>
              <div className="rest-hero-actions">
                <a className="rest-primary-pill" href="/painel?cadastro=1">
                  <span>Cadastrar meu restaurante grátis</span>
                  <ArrowRight size={19} strokeWidth={2.5} />
                </a>
                <a className="rest-ghost-pill" href="/restaurantes/brasa-burger">Ver cardápio de exemplo</a>
              </div>
              <ul className="home-hero-proof">
                <li><Check size={16} strokeWidth={3} aria-hidden="true" />0% de comissão por pedido</li>
                <li><Check size={16} strokeWidth={3} aria-hidden="true" />Pix na sua conta</li>
                <li><Check size={16} strokeWidth={3} aria-hidden="true" />Cadastro grátis, sem cartão</li>
              </ul>
            </div>
          </div>
        </section>

        <TrustStrip />

        <section id="dores" className="rest-pain rest-container" aria-labelledby="dores-heading">
          <span className="rest-profit-kicker">A rotina que tira o lucro do restaurante</span>
          <h2 id="dores-heading">Você trabalha dobrado e fica com a menor parte</h2>
          <p className="rest-profit-lead">
            O forno não para, a equipe corre e o movimento existe. Mesmo assim, no fim do mês, sobra pouco. Se alguma destas cenas parece
            familiar, o problema não é falta de esforço: é a forma de vender.
          </p>
          <div className="rest-pain-grid">
            <article>
              <span aria-hidden="true"><Percent size={22} /></span>
              <h3>A comissão come o seu lucro</h3>
              <p>O aplicativo fica com uma parte de cada pedido e ainda guarda o contato do seu cliente. Quanto mais você vende, mais paga.</p>
            </article>
            <article>
              <span aria-hidden="true"><MessageCircleX size={22} /></span>
              <h3>Pedido bagunçado no WhatsApp</h3>
              <p>Áudio, foto do cardápio, endereço pela metade, troco esquecido. No horário de pico, um pedido errado vira prejuízo e cliente que não volta.</p>
            </article>
            <article>
              <span aria-hidden="true"><ClipboardX size={22} /></span>
              <h3>Comanda de papel no salão</h3>
              <p>O garçom anota errado, a cozinha não entende a letra, o prato sai atrasado e, no fim, a conta da mesa não fecha.</p>
            </article>
            <article>
              <span aria-hidden="true"><TrendingDown size={22} /></span>
              <h3>Vende muito e não sabe quanto sobra</h3>
              <p>Sem saber o custo de cada prato, o preço é no chute. O caixa parece cheio, mas o mês fecha no aperto.</p>
            </article>
          </div>
          <div className="rest-pain-turn">
            <p>
              <strong>O FOODDF resolve isso em um só lugar.</strong> Cardápio digital, pedido organizado no seu WhatsApp, Pix direto na sua
              conta, garçom no celular, cozinha na tela e o lucro real de cada prato. Sem comissão e sem intermediário no seu dinheiro.
            </p>
            <p className="rest-pain-free">
              <strong>E você não paga para conhecer.</strong> Enquanto muitos sistemas cobram antes mesmo de você testar, no FOODDF o cadastro é
              grátis: você monta o cardápio, recebe pedidos reais e só depois decide se quer mais.
            </p>
            <a className="rest-primary-pill" href="/painel?cadastro=1">Quero vender sem comissão <ArrowRight size={18} /></a>
          </div>
        </section>

        <section className="rest-tour rest-container" aria-labelledby="tour-heading">
          <h2 id="tour-heading">Veja o FOODDF funcionando, do cardápio do cliente ao seu painel</h2>
          <p>Estas são as telas reais do Brasa Burger, nossa loja de demonstração. É exatamente isso que o seu cliente vê e o que você controla no painel.</p>
          <div className="rest-tour-grid">
            {tour.map(screen => {
              const src = `/images/para-restaurantes/telas/${screen.file}.webp`;
              return <figure key={screen.file}>
                <a href={src} aria-label={`Ampliar tela: ${screen.title}`}>
                  <Image src={src} width={screen.width} height={screen.height} sizes="(max-width: 720px) 92vw, 510px" alt={screen.alt} />
                </a>
                <figcaption><h3>{screen.title}</h3><p>{screen.copy}</p></figcaption>
              </figure>;
            })}
          </div>
          <a className="rest-primary-pill" href="/restaurantes/brasa-burger">Fazer um pedido de teste agora <ArrowRight size={18} /></a>
        </section>
        <section id="vantagens" className="rest-appetite-section" aria-labelledby="apetite-heading">
          <div className="rest-appetite-inner">
            {/* Coluna Esquerda: Mockup 3D do Smartphone */}
            <div className="rest-phone-stage" aria-hidden="true">
              <div className="rest-phone-foliage" />
              <div className="rest-phone-chassis">
                <div className="rest-phone-bezel">
                  <div className="rest-phone-screen">
                    <div className="rest-phone-statusbar">
                      <span>17:20</span>
                      <div className="rest-phone-island" />
                      <div className="rest-phone-signals">
                        <i />
                        <i />
                        <b />
                      </div>
                    </div>

                    <div className="rest-phone-header">
                      <Menu size={17} strokeWidth={2.4} />
                      <strong>Cardápio</strong>
                      <div className="rest-phone-header-icons">
                        <Search size={16} strokeWidth={2.3} />
                        <span className="rest-phone-bag">
                          <ShoppingBag size={16} strokeWidth={2.3} />
                          <em>2</em>
                        </span>
                      </div>
                    </div>

                    <div className="rest-phone-tabs">
                      <span className="active">Destaques</span>
                      <span>Burgers</span>
                      <span>Pizzas</span>
                      <span>Pratos</span>
                    </div>

                    <div className="rest-phone-cards">
                      {PHONE_ITEMS.map(item => (
                        <div key={item.name} className="rest-phone-item">
                          <Image
                            src={item.image}
                            alt={item.alt}
                            width={180}
                            height={180}
                            sizes="110px"
                            quality={75}
                            className="rest-phone-item-img"
                          />
                          <div className="rest-phone-item-body">
                            <strong>{item.name}</strong>
                            <small>{item.desc}</small>
                            <div className="rest-phone-item-foot">
                              <span>{item.price}</span>
                              <i>
                                <Plus size={12} strokeWidth={3} />
                              </i>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Coluna Direita: Vantagens */}
            <div className="rest-appetite-copy">
              <p className="hl-eyebrow">Vantagens do FOODDF</p>
              <h2 id="apetite-heading" className="rest-display-heading rest-appetite-heading">
                Tudo para vender direto,
                <br />
                <span>
                  sem pagar comissão.
                  <SparkBurst />
                </span>
              </h2>

              <ul className="rest-feature-list rest-feature-list--grid">
                <li>
                  <span className="rest-feature-icon"><FeaturePhotoIcon /></span>
                  <div>
                    <h3>Cardápio com fotos que vendem</h3>
                    <p>Fotos, descrições, categorias e destaques do dia. O cliente vê o prato e o preço antes de pedir.</p>
                  </div>
                </li>
                <li>
                  <span className="rest-feature-icon"><FeatureWhatsappIcon /></span>
                  <div>
                    <h3>Pedido pronto no seu WhatsApp</h3>
                    <p>Itens, adicionais, observações, endereço e forma de pagamento chegam <strong>organizados em uma mensagem</strong>.</p>
                  </div>
                </li>
                <li>
                  <span className="rest-feature-icon"><QrCode size={28} color="#ae4006" /></span>
                  <div>
                    <h3>Pix direto na sua conta</h3>
                    <p>QR Code e Pix copia e cola no valor exato do pedido, na sua chave. <strong>Sem repasse e sem espera.</strong></p>
                  </div>
                </li>
                <li>
                  <span className="rest-feature-icon"><Pizza size={28} color="#ae4006" /></span>
                  <div>
                    <h3>Pizzas, tamanhos e adicionais</h3>
                    <p>Tamanhos, sabores, bordas e ingredientes extras com preço. O cliente monta do jeito dele.</p>
                  </div>
                </li>
                <li>
                  <span className="rest-feature-icon"><Bike size={28} color="#ae4006" /></span>
                  <div>
                    <h3>Entrega, retirada e pagamento</h3>
                    <p>Você escolhe se oferece entrega, retirada ou os dois, e quais formas de pagamento aceita.</p>
                  </div>
                </li>
                <li>
                  <span className="rest-feature-icon"><FeatureRegionIcon /></span>
                  <div>
                    <h3>Encontrado na sua cidade</h3>
                    <p>Sua loja aparece para quem busca onde comer no seu estado e na sua cidade, além do link que você divulga.</p>
                  </div>
                </li>
              </ul>
              <a className="rest-primary-pill" href="/painel?cadastro=1">Quero essas vantagens grátis <ArrowRight size={18} /></a>
              <p className="rest-niche-links">
                Veja como fica no seu tipo de negócio:{' '}
                {NICHES.map((n, i) => (
                  <span key={n.slug}>
                    <a href={nichePath(n.slug)}>{n.label}</a>
                    {i < NICHES.length - 1 ? ' · ' : ''}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </section>

        <section id="comissao" className="hl-section hl-pitch" aria-labelledby="comissao-heading">
          <div className="hl-inner hl-pitch-grid">
            <div className="hl-pitch-copy">
              <p className="hl-eyebrow">Faça as contas</p>
              <h2 id="comissao-heading" className="hl-title">Quanto o aplicativo de delivery leva de você todo mês?</h2>
              <p className="hl-lead">
                Comissão parece pouco em um pedido, mas some com o lucro no fim do mês. Coloque na calculadora o seu número de pedidos, o
                ticket médio e a taxa do seu contrato e veja o valor que <strong>poderia continuar no seu caixa</strong>.
              </p>
              <p className="hl-lead">
                No FOODDF a conta é simples: <strong>0% de comissão</strong>, em qualquer plano. O cliente paga o pedido direto para você e
                o contato dele fica com o seu restaurante, não com a plataforma.
              </p>
            </div>
            <CommissionCalculator />
          </div>
          <div className="hl-inner rest-compare-block">
            <ComparisonTable />
          </div>
        </section>

        {/* Seção 3: Cadastro fácil, em três passos */}
        <section id="como-funciona" className="rest-steps-band" aria-labelledby="passos-heading">
          <div className="rest-container">
            <div className="rest-centered-title-wrap">
              <h2 id="passos-heading" className="rest-display-heading rest-steps-heading">
                <span>Seu cardápio no ar em 3 passos</span>
                <SparkBurst />
              </h2>
            </div>

            <ol className="rest-three-steps">
              <li className="rest-step-item">
                <div className="rest-step-badge">
                  <StepStoreIcon />
                </div>
                <div className="rest-step-copy">
                  <h3>Crie sua conta grátis</h3>
                  <p>Nome da loja, WhatsApp e endereço. Leva poucos minutos.</p>
                </div>
              </li>

              <li className="rest-step-arrow" aria-hidden="true">
                <ChevronRight size={24} strokeWidth={2.5} />
              </li>

              <li className="rest-step-item">
                <div className="rest-step-badge">
                  <StepMenuBoardIcon />
                </div>
                <div className="rest-step-copy">
                  <h3>Monte seu cardápio</h3>
                  <p>Pratos, fotos, preços, categorias, adicionais e pizzas.</p>
                </div>
              </li>

              <li className="rest-step-arrow" aria-hidden="true">
                <ChevronRight size={24} strokeWidth={2.5} />
              </li>

              <li className="rest-step-item">
                <div className="rest-step-badge">
                  <StepPublishRegionIcon />
                </div>
                <div className="rest-step-copy">
                  <h3>Divulgue e receba pedidos</h3>
                  <p>Publique na sua cidade, compartilhe o link e receba os pedidos no WhatsApp.</p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section id="salao" className="rest-profit rest-container" aria-labelledby="salao-heading">
          <span className="rest-profit-kicker">Novo: salão e cozinha</span>
          <h2 id="salao-heading">Do salão à cozinha sem comanda de papel</h2>
          <p className="rest-profit-lead">
            Garçom com o pedido no celular, cozinha com tudo na tela e mesa fechada em segundos. Cada pessoa vê só o que precisa: o garçom,
            as mesas dele; a cozinha, os pratos sem valores. E você acompanha tudo pelo painel.
          </p>
          <div className="rest-profit-grid">
            <article>
              <span aria-hidden="true"><ConciergeBell size={24} /></span>
              <h3>Painel do garçom no celular</h3>
              <p>
                O garçom abre a mesa, lança os itens do cardápio com observações e envia para a cozinha com um toque. Na hora de fechar, mostra
                o total, divide a conta, calcula o troco e registra cartão, dinheiro ou Pix na maquininha.
              </p>
              <ul>
                <li>Entrada com código próprio, sem senha para decorar</li>
                <li>Aviso com som e vibração quando o prato fica pronto</li>
                <li>Mesa em limpeza até o garçom liberar</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
            <article>
              <span aria-hidden="true"><ChefHat size={24} /></span>
              <h3>Cozinha organizada por ordem de chegada</h3>
              <p>
                Pedidos das mesas e do delivery chegam numa tela única, no tablet, no computador ou na TV, com o número da mesa ou
                &ldquo;Delivery&rdquo; em destaque. A cozinha toca em Preparar e Pronto, e quem precisa é avisado na hora.
              </p>
              <ul>
                <li>Acesso com código de 5 números, só no seu restaurante</li>
                <li>Cor de alerta quando o pedido passa do tempo</li>
                <li>A cozinha não vê valores nem dados de clientes</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
            <article>
              <span aria-hidden="true"><Trophy size={24} /></span>
              <h3>Vendas e ranking da equipe</h3>
              <p>
                Saiba quanto cada garçom vendeu, por mesa e por produto, com data e hora. Veja os atendimentos do dia, da semana e do mês e
                o top 3 da equipe para premiar quem mais vende.
              </p>
              <ul>
                <li>Garçom fixo ou temporário, com acesso só no dia de trabalho</li>
                <li>Exportação para planilha</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
            <article>
              <span aria-hidden="true"><Armchair size={24} /></span>
              <h3>Mesas e reservas no mesmo mapa</h3>
              <p>
                Veja quais mesas estão livres, ocupadas ou em limpeza, quem está atendendo e quanto cada uma já consumiu. As reservas feitas
                pelo cardápio entram no mesmo mapa, e o financeiro soma salão e delivery.
              </p>
              <ul>
                <li>Transferência de mesa entre garçons</li>
                <li>Vendas do salão por forma de pagamento</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
          </div>
        </section>

        <section id="lucro" className="rest-profit rest-container" aria-labelledby="lucro-heading">
          <span className="rest-profit-kicker">Novo no painel</span>
          <h2 id="lucro-heading">Pare de vender no escuro: saiba quanto cada pedido realmente coloca no seu bolso</h2>
          <p className="rest-profit-lead">
            Muito restaurante fatura bem e mesmo assim fecha o mês no aperto, porque não sabe o custo real de cada prato. No FOODDF, você
            descobre o lucro de verdade, ajusta o preço com segurança e ainda recebe reservas e seguidores, tudo no mesmo painel.
          </p>
          <div className="rest-profit-grid">
            <article>
              <span aria-hidden="true"><Calculator size={24} /></span>
              <h3>Custo e preço sugerido em segundos</h3>
              <p>
                Informe quanto paga em cada ingrediente, embalagem, energia, gás e mão de obra. O painel soma tudo, mostra o custo por unidade e
                sugere o preço ideal para a margem que você quer.
              </p>
              <ul>
                <li>Calculadora pronta de energia, gás e hora de trabalho</li>
                <li>Margem real de cada produto em verde, amarelo ou vermelho</li>
                <li>Custos privados: só você vê, o cliente nunca</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
            <article>
              <span aria-hidden="true"><TrendingUp size={24} /></span>
              <h3>Financeiro com o lucro líquido de verdade</h3>
              <p>
                Veja todas as vendas com faturamento, custo, lucro líquido e margem. Filtre por período, categoria ou produto e descubra o que dá
                mais dinheiro e o que está te dando prejuízo.
              </p>
              <ul>
                <li>Indicadores de faturamento, ticket médio e margem</li>
                <li>Gráficos diários e ranking por produto e categoria</li>
                <li>Aviso automático de produto sem custo cadastrado</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
            <article>
              <span aria-hidden="true"><CalendarCheck size={24} /></span>
              <h3>Reservas online direto do cardápio</h3>
              <p>
                O cliente escolhe dia, horário e quantidade de pessoas sem precisar ligar. Você confirma pelo painel e envia a confirmação pelo
                WhatsApp com um clique: menos mesas vazias e menos furos.
              </p>
              <ul>
                <li>Horários gerados a partir do seu funcionamento</li>
                <li>Mensagem de confirmação personalizada</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
            <article>
              <span aria-hidden="true"><Share2 size={24} /></span>
              <h3>Suas redes sociais no cardápio</h3>
              <p>
                Instagram, Facebook e TikTok aparecem em destaque para quem abre o seu cardápio. Cada visita vira uma chance de ganhar um seguidor
                que volta a pedir.
              </p>
              <ul>
                <li>Links com os ícones oficiais, no celular e no computador</li>
                <li>Mais seguidores sem pagar anúncio</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
            <article className="is-wide is-whatsapp">
              <span aria-hidden="true"><WhatsAppLogo size={26} /></span>
              <h3>Converse com o cliente pelo WhatsApp interno do cardápio</h3>
              <p>
                Um balão de chat fica no canto do seu cardápio. É um WhatsApp interno do site: o cliente tira dúvidas na hora e você responde
                tudo pelo menu WhatsApp do painel, com aviso de mensagem nova e respostas rápidas, sem misturar com o seu aplicativo.
              </p>
              <ul>
                <li>Conversa em tempo real, só texto, no celular e no computador</li>
                <li>Número do cliente salvo para abrir no seu WhatsApp quando quiser</li>
                <li>Apague contatos quando a conversa terminar</li>
                <li>Exclusivo do plano Ilimitado</li>
              </ul>
            </article>
          </div>
          <div className="rest-profit-proof">
            <div>
              <strong>Exemplo real do painel</strong>
              <p>Hambúrguer com custo de R$ 16,40 vendido a R$ 34,90 deixa R$ 18,50 de lucro, com 53% de margem. Você vê isso antes de vender.</p>
            </div>
            <a className="rest-primary-pill" href="/painel?cadastro=1">
              Quero saber meu lucro real <ArrowRight size={18} />
            </a>
          </div>
        </section>

        {/* Seção 4 + 5: Painel do Estabelecimento & Perguntas Frequentes */}
        <div className="rest-middle-zone">
          <div className="rest-container">
            <section className="rest-panel-card" aria-labelledby="acompanhe-heading">
              <div className="rest-panel-art">
                <LaptopStoreIllustration />
              </div>
              <div className="rest-panel-text">
                <h2 id="acompanhe-heading" className="rest-display-heading">
                  Um painel para tocar delivery e salão sem planilha
                </h2>
                <p>
                  Altere pratos, fotos e preços em segundos e pause um item que acabou. No horário de pico, filtre os pedidos pendentes e
                  compartilhe o andamento com o cliente pelo WhatsApp. Depois do turno, compare as visitas ao cardápio com os cliques no
                  WhatsApp e os pedidos para saber o que destacar amanhã.
                </p>
              </div>
            </section>

            <section id="planos" className="rest-plans-section" aria-labelledby="planos-heading">
              <p className="hl-eyebrow hl-center">Planos e preços</p>
              <h2 id="planos-heading" className="hl-title hl-center">Planos do cardápio digital: comece grátis</h2>
              <p className="hl-lead hl-center">
                Todos os planos têm 0% de comissão sobre pedidos.
              </p>
              <div className="rest-trial-callout">
                <span aria-hidden="true"><Gift size={24} /></span>
                <div>
                  <strong>Aqui você testa antes de pagar</strong>
                  <p>Muitos sistemas cobram antes de você conhecer. No FOODDF o cadastro é grátis, sem cartão: coloque o cardápio no ar e veja os pedidos chegando.</p>
                </div>
                <a className="rest-primary-pill" href="/painel?cadastro=1">Cadastrar grátis agora <ArrowRight size={18} /></a>
              </div>
              <PlansGrid />
              <p className="rest-services-note">
                <strong>Sem tempo para montar?</strong> Serviços opcionais:{' '}
                {MASTER_SERVICE_OPTIONS.map(service => service.label).join(' · ')}.
              </p>
            </section>
            <section className="rest-faq-section" aria-labelledby="faq-heading">
              <h2 id="faq-heading" className="rest-display-heading rest-faq-heading">
                <span>Perguntas frequentes</span>
                <SparkBurst />
              </h2>

              <div className="rest-faq-grid">
                {FAQ_LIST.map(item => (
                  <article key={item.question} className="rest-faq-card">
                    <h3>{item.question}</h3>
                    <p>{item.answer}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* Seção 6: CTA Final R$ 0 */}
        <section className="rest-bottom-cta" aria-labelledby="cta-zero-heading">
          <div className="rest-container">
            <h2 id="cta-zero-heading" className="rest-zero-title">
              Seu cardápio no ar por <span>R$ 0.</span>
            </h2>
            <p className="rest-zero-lead">
              Enquanto outros cobram antes de você testar, aqui o cadastro é grátis. Cadastre os pratos que mais vendem, divulgue o link hoje e
              receba o próximo pedido direto no seu WhatsApp. Sem comissão, sem cartão e sem intermediário no seu dinheiro.
            </p>
            <a className="rest-primary-pill rest-bottom-pill" href="/painel?cadastro=1">
              <span>Criar meu cardápio grátis</span>
              <ArrowRight size={20} strokeWidth={2.5} />
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
