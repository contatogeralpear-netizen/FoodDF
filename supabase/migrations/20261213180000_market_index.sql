-- Índice FOODDF (Fase 1): indicadores públicos, agregados e anonimizados.
-- Só usa dados que já são públicos (preços dos cardápios publicados) e contagens de visitas.
-- Regras de proteção: cada número exige pelo menos 5 restaurantes reais; cada restaurante pesa igual
-- (primeiro a mediana da loja, depois a estatística entre lojas); nenhuma loja é identificada.

-- Retrato mensal: o mês corrente é atualizado no máximo uma vez por hora; meses fechados ficam como estão.
create table if not exists fooddf_private.market_snapshots (
  month date primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table fooddf_private.market_snapshots enable row level security;
revoke all on fooddf_private.market_snapshots from public, anon, authenticated;

-- Histórico de custos de ingredientes (base da Fase 3: ingredientes que mais subiram).
create table if not exists fooddf_private.ingredient_cost_history (
  id bigint generated always as identity primary key,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  name_key text not null,
  cost integer not null,
  recorded_at timestamptz not null default now()
);
create index if not exists ingredient_cost_history_key on fooddf_private.ingredient_cost_history (name_key, recorded_at);
create index if not exists ingredient_cost_history_restaurant on fooddf_private.ingredient_cost_history (restaurant_id);
alter table fooddf_private.ingredient_cost_history enable row level security;
revoke all on fooddf_private.ingredient_cost_history from public, anon, authenticated;

create or replace function fooddf_private.log_ingredient_cost()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.cost is distinct from old.cost then
    insert into fooddf_private.ingredient_cost_history (restaurant_id, name_key, cost)
    values (new.restaurant_id, new.name_key, new.cost);
  end if;
  return new;
end;
$$;

drop trigger if exists ingredient_costs_history on public.ingredient_costs;
create trigger ingredient_costs_history
  after insert or update on public.ingredient_costs
  for each row execute function fooddf_private.log_ingredient_cost();

-- Ponto de partida do histórico: o custo atual de cada ingrediente.
insert into fooddf_private.ingredient_cost_history (restaurant_id, name_key, cost, recorded_at)
select c.restaurant_id, c.name_key, c.cost, c.updated_at
from public.ingredient_costs c
where not exists (
  select 1 from fooddf_private.ingredient_cost_history h
  where h.restaurant_id = c.restaurant_id and h.name_key = c.name_key
);

create or replace function public.market_index()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  k constant integer := 5;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_from date := v_today - 30;
  v_result jsonb;
begin
  with eligible as (
    select r.id, r.state, r.city, r.cuisine
    from public.restaurants r
    where r.active and r.status = 'published' and not r.is_demo
  ),
  burger_items as (
    select e.id, e.state, p.price
    from eligible e
    join public.products p on p.restaurant_id = e.id
    where p.active and p.pizza is null
      and (lower(p.category) ~ '(hamb|burg)' or lower(p.name) ~ '(^|[^a-z])(x-|hamb|burg)')
      and lower(p.name) !~ '(combo|kids|infantil|batata|refri|suco|molho|adicional)'
      and lower(p.category) !~ '(combo|bebida|acompanh|sobremesa|adiciona|kids|infantil)'
  ),
  burger_by_store as (
    select id, state, percentile_cont(0.5) within group (order by price) as price, count(*) as items
    from burger_items group by id, state
  ),
  burger as (
    select state,
      count(*) as restaurants, sum(items) as items,
      round(avg(price)) as average,
      round(percentile_cont(0.5) within group (order by price)) as median,
      round(percentile_cont(0.25) within group (order by price)) as p25,
      round(percentile_cont(0.75) within group (order by price)) as p75
    from burger_by_store group by state having count(*) >= k
  ),
  pizza_items as (
    select e.id, e.state, e.city, (s->>'slices')::integer * (s->>'slicePrice')::integer as price
    from eligible e
    join public.products p on p.restaurant_id = e.id
    cross join lateral jsonb_array_elements(p.pizza->'sizes') s
    where p.active and p.pizza is not null and s->>'id' = 'G'
      and (s->>'slices') ~ '^[0-9]+$' and (s->>'slicePrice') ~ '^[0-9]+$'
  ),
  pizza_by_store as (
    select id, state, city, percentile_cont(0.5) within group (order by price) as price
    from pizza_items group by id, state, city
  ),
  pizza as (
    select state, city,
      count(*) as restaurants,
      round(avg(price)) as average,
      round(percentile_cont(0.5) within group (order by price)) as median,
      round(percentile_cont(0.25) within group (order by price)) as p25,
      round(percentile_cont(0.75) within group (order by price)) as p75
    from pizza_by_store group by grouping sets ((state), (state, city)) having count(*) >= k
  ),
  visits_by_store as (
    select e.id, e.cuisine, count(*) as visits
    from public.catalog_events ev
    join eligible e on e.id = ev.restaurant_id
    where ev.event_type = 'visit' and ev.event_day >= v_from and ev.event_day < v_today
    group by e.id, e.cuisine
  ),
  categories as (
    select cuisine, count(*) as restaurants, sum(visits) as visits, max(visits) as top_store
    from visits_by_store group by cuisine
    having count(*) >= k
  ),
  categories_safe as (
    -- Nenhuma loja pode responder por mais da metade das visitas da categoria.
    select cuisine, restaurants, visits from categories where top_store * 2 <= visits
  )
  select jsonb_build_object(
    'gerado_em', now(),
    'minimo_restaurantes', k,
    'restaurantes_ativos', (select count(*) from eligible),
    'hamburguer', coalesce((select jsonb_agg(jsonb_build_object(
        'uf', state, 'restaurantes', restaurants, 'itens', items,
        'media', average, 'mediana', median, 'faixa_de', p25, 'faixa_ate', p75) order by state) from burger), '[]'::jsonb),
    'pizza_grande', coalesce((select jsonb_agg(jsonb_build_object(
        'uf', state, 'cidade', city, 'restaurantes', restaurants,
        'media', average, 'mediana', median, 'faixa_de', p25, 'faixa_ate', p75) order by state, city nulls first) from pizza), '[]'::jsonb),
    'categorias', jsonb_build_object(
      'periodo_de', v_from, 'periodo_ate', v_today - 1,
      'itens', coalesce((select jsonb_agg(jsonb_build_object(
          'categoria', cuisine, 'restaurantes', restaurants,
          'participacao', round(visits * 100.0 / nullif((select sum(visits) from categories_safe), 0), 1)
        ) order by visits desc) from categories_safe), '[]'::jsonb))
  ) into v_result;

  insert into fooddf_private.market_snapshots as m (month, data)
  values (date_trunc('month', v_today)::date, v_result)
  on conflict (month) do update set data = excluded.data, updated_at = now()
  where m.updated_at < now() - interval '1 hour'
    and m.month = date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;

  return v_result;
end;
$$;

revoke all on function public.market_index() from public;
grant execute on function public.market_index() to anon, authenticated;
