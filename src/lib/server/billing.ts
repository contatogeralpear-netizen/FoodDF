import 'server-only';

export type Quote = {
  error?: string;
  offer_id: string;
  offer_kind: 'service' | 'plan';
  title: string;
  list_price: number;
  discount: number;
  amount: number;
  coupon_code: string | null;
  coupon_label: string | null;
  purchase_id?: string;
};

export const OFFER_IDS = ['criacao-imagens', 'configuracao-restaurante', 'destaque-restaurante', 'plano-20-itens', 'plano-50-itens', 'plano-ilimitado'] as const;
export const isUuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const toCents = (value: number | undefined | null) => Math.round((value || 0) * 100);

export async function readJson(request: Request, maxBytes = 4096): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}
