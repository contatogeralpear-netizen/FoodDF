import type { Metadata } from 'next';
import Image from 'next/image';
import { ArrowRight, BookOpen } from 'lucide-react';
import SiteFooter from '@/components/footer';
import { GUIDES, formatGuideDate, guidePath } from '@/lib/guides';
import { siteOrigin, ogDefaults, twitterDefaults, indexableRobots } from '@/lib/seo';
import '@/app/institutional.css';

const title = 'Guias de delivery, Pix e cardápio digital';
const description =
  'Guias práticos do FOODDF para pedir comida pelo WhatsApp com segurança, pagar por Pix direto ao restaurante e montar um cardápio digital grátis.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/guias' },
  robots: indexableRobots,
  openGraph: ogDefaults('/guias', title, description),
  twitter: twitterDefaults,
};

export default function GuidesIndexPage() {
  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url: `${siteOrigin}/guias`,
    inLanguage: 'pt-BR',
    isPartOf: { '@id': `${siteOrigin}/#website` },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: GUIDES.map((guide, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${siteOrigin}${guidePath(guide.slug)}`,
        name: guide.seoTitle,
      })),
    },
  };
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Guias', item: `${siteOrigin}/guias` },
    ],
  };

  return (
    <div className="institutional-wrapper">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([collectionSchema, breadcrumbSchema]).replace(/</g, '\\u003c') }}
      />
      <header className="institutional-header">
        <div className="institutional-header-inner">
          <a href="/" className="institutional-brand" aria-label="FOODDF, início">
            <Image src="/images/home/fooddf-logo-hd.webp" alt="FOODDF" width={156} height={42} quality={95} preload className="brand-logo-img" />
          </a>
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
          <span>Guias</span>
        </nav>

        <p className="institutional-kicker">CENTRAL DE GUIAS</p>
        <h1 className="institutional-title">Guias de delivery, Pix e cardápio digital</h1>
        <p className="institutional-lead">
          Respostas diretas para quem pede comida pelo WhatsApp e para quem tem um restaurante e quer vender sem pagar comissão por pedido.
        </p>

        <div className="institutional-content">
          {GUIDES.map(guide => (
            <article key={guide.slug} className="institutional-card-box">
              <div style={{ color: '#ff5900', marginBottom: '8px' }}><BookOpen size={24} /></div>
              <h2 style={{ marginTop: 0 }}>
                <a href={guidePath(guide.slug)}>{guide.seoTitle}</a>
              </h2>
              <p>{guide.description}</p>
              <p style={{ fontSize: '13px', color: '#8c7384' }}>Atualizado em {formatGuideDate(guide.dateModified)}</p>
              <a href={guidePath(guide.slug)} style={{ color: '#ff5900', fontWeight: 800 }}>
                Ler o guia <ArrowRight size={16} style={{ display: 'inline', verticalAlign: 'middle' }} />
              </a>
            </article>
          ))}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
