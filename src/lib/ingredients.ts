/**
 * Ingredientes do produto ("Adicionar Ingredientes").
 *
 * Cada ingrediente vem com uma quantidade já inclusa no preço (`included`).
 * O cliente pode tirar (até 0, se não for obrigatório) ou colocar mais (até `max`).
 * Cada unidade acima da inclusa soma `price` (centavos) ao valor do item.
 */
export type ProductIngredient = {
  id: string;
  name: string;
  /** Valor de cada unidade a mais, em centavos. */
  price: number;
  image_url: string | null;
  /** Obrigatório: o cliente não pode tirar abaixo da quantidade inclusa. */
  required: boolean;
  /** Quantidade que já vem no produto. */
  included: number;
  /** Quantidade máxima que o cliente pode escolher. */
  max: number;
};

/** Escolha do cliente: só os ingredientes com quantidade diferente da inclusa. */
export type IngredientChoice = { id: string; quantity: number };

/** Linha gravada no pedido para cada ingrediente alterado. */
export type OrderIngredient = { id: string; name: string; quantity: number; included: number; price: number; extraCost: number };

export const INGREDIENT_LIMITS = { maxIngredients: 30, maxQuantity: 10, maxPrice: 100000 } as const;

export function newIngredient(): ProductIngredient {
  return { id: crypto.randomUUID(), name: '', price: 0, image_url: null, required: false, included: 1, max: 3 };
}

/** Menor quantidade que o cliente pode escolher. */
export const ingredientMin = (ing: ProductIngredient) => (ing.required ? ing.included : 0);

/** Lê a lista salva no banco e descarta o que não for válido. */
export function cleanIngredients(raw: unknown): ProductIngredient[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductIngredient[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const id = typeof r.id === 'string' ? r.id : '';
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    const price = Number(r.price);
    const included = Number(r.included ?? 1);
    const max = Number(r.max ?? included);
    if (!id || !name || !Number.isInteger(price) || price < 0 || !Number.isInteger(included) || !Number.isInteger(max)) continue;
    if (included < 0 || max < Math.max(1, included) || max > INGREDIENT_LIMITS.maxQuantity) continue;
    out.push({
      id,
      name,
      price,
      image_url: typeof r.image_url === 'string' && r.image_url ? r.image_url : null,
      required: r.required === true,
      included,
      max,
    });
  }
  return out.slice(0, INGREDIENT_LIMITS.maxIngredients);
}

/** Valida a escolha do cliente contra o cadastro e devolve as linhas do pedido. Lança erro se algo não bater. */
export function priceIngredients(ingredients: ProductIngredient[], choices: IngredientChoice[] = []): { lines: OrderIngredient[]; extra: number } {
  const byId = new Map(ingredients.map(i => [i.id, i]));
  const seen = new Set<string>();
  const lines: OrderIngredient[] = [];
  let extra = 0;
  for (const choice of choices) {
    const ing = byId.get(choice.id);
    if (!ing || seen.has(choice.id) || !Number.isInteger(choice.quantity)) throw new Error('Ingrediente indisponível. Atualize o cardápio.');
    seen.add(choice.id);
    if (choice.quantity < ingredientMin(ing) || choice.quantity > ing.max) throw new Error(`Quantidade de ${ing.name} indisponível.`);
    if (choice.quantity === ing.included) continue;
    const extraCost = Math.max(0, choice.quantity - ing.included) * ing.price;
    extra += extraCost;
    lines.push({ id: ing.id, name: ing.name, quantity: choice.quantity, included: ing.included, price: ing.price, extraCost });
  }
  // Ordem do cadastro, para o pedido ficar igual ao cardápio.
  const order = new Map(ingredients.map((i, idx) => [i.id, idx]));
  lines.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return { lines, extra };
}

/** Texto curto de cada alteração: "Sem cebola", "+2 bacon", "Menos queijo". */
export function describeIngredient(line: Pick<OrderIngredient, 'name' | 'quantity' | 'included'>): string {
  if (line.quantity === 0) return `Sem ${line.name}`;
  if (line.quantity > line.included) return `+${line.quantity - line.included} ${line.name}`;
  return `${line.quantity}× ${line.name} (menos)`;
}

/* ---- Chave da sacola: "produto::extra1::i:ingrediente=2" ---- */

const ING_PREFIX = 'i:';

export function ingredientKeyParts(choices: IngredientChoice[]): string[] {
  return choices
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(c => `${ING_PREFIX}${c.id}=${c.quantity}`);
}

/** Separa os pedaços da chave da sacola em adicionais, ingredientes e pizza (p:tamanho, h:segundo sabor). */
export function splitCartKey(parts: string[]): { extraIds: string[]; choices: IngredientChoice[]; pizza: { size: 'P' | 'M' | 'G' | 'GG'; halfWith?: string } | null } | null {
  const extraIds: string[] = [];
  const choices: IngredientChoice[] = [];
  let size: 'P' | 'M' | 'G' | 'GG' | null = null;
  let halfWith: string | undefined;
  for (const part of parts) {
    if (part.startsWith(ING_PREFIX)) {
      const m = /^i:([^=]{1,80})=(\d{1,2})$/.exec(part);
      if (!m) return null;
      choices.push({ id: m[1], quantity: Number(m[2]) });
    } else if (part.startsWith('p:')) {
      const m = /^p:(P|M|G|GG)$/.exec(part);
      if (!m || size) return null;
      size = m[1] as 'P' | 'M' | 'G' | 'GG';
    } else if (part.startsWith('h:')) {
      const m = /^h:([a-z0-9-]{1,80})$/.exec(part);
      if (!m || halfWith) return null;
      halfWith = m[1];
    } else extraIds.push(part);
  }
  if (halfWith && !size) return null;
  return { extraIds, choices, pizza: size ? { size, ...(halfWith ? { halfWith } : {}) } : null };
}
