export type ScheduleHour = { day: string; enabled: boolean; open: string; close: string };
import type { ProductIngredient } from './ingredients';
import type { PizzaConfig } from './pizza';
export type ProductExtra = {id:string;name:string;price:number};
export type Product = { id: string; name: string; description: string; price: number; category: string; image: string; originalPrice?:number; isPromo?:boolean; featured?:boolean; serves?:number; extras?:ProductExtra[]; ingredients?:ProductIngredient[]; pizza?:PizzaConfig|null; rating?:number; reviewCount?:number };
export type Restaurant = { id: string; slug: string; name: string; state: string; city: string; address: string; deliveryFee: number; isDemo: boolean; whatsapp?: string | null; pixKey?: string | null; pixName?: string | null; pixCity?: string | null; acceptingOrders?: boolean; description?:string; cuisine?:string; logo?:string|null; cover?:string|null; isOpen?:boolean; openingHours?:ScheduleHour[]; deliveryEnabled?:boolean; pickupEnabled?:boolean; minOrder?:number; estimatedTime?:string; neighborhoods?:string[]; paymentMethods?:('pix'|'cash'|'card')[]; receiptRequired?:boolean; rating?:number; reviewCount?:number; highlighted?:boolean; bannerEnabled?:boolean; bannerImage?:string|null; bannerTitle?:string; bannerInfo?:string; bannerPriceFrom?:number|null; bannerPriceTo?:number|null; bannerLink?:string; premium?:boolean; social?:{instagram:string;facebook:string;tiktok:string}; reservationsEnabled?:boolean; reservationInfo?:string; reservationContact?:string; reservationsPaused?:boolean; chatEnabled?:boolean };
export type Customer = { name: string; phone: string; cep?: string; city?: string; address: string; neighborhood: string; complement: string; notes: string };
export type PublicCatalog = { products: Product[]; restaurant: Restaurant; mode: 'demo' | 'live' };
export const restaurantPath = (slug: string) => `/restaurantes/${encodeURIComponent(slug)}`;
/**
 * Ordem das buscas:
 * 1. Plano "Cadastro ilimitado" em dia (highlighted): da maior para a menor nota do atendimento e,
 *    com a mesma nota, em ordem alfabética.
 * 2. Demais restaurantes: ficam na ordem aleatória sorteada pelo servidor (o sort é estável, então devolver 0
 *    mantém o sorteio).
 * O restaurante modelo fica sempre no fim.
 */
export function compareRestaurantsForSearch(a: Restaurant, b: Restaurant): number {
  if (Boolean(a.isDemo) !== Boolean(b.isDemo)) return a.isDemo ? 1 : -1;
  if (Boolean(a.highlighted) !== Boolean(b.highlighted)) return a.highlighted ? -1 : 1;
  if (!a.highlighted) return 0;
  const ratingDiff = (b.rating ?? 0) - (a.rating ?? 0);
  if (ratingDiff !== 0) return ratingDiff;
  return a.name.localeCompare(b.name, 'pt-BR');
}

/** Embaralha (Fisher–Yates) para a ordem padrão aleatória das buscas. */
export function shuffleRestaurants<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export const demoRestaurant: Restaurant = { id: 'brasa-burger', slug: 'brasa-burger', name: 'Brasa Burger', state: 'DF', city: 'Brasília', address: 'CLS 308, Bloco B, Loja 12 — Asa Sul', deliveryFee: 500, isDemo: true, acceptingOrders: false, description: 'Hambúrgueres artesanais, refeições e bebidas na brasa.', cuisine: 'Hambúrguer Artesanal', cover: 'hero', logo: 'logo', isOpen: true, bannerEnabled: true, bannerImage: '/images/store/banner-prato-da-casa.webp', bannerTitle: 'Prato da casa', bannerInfo: 'Bife na brasa, arroz, feijão e salada.', bannerPriceFrom: 2990, bannerPriceTo: 2490, bannerLink: '/restaurantes/brasa-burger#refeicao-prato-da-casa' };
export const demoProducts: Product[] = [
 { id: 'brasa-bacon', name: 'Brasa Bacon', description: 'Burger 180 g, cheddar e bacon.', price: 3490, category: 'Lanches', image: 'burger' },
 { id: 'prato-da-casa', name: 'Prato da casa', description: 'Bife na brasa, arroz, feijão e salada.', price: 2490, originalPrice: 2990, isPromo: true, category: 'Refeições', image: 'meal' },
 { id: 'batata-crocante', name: 'Batata crocante', description: 'Porção individual.', price: 1200, category: 'Lanches', image: 'fries' },
 { id: 'combo-brasa', name: 'Combo Brasa', description: 'Brasa Bacon, batata e refrigerante.', price: 4590, category: 'Combos', image: 'combo' },
 { id: 'refrigerante-lata', name: 'Refrigerante lata', description: 'Lata 350 ml bem gelada.', price: 600, category: 'Bebidas', image: 'drink' },
];
export const states = [ ['AC','Acre'],['AL','Alagoas'],['AP','Amapá'],['AM','Amazonas'],['BA','Bahia'],['CE','Ceará'],['DF','Distrito Federal'],['ES','Espírito Santo'],['GO','Goiás'],['MA','Maranhão'],['MT','Mato Grosso'],['MS','Mato Grosso do Sul'],['MG','Minas Gerais'],['PA','Pará'],['PB','Paraíba'],['PR','Paraná'],['PE','Pernambuco'],['PI','Piauí'],['RJ','Rio de Janeiro'],['RN','Rio Grande do Norte'],['RS','Rio Grande do Sul'],['RO','Rondônia'],['RR','Roraima'],['SC','Santa Catarina'],['SP','São Paulo'],['SE','Sergipe'],['TO','Tocantins'] ];

export const RESTAURANT_CATEGORIES = [
 'Hamburgueria',
 'Lanchonete',
 'Pizzaria',
 'Fast Food',
 'Pastelaria e Salgados',
 'Cachorro-quente',
 'Frango Frito',
 'Açaí e Sorvetes',
 'Espetinhos e Churrasco',
 'Árabe e Esfihas',
 'Comida Mexicana',
 'Japonesa e Sushi',
 'Restaurante',
 'Comida brasileira',
 'Marmitaria',
 'Cafeteria',
 'Padaria e Confeitaria',
 'Saudável',
 'Doces e sobremesas',
 'Bebidas',
 'Outros',
] as const;

export const MASTER_PLAN_OPTIONS = [
 { id: 'none', label: 'Plano Padrão / Gratuito (até 10 itens)', shortLabel: 'Padrão (até 10 itens)', itemLimit: 10 as number | null, monthlyPrice: 0 },
 { id: 'plano-20-itens', label: 'Até 20 itens — R$ 19,90/mês', shortLabel: 'Até 20 itens', itemLimit: 20 as number | null, monthlyPrice: 19.9 },
 { id: 'plano-50-itens', label: 'Até 50 itens — R$ 49,90/mês', shortLabel: 'Até 50 itens', itemLimit: 50 as number | null, monthlyPrice: 49.9 },
 { id: 'plano-ilimitado', label: 'Cadastro ilimitado — R$ 119,90/mês', shortLabel: 'Cadastro ilimitado', itemLimit: null as number | null, monthlyPrice: 119.9 },
] as const;

export const MASTER_SERVICE_OPTIONS = [
 { id: 'criacao-imagens', label: 'Criação de imagens para restaurante — R$ 74,90', shortLabel: 'Criação de imagens (HD)' },
 { id: 'configuracao-restaurante', label: 'Configuração do restaurante — R$ 149,90', shortLabel: 'Configuração do restaurante' },
 { id: 'destaque-restaurante', label: 'Destaque do restaurante — R$ 49,90', shortLabel: 'Destaque do restaurante' },
] as const;
export const money = (cents: number) => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
export function formatPhone(value: string) { const n=value.replace(/\D/g,'').slice(0,11); return n.length>6?`(${n.slice(0,2)}) ${n.slice(2,n.length>10?7:6)}-${n.slice(n.length>10?7:6)}`:n.length>2?`(${n.slice(0,2)}) ${n.slice(2)}`:n; }
export function pixPayload(key:string,name:string,city:string,total:number) {
 const field=(id:string,value:string)=>id+String(value.length).padStart(2,'0')+value;
 const clean=(v:string,max:number)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9 ]/g,'').toUpperCase().slice(0,max);
 let data=field('00','01')+field('26',field('00','br.gov.bcb.pix')+field('01',key))+field('52','0000')+field('53','986')+field('54',(total/100).toFixed(2))+field('58','BR')+field('59',clean(name,25))+field('60',clean(city,15))+field('62',field('05','***'))+'6304';
 let crc=0xffff; for(let i=0;i<data.length;i++){crc^=data.charCodeAt(i)<<8;for(let j=0;j<8;j++)crc=(crc&0x8000)?(crc<<1)^0x1021:crc<<1;crc&=0xffff;} return data+crc.toString(16).toUpperCase().padStart(4,'0');
}

const WEEKDAY_ORDER = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
const EN_TO_PT_DAY: Record<string, string> = {
 Mon: 'Segunda',
 Tue: 'Terça',
 Wed: 'Quarta',
 Thu: 'Quinta',
 Fri: 'Sexta',
 Sat: 'Sábado',
 Sun: 'Domingo',
};

function parseTimeToMinutes(hhmm: string): number | null {
 const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
 if (!m) return null;
 const h = Number(m[1]);
 const min = Number(m[2]);
 if (h < 0 || h > 23 || min < 0 || min > 59) return null;
 return h * 60 + min;
}

export function hasEnabledHours(openingHours?: ScheduleHour[] | null): boolean {
 return Boolean(openingHours && openingHours.some(h => h.enabled && h.open && h.close));
}

/**
 * Quando houver pelo menos um dia de horário de funcionamento habilitado,
 * calcula automaticamente se o restaurante está Aberto ou Fechado no horário atual de Brasília.
 */
export function isOpenNowByHours(
 openingHours?: ScheduleHour[] | null,
 fallbackIsOpen = true,
 now: Date = new Date()
): boolean {
 if (!openingHours?.length || !hasEnabledHours(openingHours)) {
  return fallbackIsOpen;
 }

 const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
 }).formatToParts(now);

 const wk = parts.find(p => p.type === 'weekday')?.value || 'Mon';
 const rawHour = Number(parts.find(p => p.type === 'hour')?.value || '0');
 const hour = rawHour === 24 ? 0 : rawHour;
 const minute = Number(parts.find(p => p.type === 'minute')?.value || '0');
 const nowMinutes = hour * 60 + minute;

 const todayName = EN_TO_PT_DAY[wk] || 'Segunda';
 const todayIdx = WEEKDAY_ORDER.indexOf(todayName as (typeof WEEKDAY_ORDER)[number]);
 const yesterdayName = WEEKDAY_ORDER[(todayIdx + 6) % 7];

 // Verifica se o turno da madrugada do dia anterior ainda está em aberto
 const yesterday = openingHours.find(h => h.day === yesterdayName);
 if (yesterday?.enabled) {
  const yOpen = parseTimeToMinutes(yesterday.open);
  const yClose = parseTimeToMinutes(yesterday.close);
  if (yOpen !== null && yClose !== null && yClose < yOpen && nowMinutes <= yClose) {
   return true;
  }
 }

 const today = openingHours.find(h => h.day === todayName);
 if (!today?.enabled) return false;

 const openMin = parseTimeToMinutes(today.open);
 const closeMin = parseTimeToMinutes(today.close);
 if (openMin === null || closeMin === null) return false;

 if (openMin <= closeMin) {
  return nowMinutes >= openMin && nowMinutes <= closeMin;
 }
 // Fechamento após a meia-noite (ex.: 18:00 até 02:00)
 return nowMinutes >= openMin;
}

/** Cardápio de exemplo: só ele usa a arte de exemplo quando não tem logo ou capa enviados. */
export const DEMO_RESTAURANT_ID = 'brasa-burger';
/** Logo a exibir: o enviado pelo restaurante ou a arte "Seu novo visual aqui". */
export const restaurantLogoKind = (logo: string | null | undefined, id?: string | null) => logo || (id === DEMO_RESTAURANT_ID ? 'logo' : 'placeholder-logo');
/** Capa a exibir: a enviada pelo restaurante ou a arte "Seu novo visual aqui". */
/** Imagem do banner promocional: a enviada, a capa ou a arte "Seu novo visual aqui". */
export const restaurantBannerKind = (image: string | null | undefined, cover: string | null | undefined, id?: string | null) =>
  image || cover || (id === DEMO_RESTAURANT_ID ? '/images/store/banner-prato-da-casa.webp' : 'placeholder-banner');
export const restaurantCoverKind = (cover: string | null | undefined, id?: string | null) => cover || (id === DEMO_RESTAURANT_ID ? 'hero' : 'placeholder-cover');

/** Link do Google Maps (abre o app no celular) para o endereço informado no cadastro do restaurante. */
export function restaurantMapsUrl(r: Pick<Restaurant, 'name' | 'address' | 'city' | 'state'>) {
  const place = [r.address?.trim() || r.name, r.city, r.state, 'Brasil'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}
