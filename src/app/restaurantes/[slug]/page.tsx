import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import FoodApp from '@/components/food-app';
import { restaurantPath } from '@/lib/domain';
import { getCatalog, RestaurantNotFoundError } from '@/lib/server/catalog';
import { indexableRobots, ogDefaults, twitterDefaults, siteOrigin } from '@/lib/seo';

export const dynamic = 'force-dynamic';

type RestaurantPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const loadCatalog = cache(getCatalog);

// Dias do painel (pt-BR) → schema.org/DayOfWeek
const SCHEMA_DAY: Record<string, string> = {
  Segunda: 'Monday', 'Terça': 'Tuesday', Quarta: 'Wednesday', Quinta: 'Thursday', Sexta: 'Friday', 'Sábado': 'Saturday', Domingo: 'Sunday',
};

export async function generateMetadata({ params, searchParams }: RestaurantPageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const orderParam =
    typeof query?.pedido === 'string' && /^FD\d{1,15}$/i.test(query.pedido)
      ? query.pedido.toUpperCase()
      : null;
  try {
    const { restaurant } = await loadCatalog(slug);
    const title = orderParam
      ? `Pedido ${orderParam} • ${restaurant.name} — Acompanhe e Avalie`
      : restaurant.isDemo
        ? `${restaurant.name} — Demonstração Ilustrativa`
        : `Cardápio ${restaurant.name} — ${restaurant.city}/${restaurant.state}`;
    const description = orderParam
      ? `Acompanhe os dados do seu pedido ${orderParam} em ${restaurant.name} e realize sua avaliação do atendimento e da refeição escolhida.`
      : restaurant.isDemo
        ? 'Conheça um cardápio fictício e veja como funciona o FOODDF. Não há cobrança na demonstração.'
        : `Veja o cardápio de ${restaurant.name} em ${restaurant.city}/${restaurant.state}${restaurant.description ? `: ${restaurant.description}` : ''}. Monte o pedido e envie direto pelo WhatsApp do restaurante.`;
    const shareImage1x1 = `${siteOrigin}/api/og/restaurant?slug=${encodeURIComponent(restaurant.slug)}${orderParam ? `&pedido=${encodeURIComponent(orderParam)}` : ''}`;

    return {
      title,
      description,
      keywords: restaurant.isDemo
        ? ['restaurante demonstração', 'cardápio digital', 'FOODDF']
        : [`${restaurant.name}`, `restaurante em ${restaurant.city}`, `cardápio ${restaurant.name}`, `delivery ${restaurant.city}`],
      alternates: { canonical: restaurantPath(restaurant.slug) },
      ...(restaurant.isDemo ? { robots: { index: false, follow: true } } : { robots: indexableRobots }),
      openGraph: {
        ...ogDefaults(restaurantPath(restaurant.slug), title, description),
        images: [
          {
            url: shareImage1x1,
            width: 600,
            height: 600,
            alt: `Logo e cardápio de ${restaurant.name} no FOODDF`,
          },
        ],
      },
      twitter: {
        card: 'summary',
        title,
        description,
        images: [shareImage1x1],
      },
    };
  } catch (error) {
    if (!(error instanceof RestaurantNotFoundError)) throw error;
    return { title: 'Restaurante não encontrado', robots: { index: false, follow: true } };
  }
}

export default async function RestaurantPage({ params }: RestaurantPageProps) {
  const { slug } = await params;
  try {
    const catalog = await loadCatalog(slug);
    if (catalog.restaurant.slug !== slug) permanentRedirect(restaurantPath(catalog.restaurant.slug));

    const schemas = [];
    if (!catalog.restaurant.isDemo) {
      const r = catalog.restaurant;
      const absolute = (src?: string | null) => (src && /^https?:\/\//.test(src) ? src : undefined);
      const openingHoursSpecification = (r.openingHours || [])
        .filter(h => h.enabled && SCHEMA_DAY[h.day] && /^\d{2}:\d{2}$/.test(h.open) && /^\d{2}:\d{2}$/.test(h.close))
        .map(h => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: `https://schema.org/${SCHEMA_DAY[h.day]}`, opens: h.open, closes: h.close }));
      const restaurantSchema = {
        '@context': 'https://schema.org',
        '@type': 'Restaurant',
        '@id': `${siteOrigin}${restaurantPath(r.slug)}#restaurant`,
        name: r.name,
        description: r.description || `Cardápio de ${r.name} em ${r.city}/${r.state}`,
        url: `${siteOrigin}${restaurantPath(r.slug)}`,
        image: absolute(r.cover) || absolute(r.logo),
        logo: absolute(r.logo),
        servesCuisine: r.cuisine || undefined,
        telephone: r.whatsapp ? `+${r.whatsapp.replace(/\D/g, '')}` : undefined,
        acceptsReservations: false,
        priceRange: (() => {
          const prices = catalog.products.map(p => p.price).filter(p => p > 0);
          if (!prices.length) return undefined;
          const brl = (cents: number) => `R$ ${Math.round(cents / 100)}`;
          return `${brl(Math.min(...prices))}–${brl(Math.max(...prices))}`;
        })(),
        paymentAccepted: r.paymentMethods?.length
          ? r.paymentMethods.map(m => (m === 'pix' ? 'Pix' : m === 'cash' ? 'Dinheiro' : 'Cartão')).join(', ')
          : undefined,
        ...(openingHoursSpecification.length ? { openingHoursSpecification } : {}),
        // Avaliações reais de clientes (coletadas pelo FOODDF, plataforma independente do restaurante).
        ...(r.reviewCount && r.rating
          ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(r.rating.toFixed(1)), reviewCount: r.reviewCount, bestRating: 5, worstRating: 1 } }
          : {}),
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'BR',
          addressRegion: catalog.restaurant.state,
          addressLocality: catalog.restaurant.city,
          streetAddress: catalog.restaurant.address,
        },
        hasMenu: {
          '@type': 'Menu',
          name: `Cardápio de ${catalog.restaurant.name}`,
          hasMenuItem: catalog.products.map(p => ({
            '@type': 'MenuItem',
            name: p.name,
            description: p.description,
            image: absolute(p.image),
            offers: {
              '@type': 'Offer',
              price: (p.price / 100).toFixed(2),
              priceCurrency: 'BRL',
            },
          })),
        },
      };
      const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
          { '@type': 'ListItem', position: 2, name: 'Cidades', item: `${siteOrigin}/cidades` },
          { '@type': 'ListItem', position: 3, name: catalog.restaurant.state, item: `${siteOrigin}/cidades/${catalog.restaurant.state.toLowerCase()}` },
          { '@type': 'ListItem', position: 4, name: catalog.restaurant.name },
        ],
      };
      schemas.push(restaurantSchema, breadcrumbSchema);
    }

    return <>
      {schemas.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas).replace(/</g, '\\u003c') }}
        />
      )}
      <FoodApp initialCatalog={catalog} />
    </>;
  } catch (error) {
    if (error instanceof RestaurantNotFoundError) notFound();
    throw error;
  }
}
