import { z } from 'zod';
import { checkOrigin, jsonError, rateLimit } from '@/lib/server/http';
import { restaurantManagerFromRequest } from '@/lib/server/restaurant-auth';
import { readJson } from '@/lib/server/billing';

const input = z.object({ restaurantId: z.string().regex(/^[a-z0-9-]{1,80}$/), tarefa: z.enum(['descricao', 'promocao', 'gestao']), contexto: z.string().trim().min(5).max(1600) });
const base = [
  'Você é redator e consultor de restaurantes brasileiros. Escreva em português do Brasil, com tom caloroso, direto e apetitoso.',
  'Nunca invente ingredientes, preços, prazos, brindes, prêmios ou promessas que não estejam nas informações do restaurante.',
  'Pode usar palavras de sabor, textura, aroma e ponto (suculento, crocante, cremoso, gratinado, na brasa) quando combinarem com o que foi informado.',
  'Entregue somente o texto pronto para uso, sem título, sem aspas, sem markdown com # ou ** e sem comentários sobre a tarefa.',
].join(' ');
const instructions = {
  descricao: [
    'Tarefa: descrição de um item do cardápio digital.',
    'Escreva de 2 a 3 frases, com até 280 caracteres no total, que deem vontade de pedir na hora.',
    'Comece pelo que torna o prato especial, descreva a experiência de comer e cite todos os ingredientes informados de forma natural.',
    'Não repita a lista de ingredientes na ordem em que foi digitada e não use o nome do prato como primeira palavra.',
    'Exemplo de entrada: X-Bacon, pão brioche, hambúrguer artesanal 180 g, cheddar, bacon.',
    'Exemplo de saída: Suculento e generoso: hambúrguer artesanal de 180 g selado na chapa, coberto com cheddar derretido e fatias de bacon crocante. Tudo no pão brioche macio, para matar a fome de verdade.',
  ].join(' '),
  promocao: [
    'Tarefa: mensagem de promoção para enviar no WhatsApp e no status.',
    'Estrutura: uma primeira linha que chame atenção, de 2 a 4 linhas curtas com o produto e a vantagem, e uma chamada final clara para pedir.',
    'Use de 2 a 4 emojis combinando com o produto. Para destacar, use *asteriscos simples* no estilo do WhatsApp.',
    'Use apenas os preços, datas e condições informados. Se não houver prazo, não crie urgência falsa.',
    'Máximo de 600 caracteres.',
  ].join(' '),
  gestao: [
    'Tarefa: análise de custos, preços ou vendas a partir dos números informados pelo dono.',
    'Responda em até 4 blocos curtos: Resumo (1 frase), Contas (mostre os cálculos com R$ e %, como margem = (preço - custo) / preço), O que isso indica, e Próximo passo (1 ou 2 ações práticas e específicas).',
    'Se faltar algum dado essencial, diga qual é e faça a conta com uma hipótese explícita.',
    'Use linguagem simples, de quem toca o restaurante no dia a dia.',
  ].join(' '),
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
    const payload = (withReasoning: boolean) => JSON.stringify({
      model: process.env.OPENROUTER_MODEL || 'openrouter/free',
      // Modelos com raciocínio gastam tokens antes do texto; orçamento folgado e raciocínio curto e oculto.
      max_tokens: 3000, ...(withReasoning ? { reasoning: { effort: 'low', exclude: true } } : {}),
      temperature: tarefa === 'gestao' ? 0.3 : 0.8,
      messages: [{ role: 'system', content: base + ' Restaurante: ' + manager.restaurant.name + '. ' + instructions[tarefa] }, { role: 'user', content: contexto }],
    });
    let content = '';
    let lastStatus = 0;
    // O roteador gratuito pode escolher outro modelo a cada chamada: uma segunda tentativa resolve respostas vazias.
    for (let attempt = 0; attempt < 2 && !content; attempt++) {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(25000),
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        // Se a primeira chamada for recusada (4xx), a segunda vai sem o parâmetro de raciocínio.
        body: payload(!(attempt > 0 && lastStatus >= 400 && lastStatus < 500)),
      });
      lastStatus = response.status;
      if (!response.ok) { console.error('assistente: OpenRouter respondeu', response.status); continue; }
      const data = await response.json();
      const choice = data.choices?.[0];
      const raw = choice?.message?.content;
      content = (typeof raw === 'string' ? raw : Array.isArray(raw) ? raw.map((part: { text?: unknown }) => typeof part?.text === 'string' ? part.text : '').join('') : '').trim();
      if (!content) console.error('assistente: resposta vazia', { model: data.model, finish: choice?.finish_reason });
    }
    if (!content) return jsonError(lastStatus && lastStatus !== 200 ? 'O provedor de IA está indisponível. Tente mais tarde.' : 'Acho que a IA deu fome e saiu um pouco. Daqui a pouco ela volta! 🍔', lastStatus && lastStatus !== 200 ? 503 : 502);
    return Response.json({ texto: content }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return jsonError('Não foi possível gerar a sugestão neste momento.', 503); }
}
