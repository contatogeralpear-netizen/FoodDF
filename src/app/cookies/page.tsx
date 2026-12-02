import type { Metadata } from 'next';
import Image from 'next/image';
import { Cookie, ShieldCheck, Check } from 'lucide-react';
import SiteFooter from '@/components/footer';
import { CookiePreferencesButton } from '@/components/cookie-consent';
import { siteOrigin, ogDefaults, twitterDefaults, indexableRobots } from '@/lib/seo';
import '@/app/institutional.css';

const title = 'Política de Cookies e Gestão de Preferências';
const description = 'Entenda como o FOODDF utiliza cookies e tecnologias semelhantes para garantir o funcionamento do cardápio digital e da sacola de pedidos.';

export const metadata: Metadata = {
  title,
  description,
  keywords: ['cookies FOODDF', 'política de cookies', 'gestão de privacidade', 'consentimento cookies', 'FOODDF'],
  alternates: { canonical: '/cookies' },
  robots: indexableRobots,
  openGraph: ogDefaults('/cookies', title, description),
  twitter: twitterDefaults,
};

export default function CookiesPage() {
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Cookies' },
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
          <span>Cookies</span>
        </nav>

        <p className="institutional-kicker">TRANSPARÊNCIA E NAVEGAÇÃO</p>
        <h1 className="institutional-title">Política de Cookies</h1>
        <p className="institutional-lead">
          Transparência sobre quais dados são gravados no seu dispositivo enquanto você navega pelos cardápios do FOODDF e como você pode gerenciar suas preferências a qualquer momento.
        </p>

        <div className="institutional-content">
          <h2>1. O que são Cookies?</h2>
          <p>
            Cookies são pequenos arquivos de texto armazenados no seu navegador ou dispositivo quando você acessa uma página na internet. Eles permitem que o site reconheça seu aparelho, lembre suas preferências (como a cidade selecionada ou os itens adicionados na sua sacola) e assegure o correto funcionamento técnico da aplicação.
          </p>

          <h2>2. Categorias de Cookies Utilizados no FOODDF</h2>
          <div className="institutional-card-box">
            <h3>A. Cookies Estritamente Necessários (Sempre Ativos)</h3>
            <p>
              Estes cookies e itens de armazenamento local (localStorage) são essenciais para o funcionamento básico da plataforma. Sem eles, o site não opera corretamente.
            </p>
            <ul>
              <li><strong>Sacola de Pedidos:</strong> Mantém os produtos, quantidades e adicionais selecionados enquanto você navega entre categorias.</li>
              <li><strong>Sessão Administrativa:</strong> Mantém a segurança do login de proprietários de restaurantes no painel administrativo.</li>
              <li><strong>Preferência de Consentimento:</strong> Lembra se você já respondeu ao aviso de cookies para não exibir o banner repetidamente.</li>
            </ul>
          </div>

          <div className="institutional-card-box">
            <h3>B. Cookies de Medição e Desempenho (Analíticos)</h3>
            <p>
              Com o seu consentimento (&ldquo;Aceitar todos&rdquo;), usamos o <strong>Google Analytics 4</strong> para entender quais páginas são mais visitadas e como o site é usado, de forma agregada. O Google Analytics não registra o seu endereço IP completo e está configurado sem sinais de publicidade. Se você escolher &ldquo;Apenas necessários&rdquo;, ele não é carregado. Também é possível bloquear o Google Analytics em todos os sites com o <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">complemento de desativação do Google</a>.
            </p>
          </div>

          <div className="institutional-card-box">
            <h3>C. Cookies de Publicidade (só com o seu consentimento)</h3>
            <p>
              Quando os anúncios do Google AdSense estiverem ativos, o Google e os parceiros dele poderão usar cookies para exibir anúncios com base nas suas visitas a este e a outros sites, medir impressões e evitar fraudes. Esses cookies só são carregados se você escolher &ldquo;Aceitar todos&rdquo;. Você pode desativar a publicidade personalizada nas <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">Configurações de anúncios do Google</a>.
            </p>
            <CookiePreferencesButton />
          </div>

          <h2>3. Como Gerenciar ou Desativar Cookies no seu Navegador</h2>
          <p>
            Você pode configurar seu navegador para recusar todos os cookies ou alertar quando um cookie estiver sendo enviado. Caso opte por desativar cookies estritamente necessários, funções como adicionar pratos à sacola podem não funcionar adequadamente.
          </p>
          <ul>
            <li><strong>Google Chrome:</strong> Configurações › Privacidade e segurança › Cookies de terceiros.</li>
            <li><strong>Mozilla Firefox:</strong> Opções › Privacidade e Segurança › Cookies e dados de sites.</li>
            <li><strong>Apple Safari:</strong> Preferências › Privacidade › Bloquear todos os cookies.</li>
            <li><strong>Microsoft Edge:</strong> Configurações › Cookies e permissões de site.</li>
          </ul>

          <h2>4. Dúvidas</h2>
          <p>
            Se você tiver qualquer dúvida sobre nossa política de cookies ou sobre como tratamos seus dados pessoais, entre em contato através de nossa página de <a href="/contato">Contato</a> ou consulte nossa <a href="/privacidade">Política de Privacidade</a>.
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
