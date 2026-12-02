import { notFound, permanentRedirect } from 'next/navigation';
import { restaurantPath } from '@/lib/domain';
import { getCatalog } from '@/lib/server/catalog';

export const dynamic = 'force-dynamic';

// Link curto (fooddf.com.br/nome-do-restaurante) → página canônica do restaurante.
// O redirecionamento fica fora do try/catch: permanentRedirect() funciona lançando um erro
// interno do Next, que não pode ser capturado. Endereço desconhecido responde 404 de verdade.
export default async function ShortRestaurantSlugRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) notFound();
  let target: string | null = null;
  try {
    const { restaurant } = await getCatalog(slug);
    target = restaurantPath(restaurant.slug);
  } catch {
    target = null;
  }
  if (!target) notFound();
  permanentRedirect(target);
}
