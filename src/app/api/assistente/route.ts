import { z } from 'zod';
import { checkOrigin, jsonError, rateLimit } from '@/lib/server/http';
import { restaurantManagerFromRequest } from '@/lib/server/restaurant-auth';
import { readJson } from '@/lib/server/billing';

const input = z.object({ restaurantId: z.string().regex(/^[a-z0-9-]{1,80}$/), tarefa: z.enum(['descricao', 'promocao', 'gestao']), contexto: z.string().trim().min(5).max(1600) });
const instructions = {
  descricao: 'Redija uma descrição curta de cardápio. Use apenas os ingredientes e características informados.',
  promocao: 'Crie uma campanha curta para WhatsApp com chamada para ação. Use somente preços e condições fornecidos.',
  gestao: 'Analise os dados agregados informados pelo gestor, explicite hipóteses, mostre as contas relevantes e proponha uma ação prática.',
};

export async function POST(request: Request) {
  if (!checkOrigin(request)) return jsonError('Origem inválida.', 403);
  const parsed = input.safeParse(await readJson(request, 8192));
  if (!parsed.success) return jsonError('Informe o restaurante, a tarefa e um contexto de 5 a 1.600 caracteres.');
  try {
    const { restaurantId, tarefa, contexto } = parsed.data;
    const manager = await restaurantManagerFromRequest(request, restaurantId, true);
    if (!manager) return jsonError('Entre na conta do restaurante.', 401);
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) return jsonError('A integração com a IA aguarda configuração.', 503);
    if (!await rateLimit(request, 'assistente-' + manager.user.id, 4)) return jsonError('Aguarde um minuto antes de gerar outra sugestão.', 429);
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(30000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: process.env.OPENROUTER_MODEL || 'openrouter/free', max_tokens: 650,
        messages: [{ role: 'system', content: 'Você trabalha com restaurantes brasileiros. Responda em português do Brasil. ' + instructions[tarefa] }, { role: 'user', content: contexto }] }),
    });
    if (!response.ok) return jsonError('O provedor de IA está indisponível. Tente mais tarde.', 503);
    const content = (await response.json()).choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) return jsonError('A IA não retornou texto. Tente novamente.', 502);
    return Response.json({ texto: content.trim() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return jsonError('Não foi possível gerar a sugestão neste momento.', 503); }
}
