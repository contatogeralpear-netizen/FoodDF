import 'server-only';
import type { AdminRestaurant } from '@/lib/admin';
import { compareRestaurantsForSearch, isOpenNowByHours, shuffleRestaurants, type PublicCatalog, type Restaurant } from '@/lib/domain';
import { getProductRatings, getRestaurantRatings } from './reviews';
import { cleanIngredients } from '@/lib/ingredients';
import { cleanPizza, pizzaFromPrice } from '@/lib/pizza';
import { socialUrl } from '@/lib/reservations';
const CATALOG_TIMEOUT_MS = 4000;
const publicFields='id,slug,name,state,city,address,delivery_fee,whatsapp,pix_key,pix_name,pix_city,accepting_orders,is_demo,description,cuisine,logo_url,cover_url,is_open,opening_hours,delivery_enabled,pickup_enabled,min_order,estimated_time,neighborhoods,payment_methods,receipt_required,neighborhood,complement,banner_enabled,banner_image_url,banner_title,banner_info,banner_price_from,banner_price_to,banner_link,social_instagram,social_facebook,social_tiktok,reservations_enabled,reservation_info,reservation_contact,reservations_paused,chat_enabled';
function publicRestaurant(r:AdminRestaurant):Restaurant{return {id:r.id,slug:r.slug,name:r.name,state:r.state,city:r.city,address:[r.address,...[r.complement,r.neighborhood].filter(v=>v&&!r.address.toLocaleLowerCase('pt-BR').includes(v.toLocaleLowerCase('pt-BR')))].filter(Boolean).join(', '),deliveryFee:r.delivery_fee,whatsapp:r.whatsapp,pixKey:r.pix_key,pixName:r.pix_name,pixCity:r.pix_city,isDemo:r.is_demo,acceptingOrders:canCreateOrders()&&Boolean(r.whatsapp),description:r.description,cuisine:r.cuisine,logo:r.logo_url,cover:r.cover_url,isOpen:isOpenNowByHours(r.opening_hours,r.is_open),openingHours:r.opening_hours,deliveryEnabled:r.delivery_enabled,pickupEnabled:r.pickup_enabled,minOrder:r.min_order,estimatedTime:r.estimated_time,neighborhoods:r.neighborhoods,paymentMethods:r.payment_methods?.filter((method): method is 'pix'|'cash'|'card' => method==='pix'||method==='cash'||method==='card'),receiptRequired:r.receipt_required,rating:undefined,reviewCount:0,bannerEnabled:Boolean(r.banner_enabled),bannerImage:r.banner_image_url||null,bannerTitle:r.banner_title||'',bannerInfo:r.banner_info||'',bannerPriceFrom:r.banner_price_from??null,bannerPriceTo:r.banner_price_to??null,bannerLink:r.banner_link||'',social:{instagram:socialUrl.instagram(r.social_instagram||''),facebook:socialUrl.facebook(r.social_facebook||''),tiktok:socialUrl.tiktok(r.social_tiktok||'')},reservationsEnabled:r.reservations_enabled!==false,reservationInfo:r.reservation_info||'',reservationContact:r.reservation_contact||'',reservationsPaused:r.reservations_paused===true,chatEnabled:r.chat_enabled!==false};}
import { canCreateOrders, database, hasDatabase } from './supabase';

export class RestaurantNotFoundError extends Error {
  constructor() { super('Restaurant not found'); }
}

export const demoProducts = [
  { id: 'brasa-bacon', name: 'Brasa Bacon', description: 'Burger 180 g, cheddar e bacon.', price: 3490, category: 'Lanches', image: 'burger' },
  { id: 'prato-da-casa', name: 'Prato da casa', description: 'Bife na brasa, arroz, feijão e salada.', price: 2490, originalPrice: 2990, isPromo: true, category: 'Refeições', image: 'meal' },
  { id: 'batata-crocante', name: 'Batata crocante', description: 'Porção individual.', price: 1200, category: 'Lanches', image: 'fries' },
  { id: 'combo-brasa', name: 'Combo Brasa', description: 'Brasa Bacon, batata e refrigerante.', price: 4590, category: 'Combos', image: 'combo' },
  { id: 'refrigerante-lata', name: 'Refrigerante lata', description: 'Lata 350 ml bem gelada.', price: 600, category: 'Bebidas', image: 'drink' },
];

export const demoRestaurant: Restaurant = { id: 'brasa-burger', slug: 'brasa-burger', name: 'Brasa Burger', state: 'DF', city: 'Brasília', address: 'CLS 308, Bloco B, Loja 12 — Asa Sul', deliveryFee: 500, isDemo: true, whatsapp: '5561982429847', pixKey: null, pixName: null, pixCity: null, description: 'Hambúrgueres artesanais, refeições e bebidas na brasa.', cuisine: 'Hambúrguer Artesanal', cover: 'hero', logo: 'logo', isOpen: true, acceptingOrders: false, bannerEnabled: true, bannerImage: '/images/store/banner-prato-da-casa.webp', bannerTitle: 'Prato da casa', bannerInfo: 'Bife na brasa, arroz, feijão e salada.', bannerPriceFrom: 2990, bannerPriceTo: 2490, bannerLink: '/restaurantes/brasa-burger#refeicao-prato-da-casa' };

export async function getCatalog(identifier = 'brasa-burger'): Promise<PublicCatalog> {
  if (!hasDatabase()) {
    if (identifier !== demoRestaurant.id) throw new RestaurantNotFoundError();
    return { products: demoProducts, restaurant: demoRestaurant, mode: 'demo' as const };
  }
  if (!/^[a-z0-9-]{1,100}$/.test(identifier)) throw new RestaurantNotFoundError();
  const db = database();
  const restaurantResult = await db.from('restaurants').select(publicFields).or(`id.eq.${identifier},slug.eq.${identifier}`).eq('active', true).eq('status', 'published').abortSignal(AbortSignal.timeout(CATALOG_TIMEOUT_MS)).maybeSingle();
  if (restaurantResult.error) throw new Error('Restaurants unavailable');
  if (!restaurantResult.data) throw new RestaurantNotFoundError();
  const r = restaurantResult.data as unknown as AdminRestaurant;
  const [productResult, storeRating, mealRatingsMap, premiumResult] = await Promise.all([
    db.from('products').select('id,name,description,price,category,image,image_url,promo_price,is_promo,featured,serves,extras,ingredients,pizza').eq('restaurant_id', r.id).eq('active', true).order('sort_order').abortSignal(AbortSignal.timeout(CATALOG_TIMEOUT_MS)),
    getRestaurantRatings(r.id).catch(() => ({ rating: 0, reviewCount: 0 })),
    getProductRatings(r.id).catch(() => ({} as Record<string, { rating: number; reviewCount: number }>)),
    // Redes sociais e Reservas só aparecem no plano "Cadastro ilimitado".
    Promise.resolve(db.rpc('fooddf_has_unlimited_plan', { rid: r.id }).abortSignal(AbortSignal.timeout(CATALOG_TIMEOUT_MS))).catch(() => ({ data: false })),
  ]);
  if (productResult.error) throw new Error('Catalog unavailable');
  const pubRest = publicRestaurant(r);
  pubRest.premium = premiumResult.data === true;
  if (!pubRest.premium) {
    pubRest.social = undefined;
    pubRest.reservationsEnabled = false;
    pubRest.chatEnabled = false;
  }
  if (storeRating.reviewCount > 0) {
    pubRest.rating = storeRating.rating;
    pubRest.reviewCount = storeRating.reviewCount;
  }
  return {
    products: productResult.data.map(p => {
      const pizza = cleanPizza(p.pizza);
      return {
      ...p,
      pizza,
      price: pizza ? pizzaFromPrice(pizza) : p.promo_price ?? p.price,
      originalPrice: !pizza && p.promo_price ? p.price : undefined,
      isPromo: Boolean(p.is_promo || (!pizza && p.promo_price)),
      image: p.image_url || p.image,
      ingredients: cleanIngredients(p.ingredients),
      rating: mealRatingsMap[p.id]?.rating,
      reviewCount: mealRatingsMap[p.id]?.reviewCount || 0,
      };
    }),
    restaurant: pubRest,
    mode: canCreateOrders() && r.accepting_orders && r.whatsapp && !r.is_demo ? 'live' as const : 'demo' as const,
  };
}

async function getHighlightedRestaurantIds(): Promise<Set<string>> {
  if (!hasDatabase()) return new Set();
  try {
    const { data, error } = await database().rpc('fooddf_public_highlighted_restaurant_ids').abortSignal(AbortSignal.timeout(CATALOG_TIMEOUT_MS));
    return new Set(!error && Array.isArray(data) ? data.map(String) : []);
  } catch {
    return new Set();
  }
}

export async function getRestaurants(state?: string, city?: string): Promise<{ restaurants: Restaurant[]; mode: 'demo' | 'live' }> {
  let list: Restaurant[] = [];
  let mode: 'demo' | 'live' = 'demo';

  if (hasDatabase()) {
    try {
      let query = database().from('restaurants').select(publicFields).eq('active', true).eq('status', 'published').order('name').limit(200);
      if (state) query = query.eq('state', state);
      if (city) query = query.eq('city', city);
      const { data, error } = await query.abortSignal(AbortSignal.timeout(CATALOG_TIMEOUT_MS));
      if (!error && data) {
        list = data.map(r => publicRestaurant(r as unknown as AdminRestaurant));
        mode = canCreateOrders() ? 'live' : 'demo';
      }
    } catch {
      // Fallback gracioso
    }
  }

  // Exibe o restaurante modelo (Brasa Burger) como fallback se não vier do banco quando não há lojas ou em modo demo.
  const showDemo = process.env.NEXT_PUBLIC_SHOW_DEMO === 'true' || process.env.NODE_ENV !== 'production' || list.length === 0;
  const matchesDemo = (!state || state === demoRestaurant.state) && (!city || city.toLocaleLowerCase('pt-BR') === demoRestaurant.city.toLocaleLowerCase('pt-BR'));
  if (showDemo && matchesDemo && !list.some(r => r.id === demoRestaurant.id || r.slug === demoRestaurant.slug)) {
    list.push({ ...demoRestaurant, acceptingOrders: false, isDemo: true, rating: undefined, reviewCount: 0 });
  }

  // Anexar as avaliações reais do atendimento (mesma fonte do painel do restaurante)
  for (const r of list) {
    try {
      const stats = await getRestaurantRatings(r.id);
      r.rating = stats.reviewCount > 0 ? stats.rating : undefined;
      r.reviewCount = stats.reviewCount;
    } catch {
      r.rating = undefined;
      r.reviewCount = 0;
    }
  }

  // Plano "Cadastro ilimitado" em dia: primeiro nas buscas, pela nota do atendimento e depois pelo nome.
  // Os demais ficam em ordem aleatória a cada carregamento.
  const highlighted = await getHighlightedRestaurantIds();
  for (const r of list) r.highlighted = highlighted.has(r.id);
  const ordered = shuffleRestaurants(list).sort(compareRestaurantsForSearch);

  return { restaurants: ordered, mode };
}

/** Only public, active, non-demo restaurants belong in search indexes. */
export type IndexableRestaurant = {slug:string;name:string;state:string;city:string;description:string|null;cuisine:string|null};
export async function getIndexableRestaurants(): Promise<IndexableRestaurant[]> {
  if (!hasDatabase()) return [];
  const restaurants: IndexableRestaurant[] = [];
  const pageSize = 500;
  const maxRestaurantUrls = 44398; // Reserve space for all 5,571 municipalities, states and platform URLs.
  for (let offset = 0; offset < maxRestaurantUrls; offset += pageSize) {
    const end = Math.min(offset + pageSize, maxRestaurantUrls) - 1;
    const { data, error } = await database().from('restaurants').select('slug,name,state,city,description,cuisine')
      .eq('active', true).eq('status', 'published').eq('is_demo', false)
      .order('slug').range(offset, end).abortSignal(AbortSignal.timeout(CATALOG_TIMEOUT_MS));
    if (error) throw new Error('Restaurants unavailable');
    for (const row of data) if (/^[a-z0-9-]{1,100}$/.test(row.slug)) restaurants.push(row as IndexableRestaurant);
    if (data.length < end - offset + 1) break;
  }
  return restaurants;
}
/**
 * Há ao menos um restaurante real publicado? Decide se as vitrines de busca (/buscas, /cidades)
 * entram no Google: sem restaurantes elas são páginas vazias. Em caso de erro, mantém indexável.
 */
export async function hasPublishedRestaurants(): Promise<boolean> {
  if (!hasDatabase()) return false;
  try {
    const { count, error } = await database().from('restaurants').select('slug', { count: 'exact', head: true })
      .eq('active', true).eq('status', 'published').eq('is_demo', false)
      .abortSignal(AbortSignal.timeout(CATALOG_TIMEOUT_MS));
    return error ? true : (count ?? 0) > 0;
  } catch {
    return true;
  }
}
export async function getIndexableRestaurantSlugs(): Promise<string[]> {
  return (await getIndexableRestaurants()).map(r=>r.slug);
}
