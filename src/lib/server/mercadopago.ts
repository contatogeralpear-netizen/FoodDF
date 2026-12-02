import 'server-only';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

// Integração Mercado Pago (produção). Credenciais só no servidor:
//   MP_ACCESS_TOKEN     — Access Token de produção (variável Sensitive na Vercel)
//   MP_WEBHOOK_SECRET   — assinatura secreta dos webhooks (Suas integrações → Webhooks)
const API = 'https://api.mercadopago.com';

export function canUseMercadoPago() {
  return Boolean(process.env.MP_ACCESS_TOKEN);
}

export class MercadoPagoError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function mp<T>(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error('MP_ACCESS_TOKEN not configured');
  const response = await fetch(`${API}${path}`, {
    method: init.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.method && init.method !== 'GET' ? { 'X-Idempotency-Key': init.idempotencyKey || randomUUID() } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new MercadoPagoError(`Mercado Pago ${init.method || 'GET'} ${path.split('?')[0]} -> ${response.status}`, response.status);
  return (await response.json()) as T;
}

const reais = (cents: number) => Math.round(cents) / 100;

/** Pagamento avulso (Checkout Pro: Pix, cartão, boleto conforme a conta). */
export function createPreference(input: { purchaseId: string; title: string; amount: number; payerEmail?: string | null; siteUrl: string }) {
  return mp<{ id: string; init_point: string }>('/checkout/preferences', {
    method: 'POST',
    idempotencyKey: `pref-${input.purchaseId}`,
    body: {
      items: [{ id: input.purchaseId, title: input.title, quantity: 1, unit_price: reais(input.amount), currency_id: 'BRL' }],
      external_reference: input.purchaseId,
      ...(input.payerEmail ? { payer: { email: input.payerEmail } } : {}),
      back_urls: {
        success: `${input.siteUrl}/painel?pagamento=aprovado`,
        pending: `${input.siteUrl}/painel?pagamento=pendente`,
        failure: `${input.siteUrl}/painel?pagamento=falhou`,
      },
      auto_return: 'approved',
      notification_url: `${input.siteUrl}/api/billing/webhook?source_news=webhooks`,
      statement_descriptor: 'FOODDF',
      metadata: { purchase_id: input.purchaseId },
    },
  });
}

/** Assinatura mensal sem plano associado: o cliente autoriza o cartão no init_point. */
export function createPreapproval(input: { purchaseId: string; title: string; amount: number; payerEmail: string; siteUrl: string }) {
  return mp<{ id: string; init_point: string; status: string }>('/preapproval', {
    method: 'POST',
    idempotencyKey: `pre-${input.purchaseId}`,
    body: {
      reason: `FOODDF · ${input.title}`,
      external_reference: input.purchaseId,
      payer_email: input.payerEmail,
      auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: reais(input.amount), currency_id: 'BRL' },
      back_url: `${input.siteUrl}/painel?assinatura=retorno`,
      status: 'pending',
    },
  });
}

export type MpPayment = { id: number; status: string; external_reference?: string | null; transaction_amount?: number; date_approved?: string | null; metadata?: { preapproval_id?: string } | null; point_of_interaction?: { transaction_data?: { subscription_id?: string } } };
export type MpPreapproval = { id: string; status: string; external_reference?: string | null; next_payment_date?: string | null };
export type MpAuthorizedPayment = { id: number; preapproval_id: string; status: string; transaction_amount?: number; debit_date?: string | null; payment?: { id?: number; status?: string } | null };

export const getPayment = (id: string) => mp<MpPayment>(`/v1/payments/${encodeURIComponent(id)}`);
export const getPreapproval = (id: string) => mp<MpPreapproval>(`/preapproval/${encodeURIComponent(id)}`);
export const getAuthorizedPayment = (id: string) => mp<MpAuthorizedPayment>(`/authorized_payments/${encodeURIComponent(id)}`);
export const cancelPreapproval = (id: string) =>
  mp<MpPreapproval>(`/preapproval/${encodeURIComponent(id)}`, { method: 'PUT', body: { status: 'cancelled' }, idempotencyKey: `cancel-${id}` });

/** Estorno total de um pagamento avulso (devolve o valor ao cliente pelo mesmo meio de pagamento). */
export const refundPayment = (id: string) =>
  mp<{ id: number; status: string; amount?: number }>(`/v1/payments/${encodeURIComponent(id)}/refunds`, {
    method: 'POST',
    body: {},
    idempotencyKey: `refund-${id}`,
  });

/**
 * Confere a assinatura do webhook (cabeçalhos x-signature e x-request-id).
 * Modelo assinado: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" com HMAC-SHA256 da chave secreta.
 * Sem MP_WEBHOOK_SECRET configurado devolve null (o webhook ainda consulta tudo na API antes de agir).
 */
export function verifyWebhookSignature(request: Request, dataId: string | null): boolean | null {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return null;
  const header = request.headers.get('x-signature') || '';
  const requestId = request.headers.get('x-request-id') || '';
  const parts = Object.fromEntries(header.split(',').map(p => p.trim().split('=') as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  let manifest = '';
  if (dataId) manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${parts.ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
