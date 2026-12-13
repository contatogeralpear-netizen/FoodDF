import 'server-only';
import { cache } from 'react';
import { database, hasDatabase } from './supabase';

/** Valores em centavos. Cada linha reúne pelo menos `minimo_restaurantes` restaurantes reais. */
export type PriceStat = {
  uf: string;
  cidade?: string | null;
  restaurantes: number;
  itens?: number;
  media: number;
  mediana: number;
  faixa_de: number;
  faixa_ate: number;
};

export type CategoryStat = { categoria: string; restaurantes: number; participacao: number };

export type MarketIndex = {
  gerado_em: string;
  minimo_restaurantes: number;
  restaurantes_ativos: number;
  hamburguer: PriceStat[];
  pizza_grande: PriceStat[];
  categorias: { periodo_de: string; periodo_ate: string; itens: CategoryStat[] };
};

const isList = (value: unknown) => Array.isArray(value);

function parse(value: unknown): MarketIndex | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const categories = v.categorias as Record<string, unknown> | undefined;
  if (!isList(v.hamburguer) || !isList(v.pizza_grande) || !categories || !isList(categories.itens)) return null;
  if (typeof v.minimo_restaurantes !== 'number' || typeof v.restaurantes_ativos !== 'number') return null;
  return v as unknown as MarketIndex;
}

/** Lê o índice agregado. Devolve null quando o banco não está configurado ou não responde. */
export const getMarketIndex = cache(async (): Promise<MarketIndex | null> => {
  if (!hasDatabase()) return null;
  try {
    const { data, error } = await database().rpc('market_index').abortSignal(AbortSignal.timeout(8000));
    if (error) return null;
    return parse(data);
  } catch {
    return null;
  }
});

export const indicatorsWithData = (index: MarketIndex) =>
  [index.hamburguer.length > 0, index.pizza_grande.length > 0, index.categorias.itens.length > 0].filter(Boolean).length;

/** A página só entra no Google quando pelo menos 2 dos 3 indicadores já têm dados reais. */
export const indexIsPublic = (index: MarketIndex | null): index is MarketIndex => Boolean(index && indicatorsWithData(index) >= 2);

const reais = (cents: number) => (cents / 100).toFixed(2);
const csvCell = (value: string | number | null | undefined) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function marketCsv(index: MarketIndex) {
  const header = ['indicador', 'uf', 'cidade', 'categoria', 'restaurantes', 'media_reais', 'mediana_reais', 'faixa_de_reais', 'faixa_ate_reais', 'participacao_pct', 'periodo_de', 'periodo_ate', 'gerado_em'];
  const rows: (string | number | null | undefined)[][] = [];
  for (const s of index.hamburguer) rows.push(['preco_hamburguer', s.uf, '', '', s.restaurantes, reais(s.media), reais(s.mediana), reais(s.faixa_de), reais(s.faixa_ate), '', '', '', index.gerado_em]);
  for (const s of index.pizza_grande) rows.push(['preco_pizza_grande', s.uf, s.cidade || '', '', s.restaurantes, reais(s.media), reais(s.mediana), reais(s.faixa_de), reais(s.faixa_ate), '', '', '', index.gerado_em]);
  for (const c of index.categorias.itens) rows.push(['categorias_mais_procuradas', '', '', c.categoria, c.restaurantes, '', '', '', '', c.participacao, index.categorias.periodo_de, index.categorias.periodo_ate, index.gerado_em]);
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\n') + '\n';
}
