export interface CravingCategoryItem {
  id: string;
  label: string;
  category: string;
  link: string;
  image: string;
  alt: string;
}

export interface SiteBannerItem {
  id: string;
  title: string;
  description_1: string;
  description_2: string;
  button_text: string;
  image_url: string;
  link_url: string;
  placement: 'home_hero' | 'buscas_hero' | 'home_extra';
  active: boolean;
  sort_order: number;
}

export const FAVORITE_GOOGLE_URL =
  'https://www.google.com/preferences/source?q=https://fooddf.com.br/';

export function getRestaurantFavoriteGoogleUrl(slug: string): string {
  const cleanSlug = encodeURIComponent((slug || '').trim().replace(/^\/+|\/+$/g, ''));
  return `https://www.google.com/preferences/source?q=https://fooddf.com.br/${cleanSlug}`;
}

export const DEFAULT_CRAVINGS_CATEGORIES: CravingCategoryItem[] = [
  {
    id: 'hamburgueres',
    label: 'Hambúrgueres',
    category: 'Hamburgueria',
    link: '/buscas?categoria=Hamburgueria',
    image: '/images/home/cat-hamburgueres.webp',
    alt: 'Hambúrguer artesanal com queijo cheddar derretido e bacon crocante',
  },
  {
    id: 'pizzas',
    label: 'Pizzas',
    category: 'Pizzaria',
    link: '/buscas?categoria=Pizzaria',
    image: '/images/home/cat-pizzas.webp',
    alt: 'Pizza artesanal assada no forno a lenha com queijo puxando',
  },
  {
    id: 'comida-brasileira',
    label: 'Comida brasileira',
    category: 'Comida brasileira',
    link: '/buscas?categoria=Comida%20brasileira',
    image: '/images/home/cat-comida-brasileira.webp',
    alt: 'Prato típico de comida brasileira com arroz, feijão, couve, farofa e laranja',
  },
  {
    id: 'acai',
    label: 'Açaí',
    category: 'Açaí e Sorvetes',
    link: '/buscas?categoria=A%C3%A7a%C3%AD%20e%20Sorvetes',
    image: '/images/home/cat-acai.webp',
    alt: 'Tigela de açaí cremoso com banana, granola e morangos frescos',
  },
  {
    id: 'doces',
    label: 'Doces',
    category: 'Doces e sobremesas',
    link: '/buscas?categoria=Doces%20e%20sobremesas',
    image: '/images/home/cat-doces.webp',
    alt: 'Fatia de bolo de chocolate com recheio cremoso e granulado de brigadeiro',
  },
];

export const DEFAULT_HOME_HERO_BANNER: Omit<SiteBannerItem, 'id'> = {
  title: 'Cardápio digital e pedidos no WhatsApp',
  description_1: 'sem comissão.',
  description_2: 'Restaurantes vendem direto e recebem por Pix na própria conta. Clientes pedem sem baixar aplicativo.',
  button_text: 'Quero pedir comida',
  image_url: '/images/home/hero-couple-brasilia.webp',
  link_url: '/buscas',
  placement: 'home_hero',
  active: true,
  sort_order: 0,
};

export const DEFAULT_BUSCAS_HERO_BANNER: Omit<SiteBannerItem, 'id'> = {
  title: 'Explore os cardápios',
  description_1: 'da sua região',
  description_2: 'Encontre restaurantes perto de você, veja os cardápios completos e faça seu pedido pelo WhatsApp.',
  button_text: 'Explorar restaurantes agora',
  image_url: '/images/home/hero-couple-brasilia.webp',
  link_url: '#resultados-restaurantes',
  placement: 'buscas_hero',
  active: true,
  sort_order: 0,
};

/**
 * Faz correspondência inteligente entre o filtro de categoria e a categoria/nome/descrição do restaurante.
 */
export function matchesCategoryFilter(
  filterCategory: string,
  restaurant: { cuisine?: string | null; name: string; description?: string | null }
): boolean {
  const f = filterCategory.trim().toLocaleLowerCase('pt-BR');
  if (!f) return true;
  const hay = `${restaurant.cuisine || ''} ${restaurant.name || ''} ${restaurant.description || ''}`.toLocaleLowerCase('pt-BR');
  if (hay.includes(f)) return true;

  if (f.includes('hamburg')) return /hamb[uú]rg|burger|lanche|artesanal/.test(hay);
  if (f.includes('pizza')) return /pizza|massa|forno/.test(hay);
  if (f.includes('brasileira')) return /brasileir|prato|feijoada|marmita|restaurante|churrasc/.test(hay);
  if (f.includes('açaí') || f.includes('acai')) return /a[cç]a[ií]|sorvet/.test(hay);
  if (f.includes('doce')) return /doce|sobremesa|confeitaria|bolo|brigadeiro/.test(hay);
  return false;
}

/**
 * Converte qualquer imagem (PNG/JPG/WebP) no navegador para WebP em qualidade HD.
 * Se squareSize for informado (ex.: 800), faz recorte centralizado 1:1 (quadrado).
 */
export async function convertFileToWebp(
  file: File,
  options?: { squareSize?: number; maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<File> {
  if (typeof window === 'undefined') return file;
  const quality = options?.quality ?? 0.9;

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        if (options?.squareSize) {
          const size = options.squareSize;
          canvas.width = size;
          canvas.height = size;
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        } else {
          const maxW = options?.maxWidth ?? 1920;
          const maxH = options?.maxHeight ?? 1080;
          let w = img.width;
          let h = img.height;
          const ratio = Math.min(1, maxW / w, maxH / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(img, 0, 0, w, h);
        }

        canvas.toBlob(
          blob => {
            if (!blob) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'imagem';
            resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
          },
          'image/webp',
          quality
        );
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}
