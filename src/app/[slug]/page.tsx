import { notFound, permanentRedirect } from 'next/navigation';
import { restaurantPath } from '@/lib/domain';
import { getCatalog, RestaurantNotFoundError } from '@/lib/server/catalog';

export const dynamic = 'force-dynamic';

export default async function ShortRestaurantSlugRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  try {
    const { restaurant } = await getCatalog(slug);
    permanentRedirect(restaurantPath(restaurant.slug));
  } catch (err) {
    if (err instanceof RestaurantNotFoundError) {
      notFound();
    }
    notFound();
  }
}
