-- Custos dos produtos (ingredientes, embalagem, energia, gás e mão de obra) e margem desejada.
-- Ficam numa tabela separada para nunca aparecerem no cardápio público.

create table if not exists public.product_costs (
  product_id text primary key references public.products(id) on delete cascade,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  packaging integer not null default 0 check (packaging between 0 and 1000000),
  energy integer not null default 0 check (energy between 0 and 1000000),
  gas integer not null default 0 check (gas between 0 and 1000000),
  prep_minutes integer not null default 0 check (prep_minutes between 0 and 600),
  labor_hour integer not null default 0 check (labor_hour between 0 and 1000000),
  margin numeric(5, 2) check (margin is null or margin between 0 and 95),
  updated_at timestamptz not null default now()
);
create index if not exists product_costs_restaurant on public.product_costs (restaurant_id);

-- O produto precisa ser do mesmo restaurante.
create or replace function fooddf_private.product_costs_same_restaurant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.products p where p.id = new.product_id and p.restaurant_id = new.restaurant_id) then
    raise exception 'Produto não pertence a este restaurante' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists product_costs_same_restaurant on public.product_costs;
create trigger product_costs_same_restaurant before insert or update on public.product_costs
  for each row execute function fooddf_private.product_costs_same_restaurant();

alter table public.product_costs enable row level security;
revoke all on public.product_costs from anon, public;
grant select, insert, update, delete on public.product_costs to authenticated;

drop policy if exists product_costs_manage on public.product_costs;
create policy product_costs_manage on public.product_costs for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)));

-- Custo de cada ingrediente no restaurante (vale para todos os produtos que usam o ingrediente).
create table if not exists public.ingredient_costs (
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  name_key text not null check (char_length(name_key) between 1 and 80),
  cost integer not null check (cost between 0 and 1000000),
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, name_key)
);
alter table public.ingredient_costs enable row level security;
revoke all on public.ingredient_costs from anon, public;
grant select, insert, update, delete on public.ingredient_costs to authenticated;
drop policy if exists ingredient_costs_manage on public.ingredient_costs;
create policy ingredient_costs_manage on public.ingredient_costs for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)));
