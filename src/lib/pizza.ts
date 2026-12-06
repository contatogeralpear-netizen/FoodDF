/**
 * Pizzas: tamanhos P, M, G e GG (opcional), cada um com número de pedaços e preço por pedaço.
 * O cliente vê sempre o valor da pizza inteira (pedaços × preço do pedaço).
 *
 * Meio a meio: metade dos pedaços de um sabor e metade do outro, no mesmo tamanho.
 * Valor = (pedaços/2 × pedaço do sabor 1) + (pedaços/2 × pedaço do sabor 2).
 */
export type PizzaSizeId = 'P' | 'M' | 'G' | 'GG';

export const PIZZA_SIZES: { id: PizzaSizeId; label: string; slices: number }[] = [
  { id: 'P', label: 'Pequena', slices: 4 },
  { id: 'M', label: 'Média', slices: 6 },
  { id: 'G', label: 'Grande', slices: 8 },
  { id: 'GG', label: 'Gigante', slices: 12 },
];

export const PIZZA_LIMITS = { minSlices: 2, maxSlices: 16, maxSlicePrice: 50000 } as const;

export const PIZZA_GIFTS = ['Refrigerante 1 L', 'Refrigerante 2 L', 'Refrigerante 2,5 L'] as const;
export type PizzaGift = typeof PIZZA_GIFTS[number];
export const pizzaGift = (value: unknown) => PIZZA_GIFTS.find(gift => gift === value);

export type PizzaSize = { id: PizzaSizeId; slices: number; slicePrice: number; gift?: PizzaGift };
export type PizzaConfig = { sizes: PizzaSize[]; allowHalf: boolean };
export type PizzaChoice = { size: PizzaSizeId; halfWith?: string };
export type OrderPizza = {
  gift?: PizzaGift;
  size: PizzaSizeId;
  sizeLabel: string;
  slices: number;
  flavors: { id: string; name: string; slices: number; slicePrice: number }[];
};

export const sizeLabel = (id: string) => PIZZA_SIZES.find(s => s.id === id)?.label || id;
export const wholePrice = (size: PizzaSize) => size.slices * size.slicePrice;

export function newPizza(): PizzaConfig {
  return { sizes: PIZZA_SIZES.slice(0, 3).map(s => ({ id: s.id, slices: s.slices, slicePrice: 0 })), allowHalf: true };
}

/** Lê o que está salvo no banco; devolve null se o produto não for pizza. */
export function cleanPizza(raw: unknown): PizzaConfig | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.sizes)) return null;
  const sizes: PizzaSize[] = [];
  for (const def of PIZZA_SIZES) {
    const s = r.sizes.find(x => x && typeof x === 'object' && (x as Record<string, unknown>).id === def.id) as Record<string, unknown> | undefined;
    if (!s) continue;
    const slices = Number(s.slices);
    const slicePrice = Number(s.slicePrice);
    if (!validSlices(slices) || !Number.isInteger(slicePrice) || slicePrice < 1 || slicePrice > PIZZA_LIMITS.maxSlicePrice) continue;
    const gift = pizzaGift(s.gift);
    sizes.push({ id: def.id, slices, slicePrice, ...(gift && { gift }) });
  }
  return sizes.length ? { sizes, allowHalf: r.allowHalf === true } : null;
}

export const validSlices = (n: number) => Number.isInteger(n) && n >= PIZZA_LIMITS.minSlices && n <= PIZZA_LIMITS.maxSlices && n % 2 === 0;

/** Menor valor de pizza inteira ("a partir de"). */
export const pizzaFromPrice = (pizza: PizzaConfig) => Math.min(...pizza.sizes.map(wholePrice));

type PizzaProduct = { id: string; name: string; pizza?: PizzaConfig | null };

/** Calcula a pizza escolhida. Lança erro se o tamanho ou o segundo sabor não estiverem disponíveis. */
export function pricePizza(product: PizzaProduct, choice: PizzaChoice, other?: PizzaProduct | null): { price: number; line: OrderPizza; name: string } {
  const size = product.pizza?.sizes.find(s => s.id === choice.size);
  if (!product.pizza || !size) throw new Error(`Tamanho indisponível para ${product.name}. Atualize o cardápio.`);
  const gift = pizzaGift(size.gift);
  const giftLabel = gift ? ` · Brinde: ${gift}` : '';
  if (!choice.halfWith) {
    return {
      price: wholePrice(size),
      line: { size: size.id, sizeLabel: sizeLabel(size.id), slices: size.slices, ...(gift && { gift }), flavors: [{ id: product.id, name: product.name, slices: size.slices, slicePrice: size.slicePrice }] },
      name: `${product.name} (${sizeLabel(size.id)}, ${size.slices} pedaços)${giftLabel}`,
    };
  }
  const otherSize = other?.pizza?.sizes.find(s => s.id === choice.size);
  if (!other || other.id === product.id || !otherSize || !product.pizza.allowHalf || !other.pizza?.allowHalf) {
    throw new Error('Meio a meio indisponível para estes sabores. Atualize o cardápio.');
  }
  const half = size.slices / 2;
  return {
    price: half * size.slicePrice + half * otherSize.slicePrice,
    line: {
      size: size.id,
      sizeLabel: sizeLabel(size.id),
      ...(gift && { gift }),
      slices: size.slices,
      flavors: [
        { id: product.id, name: product.name, slices: half, slicePrice: size.slicePrice },
        { id: other.id, name: other.name, slices: half, slicePrice: otherSize.slicePrice },
      ],
    },
    name: `Pizza meio a meio (${sizeLabel(size.id)}, ${size.slices} pedaços): ½ ${product.name} + ½ ${other.name}${giftLabel}`,
  };
}

/* ---- Chave da sacola: "produto::p:G::h:outroSabor::extra::i:ing=2" ---- */

export function pizzaKeyParts(choice?: PizzaChoice | null): string[] {
  if (!choice) return [];
  return [`p:${choice.size}`, ...(choice.halfWith ? [`h:${choice.halfWith}`] : [])];
}
