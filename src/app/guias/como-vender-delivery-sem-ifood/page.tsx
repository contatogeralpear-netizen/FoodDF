import type { Metadata } from 'next';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import SiteFooter from '@/components/footer';
import { ogDefaults, twitterDefaults, indexableRobots } from '@/lib/seo';
import { formatGuideDate, getGuide, guideArticleSchema, guideBreadcrumbSchema } from '@/lib/guides';
import '@/app/institutional.css';

const guide = getGuide('como-vender-delivery-sem-ifood');
const title = guide.seoTitle;
const description = guide.description;
const path = '/guias/como-vender-delivery-sem-ifood';

export const metadata: Metadata = {
  title,
  description,
  keywords: ['como vender delivery sem ifood', 'delivery próprio', 'delivery pelo whatsapp', 'vender sem comissão', 'cardápio digital', 'canal próprio de vendas'],
  alternates: { canonical: path },
  robots: indexableRobots,
  openGraph: ogDefaults(path, title, description),
  twitter: twitterDefaults,
};

const FAQ = [
  {
    question: 'Como fazer para vender delivery sem aplicativo?',
    answer:
      'Monte um cardápio digital com link, receba os pedidos no WhatsApp do restaurante, aceite Pix direto na sua conta e organize a entrega com motoboy próprio ou parceiro. Divulgue o link no Instagram, no Google e em um QR Code no balcão.',
  },
  {
    question: 'Preciso sair do iFood para ter delivery próprio?',
    answer:
      'Não. Muitos restaurantes mantêm o aplicativo para atrair clientes novos e usam o canal próprio para quem já conhece a casa. Com o tempo, os pedidos diretos crescem e a dependência das comissões diminui.',
  },
  {
    question: 'É permitido fazer delivery de comida feita em casa?',
    answer:
      'Depende das regras do seu município. Em geral é preciso ter registro da atividade (o MEI atende muitos casos), alvará de funcionamento e seguir as normas da vigilância sanitária. Consulte a prefeitura antes de começar.',
  },
  {
    question: 'Quanto custa ter um cardápio digital próprio?',
    answer:
      'No FOODDF o cardápio com até 10 itens é grátis e não há comissão por pedido. Para mais itens existem planos mensais opcionais a partir de R$ 19,90.',
  },
] as const;

export default function GuiaVenderSemIfoodPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(item => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };

  return (
    <div className="institutional-wrapper">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([guideArticleSchema(guide), faqSchema, guideBreadcrumbSchema(guide)]).replace(/</g, '\\u003c') }}
      />
      <header className="institutional-header">
        <div className="institutional-header-inner">
          <a href="/" className="institutional-brand" aria-label="FOODDF, início">
            <Image src="/images/home/fooddf-logo-hd.webp" alt="FOODDF" width={156} height={42} quality={95} preload className="brand-logo-img" />
          </a>
          <nav className="institutional-nav">
            <a href="/guias">Guias</a>
            <a href="/painel">Entrar no Painel</a>
            <a href="/painel?cadastro=1" className="institutional-cta">Cadastrar Grátis</a>
          </nav>
        </div>
      </header>

      <main className="institutional-main">
        <nav className="institutional-breadcrumbs" aria-label="Navegação estrutural">
          <a href="/">Início</a>
          <span>›</span>
          <a href="/guias">Guias</a>
          <span>›</span>
          <span>Vender delivery sem iFood</span>
        </nav>

        <p className="institutional-kicker">GESTÃO E VENDAS PARA RESTAURANTES</p>
        <h1 className="institutional-title">Como vender delivery sem iFood: monte seu canal próprio no WhatsApp</h1>
        <p className="institutional-lead">
          Aplicativos de entrega ajudam a ser descoberto, mas cobram comissão em cada pedido e ficam com o contato do cliente. Um canal próprio
          (cardápio digital + WhatsApp + Pix) deixa a margem e o relacionamento com o seu restaurante. Veja como montar o seu em uma tarde.
        </p>

        <p className="institutional-byline">
          Por <a href="/sobre">Equipe FOODDF</a> · Publicado em {formatGuideDate(guide.datePublished)} · Atualizado em {formatGuideDate(guide.dateModified)}
        </p>

        <div className="institutional-content">
          <div className="institutional-highlight-box">
            <strong>Resposta rápida:</strong> para vender delivery sem iFood, você precisa de quatro coisas: um cardápio digital com link,
            um WhatsApp para receber os pedidos, uma forma de pagamento direta (Pix) e um plano simples de entrega e divulgação.
          </div>

          <h2>1. Crie um cardápio digital com link próprio</h2>
          <p>
            O cardápio é a sua vitrine. Em vez de mandar foto ou PDF no WhatsApp, use um cardápio online com fotos, preços, adicionais e
            horários. O cliente monta o pedido sozinho, vê o total com a taxa de entrega e envia tudo organizado. Isso reduz erros e o tempo
            de atendimento. Veja como estruturar categorias e adicionais no guia{' '}
            <a href="/guias/como-montar-cardapio-digital-gratis">como montar um cardápio digital grátis</a>.
          </p>

          <h2>2. Receba os pedidos direto no WhatsApp</h2>
          <p>
            O WhatsApp já é o canal que o seu cliente usa todos os dias. Com o FOODDF, o pedido chega na conversa da loja com itens,
            observações, endereço e forma de pagamento. Use mensagens prontas para confirmar o pedido e avisar quando ele sair para entrega.
          </p>

          <h2>3. Receba por Pix direto na sua conta</h2>
          <p>
            No canal próprio o dinheiro não passa por intermediários: o cliente paga por Pix na chave do restaurante, ou em dinheiro e cartão
            na entrega. Combine com o cliente o envio do comprovante e confira o recebimento antes de liberar o pedido. Mais detalhes em{' '}
            <a href="/guias/pagamento-por-pix-direto-ao-restaurante">pagamento por Pix direto ao restaurante</a>.
          </p>

          <h2>4. Organize a entrega</h2>
          <ul>
            <li><strong>Raio de entrega:</strong> comece por bairros próximos, onde o pedido chega quente e a taxa é justa.</li>
            <li><strong>Taxa por região:</strong> defina valores por bairro ou faixa de distância e deixe claro no cardápio.</li>
            <li><strong>Retirada no balcão:</strong> ofereça a opção, ela não tem custo de entrega e agrada quem mora perto.</li>
            <li><strong>Pedido mínimo:</strong> ajuda a cobrir a entrega em pedidos muito pequenos.</li>
          </ul>

          <h2>5. Divulgue o link onde o seu cliente já está</h2>
          <ul>
            <li>Link do cardápio na bio do Instagram e nos destaques.</li>
            <li>Perfil no Google (Google Business Profile) com o link do cardápio e fotos dos pratos.</li>
            <li>QR Code no balcão, nas mesas e nas embalagens dos pedidos do aplicativo, convidando a pedir direto na próxima vez.</li>
            <li>Lista de transmissão no WhatsApp com o prato do dia e promoções.</li>
          </ul>

          <h2>6. Fidelize quem já comprou</h2>
          <p>
            A maior vantagem do canal próprio é falar de novo com quem já pediu. Peça a avaliação depois da entrega, crie um combo exclusivo
            para pedidos diretos e lembre os clientes nos dias de maior movimento. Cada cliente que volta pelo seu link é um pedido sem
            comissão.
          </p>

          <div className="institutional-faq-block">
            <h2>Perguntas frequentes</h2>
            {FAQ.map(item => (
              <div key={item.question} className="institutional-faq-item">
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </div>
            ))}
          </div>

          <div className="institutional-cta-banner">
            <h2>Monte seu canal próprio agora</h2>
            <p>Crie o cardápio do seu restaurante com até 10 itens grátis e receba os pedidos no seu WhatsApp, sem comissão.</p>
            <a
              href="/painel?cadastro=1"
              className="button primary"
              style={{ background: '#cc4400', color: '#fff', border: 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: 800, textDecoration: 'none' }}
            >
              Criar meu cardápio grátis <ArrowRight size={18} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: 6 }} />
            </a>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
