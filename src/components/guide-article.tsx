import type { Metadata } from 'next';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import SiteFooter from '@/components/footer';
import { formatGuideDate, guideArticleSchema, guideBreadcrumbSchema, guideImage, guidePath, type Guide } from '@/lib/guides';
import { ogDefaults, twitterDefaults, indexableRobots } from '@/lib/seo';
import '@/app/institutional.css';

export type GuideFaq = { question: string; answer: string };

/** Metadados padrão de um guia (título, descrição, canonical e Open Graph vêm de src/lib/guides.ts). */
export function guideMetadata(guide: Guide, keywords: string[]): Metadata {
  const path = guidePath(guide.slug);
  return {
    title: guide.seoTitle,
    description: guide.description,
    keywords,
    alternates: { canonical: path },
    robots: indexableRobots,
    openGraph: { ...ogDefaults(path, guide.seoTitle, guide.description), type: 'article', publishedTime: guide.datePublished, modifiedTime: guide.dateModified, images: [{ url: guideImage(guide.slug), width: 1200, height: 630, alt: guide.seoTitle }] },
    twitter: { ...twitterDefaults, images: [guideImage(guide.slug)] },
  };
}

/**
 * Estrutura comum dos guias: cabeçalho, trilha de navegação, título, autoria e datas visíveis,
 * conteúdo, perguntas frequentes, chamada para ação e dados estruturados (Article, FAQPage, BreadcrumbList).
 */
export default function GuideArticle({
  guide,
  kicker,
  title,
  lead,
  quickAnswer,
  faq,
  cta,
  children,
}: {
  guide: Guide;
  kicker: string;
  title: string;
  lead: string;
  quickAnswer: React.ReactNode;
  faq: readonly GuideFaq[];
  cta: { title: string; text: string; label: string; href: string };
  children: React.ReactNode;
}) {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(item => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
  };

  return (
    <div className="institutional-wrapper">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([guideArticleSchema(guide), faqSchema, guideBreadcrumbSchema(guide)]).replace(/</g, '\\u003c') }}
      />
      <header className="institutional-header">
        <div className="institutional-header-inner">
          <a href="/" className="institutional-brand" aria-label="FOODDF, início">
            <Image src="/images/home/fooddf-logo-hd.webp" alt="FOODDF" width={156} height={42} quality={95} preload className="brand-logo-img" />
          </a>
          <nav className="institutional-nav">
            <a href="/guias">Guias</a>
            <a href="/painel">Entrar no Painel</a>
            <a href="/painel?cadastro=1" className="institutional-cta">Cadastrar Grátis</a>
          </nav>
        </div>
      </header>

      <main className="institutional-main">
        <nav className="institutional-breadcrumbs" aria-label="Navegação estrutural">
          <a href="/">Início</a>
          <span>›</span>
          <a href="/guias">Guias</a>
          <span>›</span>
          <span>{guide.shortTitle}</span>
        </nav>

        <p className="institutional-kicker">{kicker}</p>
        <h1 className="institutional-title">{title}</h1>
        <p className="institutional-lead">{lead}</p>

        <p className="institutional-byline">
          Por <a href="/sobre">Equipe FOODDF</a> · Publicado em {formatGuideDate(guide.datePublished)} · Atualizado em {formatGuideDate(guide.dateModified)}
        </p>

        <div className="institutional-content">
          <div className="institutional-highlight-box">
            <strong>Resposta rápida:</strong> {quickAnswer}
          </div>

          {children}

          <div className="institutional-faq-block">
            <h2>Perguntas frequentes</h2>
            {faq.map(item => (
              <div key={item.question} className="institutional-faq-item">
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </div>
            ))}
          </div>

          <div className="institutional-cta-banner">
            <h2>{cta.title}</h2>
            <p>{cta.text}</p>
            <a
              href={cta.href}
              className="button primary"
              style={{ background: '#cc4400', color: '#fff', border: 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: 800, textDecoration: 'none' }}
            >
              {cta.label} <ArrowRight size={18} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: 6 }} />
            </a>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
