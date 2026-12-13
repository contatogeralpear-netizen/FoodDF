/** Bate-papo "WhatsApp" do FOODDF (plano Ilimitado): tipos e utilidades do cliente e do painel. */

export type ChatSender = 'customer' | 'restaurant';

export type ChatMessage = { id: number; sender: ChatSender; body: string; createdAt: string };

export type ChatThread = {
  id: string;
  restaurant_id: string;
  customer_name: string;
  customer_phone: string;
  last_message: string;
  last_sender: ChatSender;
  last_message_at: string;
  restaurant_unread: number;
  customer_unread: number;
  restaurant_read_at: string | null;
  customer_read_at: string | null;
  created_at: string;
};

export const CHAT_MAX_LENGTH = 1000;

export const DEFAULT_QUICK_REPLIES = [
  'Olá! Obrigado pelo contato. Como podemos ajudar?',
  'Aceitamos Pix, cartão e dinheiro.',
  'Seu pedido já está sendo preparado!',
];

const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const keyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

export const chatTime = (iso: string) => timeFmt.format(new Date(iso));

/** "Hoje", "Ontem" ou a data, para separar as mensagens por dia. */
export function chatDay(iso: string, now = new Date()) {
  const key = keyFmt.format(new Date(iso));
  if (key === keyFmt.format(now)) return 'Hoje';
  if (key === keyFmt.format(new Date(now.getTime() - 86400000))) return 'Ontem';
  return dayFmt.format(new Date(iso));
}

/** Horário curto da lista de conversas: hora se for hoje, senão a data. */
export function chatListTime(iso: string, now = new Date()) {
  const day = chatDay(iso, now);
  return day === 'Hoje' ? chatTime(iso) : day;
}

export const chatDayKey = (iso: string) => keyFmt.format(new Date(iso));

/** Junta mensagens novas às que já existem, sem repetir. */
export function mergeMessages(old: ChatMessage[], incoming: ChatMessage[]) {
  if (!incoming.length) return old;
  const seen = new Set(old.map(m => m.id));
  const merged = [...old, ...incoming.filter(m => !seen.has(m.id))];
  return merged.sort((a, b) => a.id - b.id);
}

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() || '')
    .join('') || '?';
