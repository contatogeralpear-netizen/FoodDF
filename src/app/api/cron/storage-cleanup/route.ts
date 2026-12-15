import { database } from '@/lib/server/supabase';

export const runtime = 'nodejs';

// Apaga do Storage as imagens dos restaurantes excluídos pela rotina de inatividade.
// Só processa a fila preenchida pelo banco (fooddf_private.purge_restaurant), então chamar
// esta rota fora do agendamento não apaga nada além do que já estava marcado para exclusão.
export async function GET(request: Request) {
  // Só o agendador da Vercel (que envia o Bearer com CRON_SECRET) consegue disparar.
  // Sem CRON_SECRET configurado a rota fica fechada, em vez de aberta a qualquer pessoa.
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) return new Response(null, { status: 401 });
  if (!process.env.SUPABASE_SECRET_KEY) return new Response(null, { status: 204 });
  const db = database(true);
  const { data, error } = await db.rpc('fooddf_storage_cleanup_next', { p_limit: 20 });
  if (error) return Response.json({ error: 'fila indisponível' }, { status: 503 });
  let removed = 0;
  for (const item of (data || []) as { id: number; bucket: string; prefix: string }[]) {
    if (!/^[a-z0-9-]{1,100}$/.test(item.prefix) || item.bucket !== 'restaurant-images') {
      await db.rpc('fooddf_storage_cleanup_done', { p_id: item.id });
      continue;
    }
    const listed = await db.storage.from(item.bucket).list(item.prefix, { limit: 1000 });
    if (listed.error) continue;
    const paths = (listed.data || []).filter(f => f.name).map(f => `${item.prefix}/${f.name}`);
    if (paths.length) {
      const res = await db.storage.from(item.bucket).remove(paths);
      if (res.error) continue;
      removed += paths.length;
    }
    if (paths.length < 1000) await db.rpc('fooddf_storage_cleanup_done', { p_id: item.id });
  }
  return Response.json({ removed }, { headers: { 'Cache-Control': 'no-store' } });
}
