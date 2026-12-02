-- Plano "Cadastro ilimitado": o restaurante com o plano em dia aparece primeiro nas buscas
-- (entre eles, ordem de avaliação). Esta função só revela quais restaurantes publicados têm o
-- plano ativo, informação que aparece de qualquer forma na ordem da listagem.
create or replace function public.fooddf_public_highlighted_restaurant_ids()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct o.restaurant_id), '{}'::text[])
    from fooddf_private.service_plan_orders o
    join public.restaurants r on r.id = o.restaurant_id and r.active and r.status = 'published'
   where o.offer_kind = 'plan'
     and o.offer_id = 'plano-ilimitado'
     and o.status = 'active'
     and o.archived_at is null
     and (o.starts_on is null or o.starts_on <= (now() at time zone 'America/Sao_Paulo')::date)
     and (o.expires_on is null or o.expires_on >= (now() at time zone 'America/Sao_Paulo')::date);
$$;

revoke all on function public.fooddf_public_highlighted_restaurant_ids() from public;
grant execute on function public.fooddf_public_highlighted_restaurant_ids() to anon, authenticated, service_role;
