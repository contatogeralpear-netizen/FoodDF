alter table fooddf_private.plan_assignments
  add column if not exists item_limit integer;

create or replace function fooddf_private.restaurant_item_limit(rid text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  assigned_plan text;
  custom_limit integer;
begin
  select plan, item_limit
    into assigned_plan, custom_limit
    from fooddf_private.plan_assignments
   where restaurant_id = rid;

  if custom_limit is not null then
    return custom_limit;
  end if;

  if assigned_plan = 'pro' then
    return null; -- ilimitado
  end if;

  return 10;
end;
$$;

create or replace function public.fooddf_product_limit(rid text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.can_manage(rid) and not fooddf_private.can_manage_restaurant(rid) then
    return 10;
  end if;
  return fooddf_private.restaurant_item_limit(rid);
end;
$$;

grant execute on function public.fooddf_product_limit(text) to authenticated;

create or replace function fooddf_private.enforce_product_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_items integer;
  current_count integer;
begin
  max_items := fooddf_private.restaurant_item_limit(new.restaurant_id);
  if max_items is null then
    return new;
  end if;

  select count(*)
    into current_count
    from public.products
   where restaurant_id = new.restaurant_id;

  if current_count >= max_items then
    raise exception 'Limite atingido, adquira um plano no menu "Serviços e Planos" que tenha melhor vantagem para você.';
  end if;

  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'tr_enforce_product_limit'
  ) then
    create trigger tr_enforce_product_limit
      before insert on public.products
      for each row execute function fooddf_private.enforce_product_limit();
  end if;
end $$;
