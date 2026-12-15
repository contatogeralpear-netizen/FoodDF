import { z } from 'zod';
import { getCatalog, RestaurantNotFoundError } from '@/lib/server/catalog';
import { database, hasDatabase } from '@/lib/server/supabase';
import { MASTER_PLAN_OPTIONS, restaurantPath } from '@/lib/domain';
import { siteOrigin } from '@/lib/seo';
import { checkOrigin, rateLimit } from '@/lib/server/http';
import { getMarketIndex } from '@/lib/server/market-index';

const version = '2025-06-18';
const search = z.object({ uf: z.string().regex(/^[A-Za-z]{2}$/), cidade: z.string().trim().min(1).max(100) }).strict();
const menu = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,100}$/), offset: z.number().int().min(0).max(100000).optional() }).strict();
const plans = z.object({}).strict();
const marketIndex = z.object({}).strict();
const tools = [
  { name: 'buscar_restaurantes', description: 'Lista até 25 restaurantes publicados em uma cidade e UF. Use o nome completo da cidade.', schema: search },
  { name: 'consultar_cardapio', description: 'Consulta até 40 itens públicos por vez, com preço em reais e link do restaurante. Para pizzas, o preço é inicial.', schema: menu },
  { name: 'consultar_planos', description: 'Consulta limites de itens e preços mensais em reais do Food DF.', schema: plans },
  { name: 'consultar_indice', description: 'Índice FOODDF: preço mediano do hambúrguer por UF, da pizza grande por região e categorias mais procuradas. Dados agregados e anonimizados, com mínimo de restaurantes por número; preços em centavos de real.', schema: marketIndex },
];
const rpc = z.object({ jsonrpc: z.literal('2.0'), id: z.union([z.string(), z.number().int()]).optional(), method: z.string(), params: z.record(z.string(), z.unknown()).optional() });
const resultText = (data: unknown) => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });
const failure = (id: unknown, code: number, message: string, status = 200) => Response.json({ jsonrpc: '2.0', id, error: { code, message } }, { status });

export async function POST(request: Request) {
  if (!checkOrigin(request)) return new Response(null, { status: 403 });
  const negotiated = request.headers.get('MCP-Protocol-Version');
  if (negotiated && negotiated !== version) return failure(null, -32600, 'Versão incompatível.', 400);
  // Recusa corpos grandes antes de lê-los e limita a frequência por IP (60 por minuto).
  if (Number(request.headers.get('content-length') || 0) > 16000) return new Response(null, { status: 413 });
  // Rota pública e só de leitura: se o limitador estiver indisponível, segue sem ele.
  const allowed = await rateLimit(request, 'mcp', 60).catch(() => true);
  if (!allowed) return failure(null, -32000, 'Muitas requisições. Aguarde um minuto.', 429);
  const text = await request.text();
  if (text.length > 16000) return new Response(null, { status: 413 });
  let value: unknown;
  try { value = JSON.parse(text); } catch { return failure(null, -32700, 'JSON inválido.', 400); }
  const parsed = rpc.safeParse(value);
  if (!parsed.success) return failure(null, -32600, 'Mensagem inválida.', 400);
  const { id, method, params = {} } = parsed.data;
  if (id === undefined) return new Response(null, { status: 202 });
  const reply = (result: unknown) => Response.json({ jsonrpc: '2.0', id, result });
  switch (method) {
    case 'initialize':
      return reply({ protocolVersion: version, capabilities: { tools: {} }, serverInfo: { name: 'fooddf', version: '1.0.0' } });
    case 'ping': return reply({});
    case 'tools/list': return reply({ tools: tools.map(({ name, description, schema }) => ({ name, description, inputSchema: z.toJSONSchema(schema), annotations: { readOnlyHint: true } })) });
    case 'tools/call': break;
    default: return failure(id, -32601, 'Método desconhecido.');
  }
  const tool = tools.find(item => item.name === params.name);
  const args = params.arguments ?? {};
  if (!tool || !tool.schema.safeParse(args).success) return failure(id, -32602, 'Ferramenta ou argumentos inválidos.');
  try {
    if (tool.name === 'consultar_planos') return reply(resultText({ moeda: 'BRL', planos: MASTER_PLAN_OPTIONS.map(p => ({ nome: p.shortLabel, mensalidade: p.monthlyPrice })), url: siteOrigin + '/para-restaurantes' }));
    if (tool.name === 'consultar_indice') {
      const index = await getMarketIndex();
      if (!index) throw new Error('Índice indisponível');
      return reply(resultText({ fonte: 'Índice FOODDF', url: siteOrigin + '/indice', unidade_precos: 'centavos de real (BRL)', ...index }));
    }
    if (!hasDatabase()) throw new Error('Catálogo indisponível');
    if (tool.name === 'buscar_restaurantes') {
      const { uf, cidade } = search.parse(args);
      const { data, error } = await database().from('restaurants').select('name,slug,city,state,cuisine')
        .eq('active', true).eq('status', 'published').eq('is_demo', false).eq('state', uf.toUpperCase())
        .ilike('city', cidade.replace(/[\\%_]/g, '\\$&')).order('name').limit(25).abortSignal(AbortSignal.timeout(6000));
      if (error) throw error;
      return reply(resultText(data.map(r => ({ ...r, url: siteOrigin + restaurantPath(r.slug) }))));
    }
    const { slug, offset = 0 } = menu.parse(args);
    const catalog = await getCatalog(slug);
    if (catalog.restaurant.isDemo) throw new RestaurantNotFoundError();
    return reply(resultText({ restaurante: catalog.restaurant.name, url: siteOrigin + restaurantPath(catalog.restaurant.slug),
      moeda: 'BRL', itens: catalog.products.slice(offset, offset + 40).map(p => ({ nome: p.name, preco: p.price / 100, categoria: p.category })),
      proximoOffset: offset + 40 < catalog.products.length ? offset + 40 : null }));
  } catch (error) {
    return reply({ isError: true, content: [{ type: 'text', text: error instanceof RestaurantNotFoundError ? 'Restaurante real não encontrado.' : 'Catálogo temporariamente indisponível.' }] });
  }
}

