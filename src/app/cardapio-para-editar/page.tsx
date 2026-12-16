import type { Metadata } from 'next';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import SiteFooter from '@/components/footer';
import MenuEditor from '@/components/menu-maker/menu-editor';
import { ogDefaults, twitterDefaults, indexableRobots, siteOrigin } from '@/lib/seo';
import '@/app/institutional.css';
import '@/components/menu-maker/menu-editor.css';
import './cardapio-para-editar.css';

const PATH = '/cardapio-para-editar';
const title = 'Cardápio para Editar Grátis e Imprimir em PDF';
const description =
  'Edite um cardápio grátis online, sem cadastro: escolha o modelo, digite pratos e preços e imprima ou salve em PDF. Com QR Code para o seu cardápio digital.';

export const metadata: Metadata = {
  title: { absolute: `${title} | FOODDF` },
  description,
  keywords: ['cardápio para editar', 'cardápio para editar grátis', 'cardápio em branco para editar', 'modelo de cardápio', 'cardápio para imprimir grátis', 'criar cardápio online grátis', 'cardápio em PDF'],
  alternates: { canonical: PATH },
  robots: indexableRobots,
  openGraph: ogDefaults(PATH, title, description),
  twitter: twitterDefaults,
};

const FAQ = [
  {
    question: 'O editor de cardápio é grátis mesmo?',
    answer: 'Sim. Você edita, imprime e salva em PDF quantas vezes quiser, sem cadastro e sem marca d’água. O cardápio fica salvo no seu navegador para você continuar depois.',
  },
  {
    question: 'Como salvar o cardápio em PDF?',
    answer: 'Clique em “Imprimir ou salvar em PDF” e, na janela de impressão, escolha “Salvar como PDF” no campo de destino. O arquivo sai em tamanho A4, pronto para a gráfica ou para mandar pelo WhatsApp.',
  },
  {
    question: 'Tem cardápio em branco para editar?',
    answer: 'Tem. Clique em “Começar em branco” para apagar o exemplo e montar o seu do zero, com as categorias e os pratos que quiser. Para voltar ao modelo preenchido, use “Usar exemplo”.',
  },
  {
    question: 'Como colocar QR Code no cardápio?',
    answer: 'Cole o link do seu cardápio digital no campo “Link do cardápio digital”. O QR Code aparece no rodapé da folha e o cliente abre o cardápio com a câmera do celular.',
  },
  {
    question: 'Qual a diferença para o cardápio digital do FOODDF?',
    answer: 'O cardápio impresso mostra os pratos. O cardápio digital do FOODDF também recebe o pedido: o cliente escolhe os itens e adicionais e envia o pedido pronto para o seu WhatsApp, com Pix direto na sua conta e 0% de comissão. Até 10 itens é grátis.',
  },
];

const schema = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': `${siteOrigin}${PATH}#app`,
    name: 'Editor de cardápio para imprimir FOODDF',
    url: `${siteOrigin}${PATH}`,
    description,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Qualquer navegador',
    inLanguage: 'pt-BR',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    publisher: { '@id': `${siteOrigin}/#organization` },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(item => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
  },
  {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Cardápio para editar', item: `${siteOrigin}${PATH}` },
    ],
  },
];

export default function CardapioParaEditarPage() {
  return (
    <div className="institutional-wrapper">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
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

      <main className="cpe-main">
        <nav className="institutional-breadcrumbs" aria-label="Navegação estrutural">
          <a href="/">Início</a>
          <span>›</span>
          <span>Cardápio para editar</span>
        </nav>
        <p className="institutional-kicker">FERRAMENTA GRÁTIS · SEM CADASTRO</p>
        <h1 className="institutional-title">Cardápio para editar grátis e imprimir em minutos</h1>
        <p className="institutional-lead cpe-lead">
          Escolha um modelo, digite os pratos e os preços e imprima ou salve em PDF. Sem cadastro, sem marca d&rsquo;água e com QR Code
          para o seu cardápio digital.
        </p>

        <MenuEditor />

        <div className="institutional-content cpe-content">
          <h2>Como fazer seu cardápio em 4 passos</h2>
          <ol>
            <li><strong>Preencha o restaurante:</strong> nome, uma frase de apresentação e o contato com horário, que vai para o rodapé.</li>
            <li><strong>Monte as categorias:</strong> lanches, pizzas, pratos, bebidas e sobremesas, na ordem em que o cliente escolhe.</li>
            <li><strong>Escolha o visual:</strong> clássico, vinho, moderno ou quadro-negro, em uma ou duas colunas.</li>
            <li><strong>Imprima ou salve em PDF:</strong> a folha sai em A4, pronta para a gráfica, para a mesa ou para a sacola do delivery.</li>
          </ol>

          <h2>Dicas para o cardápio vender mais</h2>
          <ul>
            <li><strong>Comece pelos mais vendidos.</strong> O primeiro item de cada categoria é o que mais recebe atenção.</li>
            <li><strong>Descrição curta e concreta.</strong> Ingredientes principais e tamanho da porção em uma linha.</li>
            <li><strong>Preço sem “R$ 0,99” quebrado.</strong> Valores redondos ou terminados em 90 são mais fáceis de ler.</li>
            <li><strong>QR Code no rodapé.</strong> Quem prefere pedir pelo celular vê as fotos e manda o pedido pelo WhatsApp.</li>
          </ul>
          <p>
            Quer mais detalhes de tamanho, fonte e impressão? Veja o guia{' '}
            <a href="/guias/cardapio-para-imprimir-gratis">cardápio para imprimir grátis</a>.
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
            <h2>Seu cardápio também pode receber pedidos</h2>
            <p>Transforme esse cardápio em um link com fotos e pedido pronto no seu WhatsApp, com Pix direto na sua conta e 0% de comissão. Até 10 itens grátis.</p>
            <a href="/painel?cadastro=1" className="cpe-cta">
              Criar meu cardápio digital grátis <ArrowRight size={18} />
            </a>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
