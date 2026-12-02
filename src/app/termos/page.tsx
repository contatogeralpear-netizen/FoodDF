import type { Metadata } from 'next';
import Image from 'next/image';
import { FileText, CheckCircle2 } from 'lucide-react';
import SiteFooter from '@/components/footer';
import { siteOrigin, ogDefaults, twitterDefaults, indexableRobots } from '@/lib/seo';
import '@/app/institutional.css';

const title = 'Termos de Uso e Condições Gerais';
const description = 'Leia os Termos de Uso do FOODDF. Conheça as condições de utilização da plataforma de cardápios digitais para clientes e restaurantes.';

export const metadata: Metadata = {
  title,
  description,
  keywords: ['termos de uso', 'condições gerais FOODDF', 'regras delivery', 'FOODDF'],
  alternates: { canonical: '/termos' },
  robots: indexableRobots,
  openGraph: ogDefaults('/termos', title, description),
  twitter: twitterDefaults,
};

export default function TermosPage() {
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Termos de Uso' },
    ],
  };

  return (
    <div className="institutional-wrapper">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') }}
      />
      <header className="institutional-header">
        <div className="institutional-header-inner">
          <a href="/" className="institutional-brand" aria-label="FOODDF, início"><Image src="/images/home/fooddf-logo-hd.webp" alt="FOODDF" width={156} height={42} quality={95} preload className="brand-logo-img" /></a>
          <nav className="institutional-nav">
            <a href="/buscas">Restaurantes</a>
            <a href="/como-funciona">Como Funciona</a>
            <a href="/buscas" className="institutional-cta">Pedir Agora</a>
          </nav>
        </div>
      </header>

      <main className="institutional-main">
        <nav className="institutional-breadcrumbs" aria-label="Navegação estrutural">
          <a href="/">Início</a>
          <span>›</span>
          <span>Termos de Uso</span>
        </nav>

        <p className="institutional-kicker">CONTRATO E REGRAS DE USO</p>
        <h1 className="institutional-title">Termos de Uso da Plataforma</h1>
        <p className="institutional-lead">
          Bem-vindo ao FOODDF. Ao acessar ou utilizar nossa plataforma web, você concorda com as disposições e diretrizes estipuladas nestes Termos de Uso.
        </p>

        <div className="institutional-content">
          <h2>1. Objeto e Natureza do Serviço</h2>
          <p>
            O <strong>FOODDF</strong> é uma plataforma de software na modalidade SaaS e catálogo online de estabelecimentos gastronômicos. A plataforma disponibiliza tecnologia para que restaurantes publiquem seus cardápios com fotos, descrições, preços e horários, permitindo que consumidores montem suas sacolas e enviem o pedido estruturado diretamente para o WhatsApp do restaurante.
          </p>

          <h2>2. Independência dos Restaurantes e Isenção de Responsabilidade</h2>
          <p>
            O FOODDF <strong>não é</strong> um restaurante, não produz alimentos, não realiza entregas físicas e não atua como instituição de pagamento ou fiador das transações comerciais. Portanto:
          </p>
          <ul>
            <li><strong>Qualidade e Higiene:</strong> O preparo, acondicionamento, prazo de validade, rotulagem e conformidade com normas da Vigilância Sanitária (Anvisa) são de responsabilidade única e exclusiva de cada restaurante cadastrado.</li>
            <li><strong>Preços e Disponibilidade:</strong> Os valores dos produtos e taxas de entrega exibidos são definidos diretamente pelos proprietários dos estabelecimentos.</li>
            <li><strong>Entrega e Logística:</strong> O prazo, a rota e o transporte das refeições são executados pelo restaurante ou por entregadores contratados por ele.</li>
            <li><strong>Pagamentos:</strong> A quitação de pedidos (seja por Pix, dinheiro ou máquina de cartão) é realizada diretamente ao estabelecimento comercial. O FOODDF não recebe, custodia ou processa os pagamentos.</li>
          </ul>

          <h2>3. Plano Gratuito, Planos Pagos e Serviços</h2>
          <p>
            O cadastro do restaurante é <strong>100% grátis</strong> e o cardápio digital com até <strong>10 itens</strong> também, sem taxa de adesão e sem comissão sobre os pedidos. Planos para mais itens e serviços extras são opcionais e pagos.
          </p>
          <ul>
            <li><strong>Planos mensais (mais itens no cardápio):</strong> cobrados todo mês no cartão de crédito pelo Mercado Pago, de forma automática, até o cancelamento. O valor de cada plano aparece no painel antes da contratação.</li>
            <li><strong>Cancelamento:</strong> pode ser feito a qualquer momento no painel, em &ldquo;Serviços e Planos&rdquo;. A cobrança seguinte é interrompida e o cardápio volta ao limite de 10 itens. Os itens que passarem do limite ficam <strong>congelados</strong> (fora do ar, mas não excluídos) e voltam a aparecer se o restaurante contratar um plano com mais itens.</li>
            <li><strong>Serviços avulsos</strong> (criação de imagens, configuração do restaurante e destaque): pagamento único por Pix, cartão ou boleto pelo Mercado Pago. O serviço é liberado depois que o pagamento é confirmado.</li>
            <li><strong>Cupons de desconto:</strong> valem nas condições informadas (validade, itens e limite de uso) e não podem ser trocados por dinheiro.</li>
            <li><strong>Arrependimento e reembolso:</strong> a contratação pode ser desfeita em até 7 dias, conforme o art. 49 do Código de Defesa do Consumidor, quando aplicável. Pedidos de reembolso devem ser enviados para <a href="mailto:contato@fooddf.com.br">contato@fooddf.com.br</a>.</li>
          </ul>
          <p>
            Os dados do cartão são digitados no ambiente do Mercado Pago; o FOODDF não recebe nem guarda esses dados.
          </p>

          <h2>4. Contas Inativas</h2>
          <p>
            Contas de restaurantes <strong>sem acesso ao painel por 6 meses</strong> são excluídas definitivamente, com cardápio, pedidos, imagens, avaliações e histórico. O aviso fica visível no painel. Para manter a conta, basta entrar no painel ao menos uma vez nesse período.
          </p>

          <h2>5. Obrigações dos Usuários (Clientes)</h2>
          <p>
            Ao utilizar o FOODDF para realizar pedidos, o usuário compromete-se a:
          </p>
          <ul>
            <li>Fornecer dados verídicos e atualizados de nome, contato e endereço de entrega;</li>
            <li>Agir com boa-fé, honrando os pedidos encaminhados e confirmados com os restaurantes;</li>
            <li>Não praticar atos de fraude, trotes ou envio de comprovantes falsos de pagamento.</li>
          </ul>

          <h2>6. Propriedade Intelectual</h2>
          <p>
            A marca FOODDF, o logotipo, o código-fonte, o design visual e a arquitetura de software pertencem exclusivamente ao operador da plataforma. É vedada a cópia, engenharia reversa ou reprodução sem autorização prévia por escrito.
          </p>

          <h2>7. Foro e Legislação Aplicável</h2>
          <p>
            Estes Termos são regidos pelas leis da República Federativa do Brasil, em especial o Código de Defesa do Consumidor (Lei nº 8.078/1990) e o Marco Civil da Internet (Lei nº 12.965/2014). Fica eleito o foro da comarca da sede da operadora para dirimir eventuais controvérsias decorrentes deste contrato.
          </p>
          <p style={{ fontSize: '13px', color: '#8c7384', marginTop: '16px' }}>
            Última atualização: 1º de dezembro de 2026.
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
