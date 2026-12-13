import { getMarketIndex } from '@/lib/server/market-index';
import { siteOrigin } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function GET() {
  const index = await getMarketIndex();
  if (!index) return Response.json({ erro: 'Índice temporariamente indisponível.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return Response.json(
    { fonte: 'Índice FOODDF', url: `${siteOrigin}/indice`, licenca: 'Uso livre com citação da fonte', unidade_precos: 'centavos de real (BRL)', ...index },
    { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400', 'Access-Control-Allow-Origin': '*' } },
  );
}
