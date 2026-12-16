import type { Metadata } from 'next';
import RestaurantCatalog from '@/components/restaurant-catalog';
import { getRestaurants, hasPublishedRestaurants } from '@/lib/server/catalog';
import { ogDefaults, twitterDefaults, indexableRobots, siteOrigin } from '@/lib/seo';

export const dynamic = 'force-dynamic';

type Props = {
  searchParams: Promise<{ uf?: string; cidade?: string; ordem?: string; q?: string; categoria?: string }>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [query, hasRestaurants] = await Promise.all([searchParams, hasPublishedRestaurants()]);
  const uf = query.uf?.toUpperCase();
  const cidade = query.cidade?.trim();

  let title = 'Buscar restaurantes e cardápios digitais';
  let description = 'Encontre restaurantes por estado e cidade. Filtre por avaliação, explore cardápios atualizados e combine seu pedido direto pelo WhatsApp com o restaurante.';

  if (cidade && uf) {
    title = `Restaurantes em ${cidade}, ${uf} — Cardápios Digitais`;
    description = `Explore os restaurantes disponíveis em ${cidade} (${uf}). Peça direto pelo WhatsApp combinando prazos e entrega com o estabelecimento no FOODDF.`;
  } else if (uf) {
    title = `Restaurantes em ${uf} — Cardápios Digitais`;
    description = `Restaurantes cadastrados no estado ${uf}. Conheça os cardápios digitais e combine seu pedido direto pelo WhatsApp.`;
  }

  return {
    title,
    description,
    keywords: [
      'restaurantes em Brasília',
      'busca de restaurantes',
      'cardápio digital',
      'pedir comida pelo WhatsApp',
      'delivery em Brasília',
      'pedidos pelo WhatsApp',
      'FOODDF',
    ],
    alternates: { canonical: '/buscas' },
    // Sem restaurante real publicado a busca fica vazia: fora do Google até ter conteúdo.
    robots: hasRestaurants ? indexableRobots : { index: false, follow: true },
    openGraph: ogDefaults('/buscas', title, description),
    twitter: twitterDefaults,
  };
}

export default async function BuscasPage({ searchParams }: Props) {
  const query = await searchParams;
  const initialUf = query.uf?.toUpperCase() || 'DF';
  const initialCity = query.cidade?.trim() || 'Brasília';

  // Carrega todos os restaurantes cadastrados com avaliações dinâmicas
  const result = await getRestaurants().catch(() => ({ restaurants: [], mode: 'demo' as const }));

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Buscas de Restaurantes', item: `${siteOrigin}/buscas` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') }}
      />
      <RestaurantCatalog
        initialRestaurants={result.restaurants}
        initialUf={initialUf}
        initialCity={initialCity}
        initialQuery={query.q?.trim() || ''}
        initialCategory={query.categoria?.trim() || ''}
      />
    </>
  );
}
