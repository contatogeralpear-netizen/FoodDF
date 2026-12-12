import { ingredientNameKey } from './ingredient-catalog';
import type { ProductIngredient } from './ingredients';

/**
 * Custos de um produto (só o restaurante vê). Valores em centavos.
 * Nenhum campo é obrigatório: o que ficar vazio conta como zero.
 */
export type ProductCosting = {
  /** Custos fixos por unidade vendida. */
  packaging: number;
  energy: number;
  gas: number;
  /** Tempo de preparo em minutos e quanto custa 1 hora de trabalho. */
  prep_minutes: number;
  labor_hour: number;
  /** Margem de lucro desejada, em % sobre o preço de venda (0 a 95). */
  margin: number | null;
};

/** Custo de cada unidade de ingrediente no restaurante, pela chave do nome (o mesmo ingrediente vale para todos os produtos). */
export type IngredientCosts = Record<string, number>;

export const COST_LIMITS = { maxMoney: 1_000_000, maxMinutes: 600, maxMargin: 95 } as const;

export function emptyCosting(): ProductCosting {
  return { packaging: 0, energy: 0, gas: 0, prep_minutes: 0, labor_hour: 0, margin: null };
}

const int = (v: unknown, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
};

/** Normaliza o que vem do banco (ou de um rascunho) para um custo válido. */
export function cleanCosting(raw: Partial<ProductCosting> | null | undefined): ProductCosting {
  const c = raw || {};
  const margin = c.margin === null || c.margin === undefined || (c.margin as unknown) === '' ? null : Number(c.margin);
  return {
    packaging: int(c.packaging, COST_LIMITS.maxMoney),
    energy: int(c.energy, COST_LIMITS.maxMoney),
    gas: int(c.gas, COST_LIMITS.maxMoney),
    prep_minutes: int(c.prep_minutes, COST_LIMITS.maxMinutes),
    labor_hour: int(c.labor_hour, COST_LIMITS.maxMoney),
    margin: margin !== null && Number.isFinite(margin) ? Math.min(Math.max(margin, 0), COST_LIMITS.maxMargin) : null,
  };
}

export function isEmptyCosting(c: ProductCosting) {
  return !c.packaging && !c.energy && !c.gas && !c.prep_minutes && !c.labor_hour && c.margin === null;
}

export const ingredientCost = (costs: IngredientCosts | undefined, name: string) => costs?.[ingredientNameKey(name)] || 0;

export const clampMoney = (v: number) => int(v, COST_LIMITS.maxMoney);

export type CostBreakdown = {
  ingredients: number;
  packaging: number;
  energy: number;
  gas: number;
  labor: number;
  total: number;
  /** Quantos ingredientes ainda estão sem custo informado. */
  missing: number;
};

/** Custo de uma unidade do produto, como ele vem (ingredientes inclusos). */
export function productCost(ingredients: ProductIngredient[], c: ProductCosting | undefined, ingCosts: IngredientCosts | undefined): CostBreakdown {
  const costing = c || emptyCosting();
  let ing = 0;
  let missing = 0;
  for (const i of ingredients) {
    const unit = ingredientCost(ingCosts, i.name);
    if (i.included > 0 && !unit) missing++;
    ing += unit * i.included;
  }
  const labor = Math.round((costing.prep_minutes / 60) * costing.labor_hour);
  const total = ing + costing.packaging + costing.energy + costing.gas + labor;
  return { ingredients: ing, packaging: costing.packaging, energy: costing.energy, gas: costing.gas, labor, total, missing };
}

/** Preço sugerido para atingir a margem (margem sobre o preço de venda). */
export function suggestedPrice(cost: number, margin: number | null) {
  if (!cost || margin === null || margin >= 100) return 0;
  return Math.ceil(cost / (1 - margin / 100) / 10) * 10; // arredonda para cima em 10 centavos
}

/** Margem real (%) e lucro por unidade com o preço de venda informado. */
export function realMargin(price: number, cost: number) {
  if (!price) return { profit: 0, margin: 0 };
  const profit = price - cost;
  return { profit, margin: (profit / price) * 100 };
}

/** Custo de um item vendido: custo do produto + ingredientes a mais (ou a menos) que o cliente escolheu. */
export function orderItemCost(
  item: { quantity: number; ingredients?: { name: string; quantity: number; included: number }[] },
  product: { ingredients?: ProductIngredient[] } | undefined,
  c: ProductCosting | undefined,
  ingCosts: IngredientCosts | undefined
) {
  if (!product) return 0;
  const base = productCost(product.ingredients || [], c, ingCosts).total;
  const diff = (item.ingredients || []).reduce((s, i) => s + (i.quantity - i.included) * ingredientCost(ingCosts, i.name), 0);
  return Math.max(0, base + diff) * (item.quantity || 1);
}

export const pct = (n: number) => `${n.toFixed(1).replace('.', ',')}%`;
