import type { MetadataRoute } from 'next';
import { restaurantPath } from '@/lib/domain';
import { getIndexableRestaurants } from '@/lib/server/catalog';
import { getMarketIndex, indexIsPublic } from '@/lib/server/market-index';
import { siteOrigin } from '@/lib/seo';
import { GUIDES, guidePath } from '@/lib/guides';
import { NICHES, nichePath } from '@/lib/niches';
import { allMunicipalities, cityPath, getState, locationSlug, statePath } from '@/lib/locations';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [restaurants, marketIndex] = await Promise.all([getIndexableRestaurants(), getMarketIndex()]);
  const locations = new Set(restaurants.map(r => `${r.state.toUpperCase()}:${locationSlug(r.city)}`));
  const cities = allMunicipalities.filter(c => locations.has(`${c.state}:${locationSlug(c.name)}`));
  const states = new Set(cities.map(c => c.state));

  // Páginas estáticas canônicas e de conteúdo substancial
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteOrigin}/`,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    // Busca e cidades só entram quando há restaurante real publicado (senão são páginas vazias).
    ...(restaurants.length ? [{ url: `${siteOrigin}/buscas`, changeFrequency: 'daily' as const, priority: 0.95 }] : []),
    {
      url: `${siteOrigin}/pararestaurantes`,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${siteOrigin}/comofunciona`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    ...(restaurants.length ? [{ url: `${siteOrigin}/cidades`, changeFrequency: 'weekly' as const, priority: 0.8 }] : []),
    // Ferramenta grátis e páginas por tipo de negócio
    { url: `${siteOrigin}/cardapio-para-editar`, changeFrequency: 'monthly' as const, priority: 0.85 },
    ...NICHES.map(n => ({ url: `${siteOrigin}${nichePath(n.slug)}`, changeFrequency: 'monthly' as const, priority: 0.85 })),
    // Guias editoriais (GEO/AEO): datas reais de atualização vêm de src/lib/guides.ts
    {
      url: `${siteOrigin}/guias`,
      lastModified: new Date(Math.max(...GUIDES.map(g => Date.parse(g.dateModified)))),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...GUIDES.map(g => ({
      url: `${siteOrigin}${guidePath(g.slug)}`,
      lastModified: new Date(g.dateModified),
      changeFrequency: 'monthly' as const,
      priority: 0.75,
    })),
    // Páginas institucionais e de conformidade legal / AdSense
    {
      url: `${siteOrigin}/sobre`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${siteOrigin}/contato`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${siteOrigin}/privacidade`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${siteOrigin}/cookies`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${siteOrigin}/termos`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${siteOrigin}/politica-de-restaurantes`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];

  // Apenas restaurantes reais indexáveis (is_demo === false)
  const restaurantRoutes: MetadataRoute.Sitemap = restaurants.map(r => ({
    url: `${siteOrigin}${restaurantPath(r.slug)}`,
    changeFrequency: 'daily' as const,
    priority: 0.85,
  }));

  // Apenas estados que possuem pelo menos 1 restaurante real publicado
  const stateRoutes: MetadataRoute.Sitemap = [...states]
    .filter(uf => getState(uf))
    .map(uf => ({
      url: `${siteOrigin}${statePath(uf)}`,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }));

  // Apenas cidades que possuem pelo menos 1 restaurante real publicado
  const cityRoutes: MetadataRoute.Sitemap = cities.map(city => ({
    url: `${siteOrigin}${cityPath(city.state, city.name)}`,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  // O Índice FOODDF só entra quando a maior parte dos indicadores já tem dados reais.
  const indexRoutes: MetadataRoute.Sitemap = indexIsPublic(marketIndex)
    ? [{ url: `${siteOrigin}/indice`, lastModified: new Date(marketIndex.gerado_em), changeFrequency: 'weekly', priority: 0.8 }]
    : [];

  return [...staticRoutes, ...indexRoutes, ...restaurantRoutes, ...stateRoutes, ...cityRoutes];
}
