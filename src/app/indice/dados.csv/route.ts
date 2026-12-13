import { getMarketIndex, marketCsv } from '@/lib/server/market-index';

export const dynamic = 'force-dynamic';

export async function GET() {
  const index = await getMarketIndex();
  if (!index) return new Response('Índice temporariamente indisponível.\n', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  // BOM para o Excel abrir os acentos corretamente.
  return new Response('\uFEFF' + marketCsv(index), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="indice-fooddf.csv"',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
