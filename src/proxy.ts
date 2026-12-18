import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// CSP sem nonce (mantém as páginas estáticas e o cache da CDN). Scripts só do próprio site e dos
// serviços que o FOODDF usa: Cloudflare Turnstile (login), Google Analytics e AdSense (só depois do
// consentimento). 'unsafe-inline' é exigido pelos scripts inline do Next sem nonce; 'unsafe-eval'
// fica só em desenvolvimento. Também bloqueia <base> injetado, plugins, iframes de terceiros
// embutindo o site e envio de formulários para outros domínios.
const SCRIPT_SOURCES = [
  "'self'",
  "'unsafe-inline'",
  ...(process.env.NODE_ENV === 'development' ? ["'unsafe-eval'"] : []),
  'https://challenges.cloudflare.com',
  'https://www.googletagmanager.com',
  'https://www.google-analytics.com',
  'https://pagead2.googlesyndication.com',
  'https://tpc.googlesyndication.com',
  'https://googleads.g.doubleclick.net',
  'https://fundingchoicesmessages.google.com',
  'https://ep2.adtrafficquality.google',
  'https://www.google.com',
  'https://www.gstatic.com',
].join(' ');

const CONTENT_SECURITY_POLICY = [
  `script-src ${SCRIPT_SOURCES}`,
  "worker-src 'self' blob:",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const pathname = url.pathname;
  const host = request.headers.get('host') || '';

  // 1. Redirecionamento 301 de rotas antigas/duplicadas
  // Redireciona /paineladministativo -> /painel preservando query params
  if (pathname === '/paineladministativo') {
    url.pathname = '/painel';
    return NextResponse.redirect(url, 301);
  }

  // Páginas renomeadas em 12/2026: as URLs antigas (já indexadas e divulgadas) seguem valendo.
  const RENAMED_PAGES: Record<string, string> = {
    '/para-restaurantes': '/pararestaurantes',
    '/como-funciona': '/comofunciona',
  };
  const renamedTo = RENAMED_PAGES[pathname.replace(/\/+$/, '')];
  if (renamedTo) {
    url.pathname = renamedTo;
    return NextResponse.redirect(url, 301);
  }

  // Redireciona /restaurantes -> /buscas preservando query params (consolidação canônica)
  if (pathname === '/restaurantes') {
    url.pathname = '/buscas';
    return NextResponse.redirect(url, 301);
  }

  // Painel do garçom: aceita o endereço com "ç" e maiúsculas (fooddf.com.br/restaurante/garçom).
  const staffMatch = /^\/([a-z0-9-]{1,100})\/(gar(?:c|ç|%c3%a7)om|cozinha)\/?$/i.exec(pathname);
  if (staffMatch) {
    const canonical = `/${staffMatch[1].toLowerCase()}/${staffMatch[2].toLowerCase() === 'cozinha' ? 'cozinha' : 'garcom'}`;
    if (canonical !== pathname) {
      url.pathname = canonical;
      return NextResponse.redirect(url, 308);
    }
  }

  const response = NextResponse.next();

  // 2. Cabeçalhos de segurança e privacidade essenciais
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);

  // 3. Controle rigoroso de indexação em rotas privadas e de demonstração
  const isPrivateRoute =
    pathname.startsWith('/painel') ||
    pathname.startsWith('/adminmaster') ||
    pathname.startsWith('/api/') ||
    Boolean(staffMatch);

  const isDemoRoute = pathname === '/restaurantes/brasa-burger';

  if (isPrivateRoute) {
    // Impedir qualquer cache e indexação em áreas administrativas e APIs
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  } else if (isDemoRoute) {
    // Restaurante fictício de demonstração não deve ser indexado nos mecanismos de busca
    response.headers.set('X-Robots-Tag', 'noindex, follow');
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Aplica em todas as rotas exceto arquivos estáticos (_next/static, _next/image, favicon.ico, icon.svg)
     */
    '/((?!_next/static|_next/image|favicon.ico|icon.svg).*)',
  ],
};
