import { database, hasDatabase } from '@/lib/server/supabase';
import { DEFAULT_CRAVINGS_CATEGORIES, type CravingCategoryItem } from '@/lib/vitrine';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!hasDatabase()) {
    return Response.json(
      {
        banners: [],
        cravings: DEFAULT_CRAVINGS_CATEGORIES,
        featuredRestaurantIds: [],
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const db = database();
  const [bannersRes, vitrineRes] = await Promise.all([
    db
      .from('platform_banners')
      .select('id,title,description_1,description_2,button_text,image_url,link_url,placement,sort_order')
      .eq('active', true)
      .order('sort_order')
      .order('created_at')
      .limit(20),
    db
      .from('site_vitrine_config')
      .select('key,value')
      .in('key', ['cravings_categories', 'featured_brasilia_restaurants']),
  ]);

  let cravings: CravingCategoryItem[] = DEFAULT_CRAVINGS_CATEGORIES;
  let featuredRestaurantIds: string[] = [];

  if (!vitrineRes.error && Array.isArray(vitrineRes.data)) {
    const cravingsRow = vitrineRes.data.find(r => r.key === 'cravings_categories');
    if (cravingsRow && Array.isArray(cravingsRow.value) && cravingsRow.value.length > 0) {
      cravings = cravingsRow.value as CravingCategoryItem[];
    }
    const featuredRow = vitrineRes.data.find(r => r.key === 'featured_brasilia_restaurants');
    if (featuredRow && Array.isArray(featuredRow.value)) {
      featuredRestaurantIds = featuredRow.value.map(String).filter(Boolean).slice(0, 3);
    }
  }

  return Response.json(
    {
      banners: bannersRes.error ? [] : bannersRes.data || [],
      cravings,
      featuredRestaurantIds,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
