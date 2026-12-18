import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import KitchenMonitor from '@/components/staff/kitchen-monitor';
import { getCatalog } from '@/lib/server/catalog';
import '@/components/staff/staff.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Monitor da cozinha — FoodDF',
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = { themeColor: '#14110f' };

// Área da equipe: não é página pública. A sessão (cookie httpOnly) só vale na API da equipe.
export default async function StaffPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) notFound();
  let restaurantName = '';
  try {
    const { restaurant, mode } = await getCatalog(slug);
    if (mode === 'live' && restaurant.slug === slug) restaurantName = restaurant.name;
  } catch {
    restaurantName = '';
  }
  if (!restaurantName) notFound();
  return <KitchenMonitor slug={slug} restaurantName={restaurantName} />;
}
