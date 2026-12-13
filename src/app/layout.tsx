import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { siteOrigin, indexableRobots, defaultOgImage, siteName, twitterDefaults } from '@/lib/seo';
import CookieConsent from '@/components/cookie-consent';
import BackToTop from '@/components/back-to-top';
import AdSenseLoader from '@/components/ads/adsense-loader';
import GoogleAnalytics from '@/components/analytics/google-analytics';
import { adsenseClient } from '@/lib/ads';
import './globals.css';
import './discovery.css';
import './support.css';
import './theme-dark.css';

const nunito = localFont({ src: './fonts/nunito-sans.woff2', weight: '200 1000', display: 'swap', variable: '--font-nunito' });
const fraunces = localFont({ src: './fonts/fraunces.woff2', weight: '100 900', display: 'swap', variable: '--font-fraunces' });

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: {
    default: 'FOODDF — Restaurantes e cardápios por cidade | Peça pelo WhatsApp',
    template: '%s | FOODDF',
  },
  description: 'Encontre restaurantes por estado e cidade, conheça os cardápios digitais e combine seu pedido direto pelo WhatsApp.',
  keywords: ['restaurantes', 'cardápio digital', 'pedir pelo WhatsApp', 'delivery', 'comida', 'Brasília', 'cardápio online', 'FOODDF'],
  authors: [{ name: 'FOODDF' }],
  creator: 'FOODDF',
  publisher: 'FOODDF',
  robots: indexableRobots,
  // Códigos públicos de verificação (Search Console e Bing Webmaster Tools). Novos códigos entram pelas
  // variáveis GOOGLE_SITE_VERIFICATION (aceita vários, separados por vírgula) e BING_SITE_VERIFICATION.
  verification: {
    google: [
      'urSSZ7JM-JM-ZAsmDHupPKg-GzVshUXztsi2qNH3LJg',
      ...(process.env.GOOGLE_SITE_VERIFICATION || '').split(',').map(code => code.trim()).filter(code => /^[\w-]{20,100}$/.test(code)),
    ],
    ...(/^[A-F0-9]{32}$/i.test(process.env.BING_SITE_VERIFICATION || '')
      ? { other: { 'msvalidate.01': process.env.BING_SITE_VERIFICATION as string } }
      : {}),
  },
  // Verificação do site no AdSense (meta google-adsense-account) só quando o ID de editor existir.
  ...(adsenseClient ? { other: { 'google-adsense-account': adsenseClient } } : {}),
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
  openGraph: {
    title: 'FOODDF — Restaurantes e cardápios por cidade',
    description: 'Encontre restaurantes por estado e cidade, conheça os cardápios digitais e combine seu pedido direto pelo WhatsApp.',
    url: '/',
    siteName,
    locale: 'pt_BR',
    type: 'website',
    images: [{ url: defaultOgImage, width: 1200, height: 630, alt: 'FOODDF — Cardápios e restaurantes por cidade' }],
  },
  twitter: twitterDefaults,
  // Sem canonical global: cada página pública define o seu (a página 404 não deve apontar para a home).
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Entidades globais (uma vez por página). As páginas acrescentam os próprios schemas.
  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${siteOrigin}/#organization`,
    name: 'FOODDF',
    alternateName: 'Food DF',
    url: siteOrigin,
    logo: { '@type': 'ImageObject', url: `${siteOrigin}/images/home/fooddf-logo-hd.webp`, width: 1423, height: 381 },
    description: 'Plataforma brasileira de cardápios digitais para restaurantes locais, com pedidos direto pelo WhatsApp e sem comissão por pedido.',
    email: 'contato@fooddf.com.br',
    sameAs: ['https://www.instagram.com/fooddfoficial'],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'emcontatocomsuporte@gmail.com',
      availableLanguage: 'Portuguese',
      areaServed: 'BR',
    },
  };

  const webSiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteOrigin}/#website`,
    name: 'FOODDF',
    url: siteOrigin,
    inLanguage: 'pt-BR',
    publisher: { '@id': `${siteOrigin}/#organization` },
  };

  return (
    <html lang="pt-BR" className={`${nunito.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <head>
        <meta name="view-transition" content="same-origin" />
        <style>{'@view-transition { navigation: auto; }'}</style>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('fooddf-theme');if(t!=='dark'&&t!=='light'){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify([organizationSchema, webSiteSchema]).replace(/</g, '\\u003c') }}
        />
      </head>
      <body>
        <div className="page-transition">
          {children}
        </div>
        <BackToTop />
        <CookieConsent />
        <AdSenseLoader />
        <GoogleAnalytics />
      </body>
    </html>
  );
}
