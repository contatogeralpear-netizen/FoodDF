import { siteOrigin } from '@/lib/seo';

/** Guias editoriais do FOODDF: fonte única para título, datas, /guias, sitemap e dados estruturados. */
export type Guide = {
  slug: string;
  /** Título para o Google (sem o sufixo " | FOODDF"; ideal até ~55 caracteres). */
  seoTitle: string;
  /** Título curto para listas e breadcrumbs. */
  shortTitle: string;
  description: string;
  /** Datas no fuso de Brasília (ISO 8601). */
  datePublished: string;
  dateModified: string;
};

export const GUIDES: Guide[] = [
  {
    slug: 'qr-code-para-cardapio',
    seoTitle: 'QR Code para cardápio grátis: como fazer e onde usar',
    shortTitle: 'QR Code para cardápio',
    description: 'Como fazer um QR Code para o cardápio do restaurante de graça, que tamanho usar na mesa e na embalagem e como levar o cliente direto ao pedido no WhatsApp.',
    datePublished: '2026-12-15T10:00:00-03:00',
    dateModified: '2026-12-15T10:00:00-03:00',
  },
  {
    slug: 'como-divulgar-delivery-no-instagram',
    seoTitle: 'Como divulgar delivery no Instagram e vender pelo WhatsApp',
    shortTitle: 'Divulgar delivery no Instagram',
    description: 'Passo a passo para divulgar o delivery do restaurante no Instagram: link na bio, stories que vendem, destaques e como levar o seguidor ao pedido no WhatsApp.',
    datePublished: '2026-12-15T10:00:00-03:00',
    dateModified: '2026-12-15T10:00:00-03:00',
  },
  {
    slug: 'como-pedir-pelo-whatsapp-com-seguranca',
    seoTitle: 'Como pedir comida pelo WhatsApp com segurança',
    shortTitle: 'Pedir pelo WhatsApp com segurança',
    description: 'Passo a passo para pedir comida pelo WhatsApp com segurança: como conferir o restaurante, o Pix e evitar golpes no delivery.',
    datePublished: '2026-11-22T15:14:11-03:00',
    dateModified: '2026-12-01T10:00:00-03:00',
  },
  {
    slug: 'pagamento-por-pix-direto-ao-restaurante',
    seoTitle: 'Pix direto ao restaurante: como funciona o pagamento',
    shortTitle: 'Pagamento por Pix direto ao restaurante',
    description: 'Como funciona pagar o delivery por Pix direto ao restaurante, sem intermediários, e quais dados conferir antes de transferir.',
    datePublished: '2026-11-22T15:14:11-03:00',
    dateModified: '2026-12-01T10:00:00-03:00',
  },
  {
    slug: 'quanto-custa-cardapio-digital',
    seoTitle: 'Quanto custa um cardápio digital? Preços e modelos',
    shortTitle: 'Quanto custa um cardápio digital',
    description: 'Quanto custa um cardápio digital para restaurante: modelos de cobrança (grátis, mensalidade, comissão), custos escondidos e como calcular o que compensa.',
    datePublished: '2026-12-02T10:00:00-03:00',
    dateModified: '2026-12-02T10:00:00-03:00',
  },
  {
    slug: 'como-escolher-cardapio-digital',
    seoTitle: 'Como escolher o melhor cardápio digital para restaurante',
    shortTitle: 'Como escolher um cardápio digital',
    description: 'Os critérios que importam na hora de escolher um cardápio digital: custo total, pedidos no WhatsApp, Pix direto, Google, dados dos clientes e cancelamento.',
    datePublished: '2026-12-02T10:00:00-03:00',
    dateModified: '2026-12-02T10:00:00-03:00',
  },
  {
    slug: 'cardapio-para-imprimir-gratis',
    seoTitle: 'Cardápio para imprimir grátis: como criar e ligar ao digital',
    shortTitle: 'Cardápio para imprimir grátis',
    description: 'Como criar um cardápio para imprimir de graça, com tamanho, fontes e organização certos, e um QR Code que leva ao cardápio digital sempre atualizado.',
    datePublished: '2026-12-02T10:00:00-03:00',
    dateModified: '2026-12-15T10:00:00-03:00',
  },
  {
    slug: 'como-vender-delivery-sem-ifood',
    seoTitle: 'Como vender delivery sem iFood: canal próprio no WhatsApp',
    shortTitle: 'Vender delivery sem iFood',
    description: 'Passo a passo para o restaurante vender delivery sem depender do iFood: cardápio digital próprio, pedidos no WhatsApp, Pix direto e divulgação local.',
    datePublished: '2026-12-01T10:00:00-03:00',
    dateModified: '2026-12-01T10:00:00-03:00',
  },
  {
    slug: 'como-montar-cardapio-digital-gratis',
    seoTitle: 'Como montar um cardápio digital grátis para delivery',
    shortTitle: 'Cardápio digital grátis para delivery',
    description: 'Aprenda a montar um cardápio digital grátis: categorias, fotos, adicionais e pedidos pelo WhatsApp sem pagar comissão.',
    datePublished: '2026-11-22T15:14:11-03:00',
    dateModified: '2026-12-01T10:00:00-03:00',
  },
];

export const guidePath = (slug: string) => `/guias/${slug}`;

export function getGuide(slug: string): Guide {
  const guide = GUIDES.find(g => g.slug === slug);
  if (!guide) throw new Error(`Guia desconhecido: ${slug}`);
  return guide;
}

/** Article (autoria e datas visíveis ajudam Google e mecanismos de IA a confiar no conteúdo). */
export const guideImage = (slug: string) => siteOrigin + '/social/guias/' + slug;

export function guideArticleSchema(guide: Guide) {
  const url = `${siteOrigin}${guidePath(guide.slug)}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: guide.seoTitle,
    description: guide.description,
    url,
    mainEntityOfPage: url,
    inLanguage: 'pt-BR',
    datePublished: guide.datePublished,
    dateModified: guide.dateModified,
    image: [guideImage(guide.slug)],
    author: { '@type': 'Organization', name: 'Equipe FOODDF', url: `${siteOrigin}/sobre` },
    publisher: { '@id': `${siteOrigin}/#organization` },
  };
}

export function guideBreadcrumbSchema(guide: Guide) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Guias', item: `${siteOrigin}/guias` },
      { '@type': 'ListItem', position: 3, name: guide.shortTitle, item: `${siteOrigin}${guidePath(guide.slug)}` },
    ],
  };
}

export const formatGuideDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
