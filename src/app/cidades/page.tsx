import type { Metadata } from 'next';
import Image from 'next/image';
import { states } from '@/lib/domain';
import { allMunicipalities, statePath } from '@/lib/locations';
import { ogDefaults, twitterDefaults, indexableRobots, siteOrigin } from '@/lib/seo';
import { hasPublishedRestaurants } from '@/lib/server/catalog';

// Revalida a cada hora para a página voltar ao Google assim que o primeiro restaurante real for publicado.
export const revalidate = 3600;

const title = 'Restaurantes por cidade e estado do Brasil';
const description = 'Explore as cidades brasileiras por estado e descubra onde encontrar restaurantes com cardápio digital e pedidos pelo WhatsApp no FOODDF.';

export async function generateMetadata(): Promise<Metadata> {
  const hasRestaurants = await hasPublishedRestaurants();
  return {
    title,
    description,
    keywords: ['restaurantes por cidade', 'cidades do Brasil', 'cardápio digital', 'delivery por estado', 'FOODDF'],
    alternates: { canonical: '/cidades' },
    // Sem restaurante real publicado a lista de cidades é só um índice vazio: fora do Google até ter conteúdo.
    robots: hasRestaurants ? indexableRobots : { index: false, follow: true },
    openGraph: ogDefaults('/cidades', title, description),
    twitter: twitterDefaults,
  };
}

export default function Cities() {
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Cidades e estados' },
    ],
  };

  return (
    <main className="location-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') }}
      />
      <nav className="location-nav">
        <a className="location-brand" href="/" aria-label="FOODDF, início">
          <Image src="/images/home/fooddf-logo-hd.webp" alt="FOODDF" width={164} height={44} quality={95} preload className="brand-logo-img" />
        </a>
        <a href="/pararestaurantes">Cadastrar meu restaurante</a>
      </nav>
      <section className="location-content">
        <p>ENCONTRE SUA REGIÃO</p>
        <h1>Cidades e estados do Brasil</h1>
        <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--muted)', marginTop: '6px', marginBottom: '16px' }}>
          Encontre restaurantes e cardápios digitais organizados por estado
        </h2>
        <p>Escolha um estado para explorar suas cidades. Os estabelecimentos disponíveis aparecem nas páginas de suas respectivas localidades.</p>
        <div className="location-grid">
          {states.map(([uf, name]) => (
            <a className="location-card" key={uf} href={statePath(uf)}>
              <span>{name}</span>
              <small>{allMunicipalities.filter(city => city.state === uf).length} {uf === 'DF' ? 'localidades' : 'municípios'}</small>
            </a>
          ))}
        </div>
      </section>
      <footer className="location-footer">
        <a href="/">Voltar ao FOODDF</a>
        <a href="/pararestaurantes">Para restaurantes</a>
      </footer>
    </main>
  );
}
