import type { Metadata } from 'next';
import Image from 'next/image';
import { Download } from 'lucide-react';
import SiteFooter from '@/components/footer';
import { siteOrigin, ogDefaults, twitterDefaults, indexableRobots } from '@/lib/seo';
import { getMarketIndex, indexIsPublic, type MarketIndex, type PriceStat } from '@/lib/server/market-index';
import '@/app/institutional.css';

export const dynamic = 'force-dynamic';

const path = '/indice';
const title = 'Índice FOODDF: preços e tendências do delivery local';
const description =
  'Dados próprios, agregados e anonimizados do FOODDF: preço médio do hambúrguer, preço da pizza grande por região e categorias mais procuradas nos cardápios digitais.';

export async function generateMetadata(): Promise<Metadata> {
  const index = await getMarketIndex();
  return {
    title,
    description,
    alternates: { canonical: path },
    // Fica fora do Google enquanto a maior parte dos indicadores ainda estiver em coleta.
    robots: indexIsPublic(index) ? indexableRobots : { index: false, follow: true },
    openGraph: ogDefaults(path, title, description),
    twitter: twitterDefaults,
  };
}

const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateBr = (value: string) => new Date(value).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

function Collecting({ min, what }: { min: number; what: string }) {
  return (
    <div className="institutional-highlight-box">
      <p>
        <strong>Em coleta.</strong> Este indicador aparece quando houver pelo menos {min} restaurantes reais com {what}. Assim nenhum
        estabelecimento pode ser identificado pelos números.
      </p>
    </div>
  );
}

function PriceTable({ rows, place }: { rows: PriceStat[]; place: (row: PriceStat) => string }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table>
        <thead>
          <tr><th>Região</th><th>Mediana</th><th>Média</th><th>Faixa típica</th><th>Restaurantes</th></tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={`${row.uf}-${row.cidade || 'todas'}`}>
              <td>{place(row)}</td>
              <td><strong>{money(row.mediana)}</strong></td>
              <td>{money(row.media)}</td>
              <td>{money(row.faixa_de)} a {money(row.faixa_ate)}</td>
              <td>{row.restaurantes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function datasetSchema(index: MarketIndex | null) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'Índice FOODDF',
    description,
    url: `${siteOrigin}${path}`,
    inLanguage: 'pt-BR',
    isAccessibleForFree: true,
    creator: { '@id': `${siteOrigin}/#organization` },
    spatialCoverage: { '@type': 'Place', name: 'Brasil' },
    ...(index ? { dateModified: index.gerado_em } : {}),
    measurementTechnique: 'Mediana por restaurante e depois estatística entre restaurantes; mínimo de restaurantes por indicador.',
    variableMeasured: ['Preço do hambúrguer', 'Preço da pizza grande', 'Participação das categorias nas visitas'],
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${siteOrigin}/indice/dados.csv` },
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${siteOrigin}/indice/dados.json` },
    ],
  };
}

export default async function IndicePage() {
  const index = await getMarketIndex();
  const min = index?.minimo_restaurantes ?? 5;
  const pizzaByState = index?.pizza_grande.filter(row => !row.cidade) ?? [];
  const pizzaByCity = index?.pizza_grande.filter(row => row.cidade) ?? [];
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Índice FOODDF' },
    ],
  };

  return (
    <div className="institutional-wrapper">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbSchema, datasetSchema(index)]).replace(/</g, '\\u003c') }}
      />
      <header className="institutional-header">
        <div className="institutional-header-inner">
          <a href="/" className="institutional-brand" aria-label="FOODDF, início"><Image src="/images/home/fooddf-logo-hd.webp" alt="FOODDF" width={156} height={42} quality={95} preload className="brand-logo-img" /></a>
          <nav className="institutional-nav">
            <a href="/buscas">Restaurantes</a>
            <a href="/para-restaurantes">Para restaurantes</a>
            <a href="/buscas" className="institutional-cta">Pedir Agora</a>
          </nav>
        </div>
      </header>

      <main className="institutional-main">
        <nav className="institutional-breadcrumbs" aria-label="Navegação estrutural">
          <a href="/">Início</a>
          <span>›</span>
          <span>Índice FOODDF</span>
        </nav>

        <p className="institutional-kicker">DADOS ABERTOS</p>
        <h1 className="institutional-title">Índice FOODDF</h1>
        <p className="institutional-lead">
          Quanto custa um hambúrguer no DF? E a pizza grande em cada região? Reunimos os cardápios publicados no FOODDF em indicadores
          agregados e anonimizados, para jornalistas, empresários, pesquisadores e quem gosta de comer bem.
        </p>

        <div className="institutional-content">
          {index ? (
            <p>
              Atualizado em {dateBr(index.gerado_em)}, com base em {index.restaurantes_ativos}{' '}
              {index.restaurantes_ativos === 1 ? 'restaurante real publicado' : 'restaurantes reais publicados'}.
            </p>
          ) : (
            <p>Os indicadores estão temporariamente indisponíveis. Tente novamente em alguns minutos.</p>
          )}

          <h2>Preço do hambúrguer</h2>
          <p>Preço de cardápio dos hambúrgueres individuais, sem combos, acompanhamentos ou adicionais.</p>
          {index?.hamburguer.length ? <PriceTable rows={index.hamburguer} place={row => row.uf} /> : <Collecting min={min} what="hambúrgueres no cardápio" />}

          <h2>Preço da pizza grande por região</h2>
          <p>Preço da pizza inteira no tamanho grande (8 pedaços), comparando sempre o mesmo tamanho.</p>
          {pizzaByState.length || pizzaByCity.length ? (
            <PriceTable rows={[...pizzaByState, ...pizzaByCity]} place={row => (row.cidade ? `${row.cidade} (${row.uf})` : `${row.uf}, todas as regiões`)} />
          ) : (
            <Collecting min={min} what="pizza grande no cardápio" />
          )}

          <h2>Categorias mais procuradas</h2>
          {index?.categorias.itens.length ? (
            <>
              <p>
                Participação de cada tipo de cozinha nas visitas aos cardápios de {dateBr(index.categorias.periodo_de)} a{' '}
                {dateBr(index.categorias.periodo_ate)}.
              </p>
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead><tr><th>Categoria</th><th>Participação nas visitas</th><th>Restaurantes</th></tr></thead>
                  <tbody>
                    {index.categorias.itens.map(item => (
                      <tr key={item.categoria}>
                        <td>{item.categoria}</td>
                        <td><strong>{item.participacao.toLocaleString('pt-BR')}%</strong></td>
                        <td>{item.restaurantes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <Collecting min={min} what="visitas na mesma categoria nos últimos 30 dias" />
          )}

          <h2>Baixar os dados</h2>
          <p>
            <a href="/indice/dados.csv" download><Download size={16} style={{ verticalAlign: '-3px' }} /> Planilha (CSV)</a>
            {' · '}
            <a href="/indice/dados.json"><Download size={16} style={{ verticalAlign: '-3px' }} /> JSON</a>
            {' · '}
            Ferramenta <code>consultar_indice</code> no servidor MCP em <code>{siteOrigin}/mcp</code>
          </p>

          <h2>Metodologia</h2>
          <ul>
            <li><strong>Fonte:</strong> preços de cardápios publicados e ativos no FOODDF, que já são públicos, e visitas às páginas dos cardápios. Restaurantes de demonstração ficam de fora.</li>
            <li><strong>Cada restaurante pesa igual:</strong> primeiro calculamos a mediana de cada restaurante e só depois a estatística entre restaurantes. Uma loja com cardápio grande não distorce o resultado.</li>
            <li><strong>Mínimo de {min} restaurantes</strong> por número publicado. Nas categorias, nenhum restaurante pode responder por mais da metade das visitas.</li>
            <li><strong>Faixa típica:</strong> do primeiro ao terceiro quartil, onde está a metade central dos preços.</li>
            <li><strong>Privacidade:</strong> não publicamos nomes de restaurantes, dados de clientes nem dados de pedidos.</li>
            <li><strong>Atualização:</strong> os números são recalculados continuamente, e um retrato de cada mês é guardado para formar a série histórica.</li>
          </ul>

          <h2>Como citar</h2>
          <p>
            Índice FOODDF, {siteOrigin.replace(/^https?:\/\//, '')}/indice{index ? `, dados de ${dateBr(index.gerado_em)}` : ''}. O uso é livre com
            citação da fonte.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
