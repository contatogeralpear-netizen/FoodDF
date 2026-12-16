import type { Metadata } from 'next';
import FoodApp from '@/components/food-app';
import { getRestaurants } from '@/lib/server/catalog';
import { restaurantPath } from '@/lib/domain';
import { siteOrigin, ogDefaults, twitterDefaults } from '@/lib/seo';
import { HomeClosingSections, HomeRestaurantSections } from '@/components/home/home-landing-sections';
import { HOME_FAQ } from '@/lib/home-content';
import './home-landing.css';

// Organization e WebSite ficam no layout raiz (uma vez por página).

type HomeProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: HomeProps): Promise<Metadata> {
  const query = await searchParams;
  const legacySlug = typeof query.restaurante === 'string' && /^[a-z0-9-]{1,100}$/.test(query.restaurante) ? query.restaurante : null;
  const orderParam = typeof query.pedido === 'string' && /^FD\d{1,15}$/i.test(query.pedido) ? query.pedido.toUpperCase() : null;
  const privateOrDuplicate = Boolean(query.restaurante || query.pedido);
  const pageTitle = orderParam
    ? `Pedido ${orderParam} — Acompanhe e Avalie no FOODDF`
    : 'Cardápio Digital sem Comissão e Pedidos no WhatsApp | FOODDF';
  const description = orderParam
    ? `Acompanhe o andamento do pedido ${orderParam} em tempo real e realize sua avaliação do atendimento e da refeição escolhida.`
    : 'Crie grátis o cardápio digital do seu restaurante e receba pedidos no WhatsApp com Pix direto na sua conta e 0% de comissão. Clientes pedem sem baixar app.';
  const og = ogDefaults('/', pageTitle, description);
  if (legacySlug || orderParam) {
    const shareLogoUrl = `${siteOrigin}/api/og/restaurant?slug=${encodeURIComponent(legacySlug || 'brasa-burger')}${orderParam ? `&pedido=${encodeURIComponent(orderParam)}` : ''}`;
    og.images = [{ url: shareLogoUrl, width: 600, height: 600, alt: pageTitle }];
  }
  return {
    title: { absolute: pageTitle },
    description,
    keywords: ['cardápio digital', 'cardápio digital grátis', 'cardápio digital sem comissão', 'pedidos pelo WhatsApp', 'delivery sem comissão', 'vender sem iFood', 'pedir comida pelo WhatsApp', 'FOODDF'],
    alternates: { canonical: legacySlug ? restaurantPath(legacySlug) : '/' },
    openGraph: og,
    twitter: legacySlug || orderParam ? { card: 'summary', images: [og.images[0].url] } : twitterDefaults,
    ...(privateOrDuplicate ? { robots: { index: false, follow: true } } : {}),
  };
}

// Perguntas frequentes da home (as mesmas exibidas na página) para resultados de IA e buscadores.
const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  '@id': `${siteOrigin}/#faq`,
  mainEntity: HOME_FAQ.map(item => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: { '@type': 'Answer', text: item.answer },
  })),
};

export default async function Page() {
  const result = await getRestaurants().catch(() => null);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, '\\u003c') }} />
    <FoodApp
      initialRestaurants={result?.restaurants || []}
      initialCatalogError={!result}
      homeLead={<HomeRestaurantSections />}
      homeTail={<HomeClosingSections />}
    />
  </>;
}
