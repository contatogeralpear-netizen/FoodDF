import { ImageResponse } from 'next/og';
import { GUIDES } from '@/lib/guides';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map(({ slug }) => ({ slug }));

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = GUIDES.find(item => item.slug === slug);
  if (!guide) return new Response(null, { status: 404 });
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 34, padding: 78, color: '#fff9f3', background: '#38102f' }}>
      <span style={{ fontSize: 38, color: '#ff985e' }}>FOODDF · Guias</span>
      <span style={{ fontSize: 68, fontWeight: 700 }}>{guide.seoTitle}</span>
      <span style={{ fontSize: 30 }}>fooddf.com.br</span>
    </div>,
    { width: 1200, height: 630 }
  );
}
