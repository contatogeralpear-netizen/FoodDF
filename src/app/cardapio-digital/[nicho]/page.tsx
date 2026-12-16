import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowRight, Check, X } from 'lucide-react';
import SiteFooter from '@/components/footer';
import CommissionCalculator from '@/components/home/commission-calculator';
import { FaqList, PlansGrid, TrustStrip } from '@/components/home/home-landing-sections';
import { DEMO_HREF, SIGNUP_HREF } from '@/lib/home-content';
import { NICHES, getNiche, nichePath } from '@/lib/niches';
import { ogDefaults, twitterDefaults, indexableRobots, siteOrigin } from '@/lib/seo';
import '@/app/institutional.css';
import '@/app/home-landing.css';
import './nicho.css';

type Props = { params: Promise<{ nicho: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return NICHES.map(n => ({ nicho: n.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const niche = getNiche((await params).nicho);
  if (!niche) return {};
  const path = nichePath(niche.slug);
  return {
    title: { absolute: `${niche.seoTitle} | FOODDF` },
    description: niche.description,
    keywords: niche.keywords,
    alternates: { canonical: path },
    robots: indexableRobots,
    openGraph: ogDefaults(path, niche.seoTitle, niche.description),
    twitter: twitterDefaults,
  };
}

export default async function NichePage({ params }: Props) {
  const niche = getNiche((await params).nicho);
  if (!niche) notFound();
  const url = `${siteOrigin}${nichePath(niche.slug)}`;
  const others = NICHES.filter(n => n.slug !== niche.slug);

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: niche.seoTitle,
      description: niche.description,
      inLanguage: 'pt-BR',
      about: { '@type': 'SoftwareApplication', name: 'FOODDF', applicationCategory: 'BusinessApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' } },
      publisher: { '@id': `${siteOrigin}/#organization` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: niche.faq.map(item => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'FOODDF', item: siteOrigin },
        { '@type': 'ListItem', position: 2, name: 'Para restaurantes', item: `${siteOrigin}/pararestaurantes` },
        { '@type': 'ListItem', position: 3, name: `Cardápio digital para ${niche.label}`, item: url },
      ],
    },
  ];

  return (
    <div className="institutional-wrapper nicho-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <header className="institutional-header">
        <div className="institutional-header-inner">
          <a href="/" className="institutional-brand" aria-label="FOODDF, início">
            <Image src="/images/home/fooddf-logo-hd.webp" alt="FOODDF" width={156} height={42} quality={95} preload className="brand-logo-img" />
          </a>
          <nav className="institutional-nav">
            <a href="/pararestaurantes">Para restaurantes</a>
            <a href="/painel">Entrar no Painel</a>
            <a href={SIGNUP_HREF} className="institutional-cta">Cadastrar Grátis</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="nicho-hero">
          <div className="hl-inner">
            <nav className="institutional-breadcrumbs" aria-label="Navegação estrutural">
              <a href="/">Início</a>
              <span>›</span>
              <a href="/pararestaurantes">Para restaurantes</a>
              <span>›</span>
              <span>Cardápio digital para {niche.label}</span>
            </nav>
            <p className="hl-eyebrow">Grátis até 10 itens · 0% de comissão</p>
            <h1 className="nicho-title">{niche.h1}</h1>
            <p className="nicho-lead">{niche.lead}</p>
            <div className="hl-actions">
              <a className="hl-btn hl-btn-primary" href={SIGNUP_HREF}>Criar o cardápio da minha {niche.label} <ArrowRight size={18} /></a>
              <a className="hl-btn hl-btn-ghost" href={DEMO_HREF}>Ver um cardápio de exemplo</a>
            </div>
          </div>
        </section>

        <TrustStrip />

        <section className="hl-section" aria-labelledby="nicho-dores">
          <div className="hl-inner">
            <h2 id="nicho-dores" className="hl-title hl-center">O que trava as vendas de uma {niche.label} no WhatsApp</h2>
            <ul className="nicho-cards">
              {niche.pains.map(p => (
                <li key={p.title} className="nicho-card nicho-card-pain">
                  <span className="nicho-card-icon" aria-hidden="true"><X size={18} /></span>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="hl-section nicho-features" aria-labelledby="nicho-recursos">
          <div className="hl-inner">
            <p className="hl-eyebrow">Feito para {niche.label}</p>
            <h2 id="nicho-recursos" className="hl-title hl-center">Tudo o que o cardápio da sua {niche.label} precisa</h2>
            <ul className="nicho-cards">
              {niche.features.map(f => (
                <li key={f.title} className="nicho-card">
                  <span className="nicho-card-icon is-ok" aria-hidden="true"><Check size={18} /></span>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="hl-section" aria-labelledby="nicho-exemplo">
          <div className="hl-inner nicho-split">
            <div>
              <h2 id="nicho-exemplo" className="hl-title">Como fica no cardápio</h2>
              <p className="hl-lead">Exemplo de itens de uma {niche.label} no FOODDF. O cliente toca, escolhe e o valor é somado na hora.</p>
              <ul className="nicho-example">
                {niche.example.map(e => (
                  <li key={e.name}>
                    <div><strong>{e.name}</strong><span>{e.desc}</span></div>
                    <b>{e.price}</b>
                  </li>
                ))}
              </ul>
              <p className="nicho-tip"><strong>Dica:</strong> {niche.tip}</p>
            </div>
            <CommissionCalculator />
          </div>
        </section>

        <section className="hl-section hl-plans-section" aria-labelledby="nicho-planos">
          <div className="hl-inner">
            <p className="hl-eyebrow">Planos e preços</p>
            <h2 id="nicho-planos" className="hl-title hl-center">Comece grátis. Pague só se o cardápio crescer.</h2>
            <PlansGrid />
          </div>
        </section>

        <section className="hl-section" aria-labelledby="nicho-faq">
          <div className="hl-inner nicho-narrow">
            <h2 id="nicho-faq" className="hl-title hl-center">Perguntas frequentes</h2>
            <FaqList items={niche.faq} />
          </div>
        </section>

        <section className="hl-section hl-final" aria-labelledby="nicho-final">
          <div className="hl-inner hl-final-inner">
            <h2 id="nicho-final">O cardápio da sua {niche.label} no ar hoje, por R$ 0.</h2>
            <p>Cadastre os 10 itens que mais vendem, divulgue o link e receba o próximo pedido direto no seu WhatsApp, sem comissão.</p>
            <div className="hl-actions hl-center-row">
              <a className="hl-btn hl-btn-primary" href={SIGNUP_HREF}>Criar meu cardápio grátis <ArrowRight size={18} /></a>
            </div>
            <p className="nicho-others">
              Veja também:{' '}
              {others.map((o, i) => (
                <span key={o.slug}>
                  <a href={nichePath(o.slug)}>cardápio digital para {o.label}</a>
                  {i < others.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
