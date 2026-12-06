import type { ProductIngredient } from './ingredients';

type IngredientOption = Pick<ProductIngredient, 'name' | 'image_url'>;

const standardPhotos: Record<string, string> = {
  'Pão brioche': 'pao-brioche',
  'Carne 180 g': 'carne-180g',
  Cheddar: 'cheddar',
  Bacon: 'bacon',
  'Cebola caramelizada': 'cebola-caramelizada',
  Ovo: 'ovo',
  'Arroz branco': 'arroz',
  Feijão: 'feijao',
  Salada: 'salada',
  'Massa tradicional': 'pizza/massa',
  'Molho de tomate': 'pizza/molho',
  Mussarela: 'pizza/mussarela',
  Tomate: 'pizza/tomate',
  Azeitona: 'pizza/azeitona',
  Orégano: 'pizza/oregano',
  'Calabresa fatiada': 'pizza/calabresa',
  Cebola: 'pizza/cebola',
  'Frango desfiado': 'pizza/frango',
  Catupiry: 'pizza/catupiry',
  Milho: 'pizza/milho',
  'Carne seca desfiada': 'pizza/carne-seca',
  'Cebola roxa': 'pizza/cebola-roxa',
  Manjericão: 'pizza/manjericao',
  Parmesão: 'pizza/parmesao',
  Palmito: 'pizza/palmito',
  Requeijão: 'pizza/requeijao',
};

export function ingredientNameKey(name: string) {
  return name.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}

const excludedSuggestions = new Set(
  ['Bife na brasa', 'Brasa Bacon', 'Batata frita', 'Refrigerante em lata'].map(ingredientNameKey),
);

export function ingredientCatalog(products: { restaurant_id: string; ingredients?: ProductIngredient[] }[], restaurantId: string) {
  const options = new Map<string, IngredientOption>();
  for (const [name, photo] of Object.entries(standardPhotos)) {
    options.set(ingredientNameKey(name), { name, image_url: `/images/ingredientes/${photo}.webp` });
  }
  for (const product of products) {
    if (product.restaurant_id !== restaurantId) continue;
    for (const ingredient of product.ingredients ?? []) {
      const key = ingredientNameKey(ingredient.name);
      if (key) options.set(key, {
        name: ingredient.name.trim(),
        image_url: ingredient.image_url || options.get(key)?.image_url || null,
      });
    }
  }
  for (const key of excludedSuggestions) options.delete(key);
  return [...options.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
