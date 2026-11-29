-- 1. Unifica verificação de permissão de gerenciamento de restaurante
create or replace function fooddf_private.can_manage(rid text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select fooddf_private.master_allowed()
    or (
      not exists (
        select 1
        from fooddf_private.restaurant_restrictions x
        where x.restaurant_id = rid
          and x.deleted_at is not null
      )
      and exists (
        select 1
        from auth.users u
        where u.id = (select auth.uid())
          and u.email_confirmed_at is not null
          and not coalesce(u.is_anonymous, false)
          and (
            exists (
              select 1
              from fooddf_private.restaurant_members m
              where m.email = lower(u.email)
                and m.restaurant_id = rid
            )
            or exists (
              select 1
              from public.restaurants r
              where r.id = rid
                and r.owner_id = u.id
            )
          )
      )
    );
$$;

revoke all on function fooddf_private.can_manage(text) from public, anon;
grant execute on function fooddf_private.can_manage(text) to authenticated;

create or replace function fooddf_private.can_manage_restaurant(rest_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select fooddf_private.can_manage(rest_id);
$$;

revoke all on function fooddf_private.can_manage_restaurant(text) from public, anon;
grant execute on function fooddf_private.can_manage_restaurant(text) to authenticated;

-- 2. Atualiza RPCs que referenciavam can_manage_restaurant
create or replace function public.fooddf_current_plan(rid text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_tier text;
begin
  if not fooddf_private.can_manage(rid) then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  select plan, plan_tier
    into v_plan, v_tier
    from fooddf_private.plan_assignments
   where restaurant_id = rid;

  if v_tier is not null and v_tier <> '' and v_tier <> 'none' then
    return v_tier;
  end if;

  if v_plan = 'pro' then
    return 'plano-ilimitado';
  end if;

  return 'none';
end;
$$;

revoke all on function public.fooddf_current_plan(text) from public, anon;
grant execute on function public.fooddf_current_plan(text) to authenticated;

create or replace function public.fooddf_product_limit(rid text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.can_manage(rid) then
    return 10;
  end if;
  return fooddf_private.restaurant_item_limit(rid);
end;
$$;

revoke all on function public.fooddf_product_limit(text) from public, anon;
grant execute on function public.fooddf_product_limit(text) to authenticated;

create or replace function public.fooddf_restaurant_services_plans(rid text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_tier text;
  v_services text[];
  v_limit integer;
  v_orders jsonb;
begin
  if not fooddf_private.can_manage(rid) then
    return jsonb_build_object(
      'plan_tier', 'none',
      'item_limit', 10,
      'active_services', '[]'::jsonb,
      'orders', '[]'::jsonb
    );
  end if;

  if exists (select 1 from fooddf_private.service_plan_orders where restaurant_id = rid) then
    perform fooddf_private.sync_plan_assignments_from_orders(rid);
  end if;

  select plan, plan_tier, coalesce(active_services, '{}'::text[])
    into v_plan, v_tier, v_services
    from fooddf_private.plan_assignments
   where restaurant_id = rid;

  if v_tier is null or v_tier = '' then
    v_tier := case when v_plan = 'pro' then 'plano-ilimitado' else 'none' end;
  end if;

  v_limit := fooddf_private.restaurant_item_limit(rid);

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'offer_id', o.offer_id,
      'offer_kind', o.offer_kind,
      'offer_title', o.offer_title,
      'price_label', o.price_label,
      'status', o.status,
      'starts_on', o.starts_on,
      'expires_on', o.expires_on,
      'requested_at', o.requested_at
    )
    order by o.requested_at desc
  ), '[]'::jsonb)
    into v_orders
    from fooddf_private.service_plan_orders o
   where o.restaurant_id = rid
     and o.archived_at is null;

  return jsonb_build_object(
    'plan_tier', v_tier,
    'item_limit', v_limit,
    'active_services', to_jsonb(coalesce(v_services, '{}'::text[])),
    'orders', v_orders
  );
end;
$$;

revoke all on function public.fooddf_restaurant_services_plans(text) from public, anon;
grant execute on function public.fooddf_restaurant_services_plans(text) to authenticated;

create or replace function public.fooddf_request_service_plan(
  p_restaurant_id text,
  p_offer_id text,
  p_offer_kind text,
  p_offer_title text,
  p_price_label text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing_id uuid;
begin
  if not fooddf_private.can_manage(p_restaurant_id) then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  if p_offer_kind not in ('plan', 'service') then
    raise exception 'Tipo inválido';
  end if;

  select id
    into v_existing_id
    from fooddf_private.service_plan_orders
   where restaurant_id = p_restaurant_id
     and offer_id = trim(p_offer_id)
     and archived_at is null
     and status in ('requested', 'active')
   limit 1;

  if v_existing_id is not null then
    update fooddf_private.service_plan_orders
       set updated_at = now()
     where id = v_existing_id;
  else
    insert into fooddf_private.service_plan_orders (
      restaurant_id, offer_id, offer_kind, offer_title, price_label, status, requested_at, updated_at
    ) values (
      p_restaurant_id,
      trim(p_offer_id),
      p_offer_kind,
      left(trim(p_offer_title), 140),
      left(trim(coalesce(p_price_label, '')), 60),
      'requested',
      now(),
      now()
    )
    returning id into v_existing_id;
  end if;

  return jsonb_build_object('id', v_existing_id, 'status', 'requested');
end;
$$;

revoke all on function public.fooddf_request_service_plan(text, text, text, text, text) from public, anon;
grant execute on function public.fooddf_request_service_plan(text, text, text, text, text) to authenticated;

-- 3. Regra de negócio: somente 1 restaurante por usuário
create unique index if not exists restaurants_one_real_per_owner_idx
  on public.restaurants (owner_id)
  where owner_id is not null and is_demo = false;

create or replace function public.fooddf_create_restaurant(payload jsonb)
returns public.restaurants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  account_email text;
  created public.restaurants;
begin
  if v_uid is null then
    raise exception 'Entre na sua conta para cadastrar o restaurante.';
  end if;

  select lower(email)
    into account_email
    from auth.users
   where id = v_uid
     and email_confirmed_at is not null
     and not coalesce(is_anonymous, false);

  if account_email is null then
    raise exception 'Confirme seu e-mail para cadastrar o restaurante.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(account_email, 0));

  if exists (
    select 1
    from public.restaurants r
    where r.owner_id = v_uid
      and not r.is_demo
  ) or exists (
    select 1
    from fooddf_private.restaurant_members m
    join public.restaurants r on r.id = m.restaurant_id
    where m.email = account_email
      and not r.is_demo
  ) then
    raise exception 'Sua conta já possui um restaurante cadastrado. É permitido apenas 1 restaurante por usuário.';
  end if;

  insert into public.restaurants (
    name,
    slug,
    state,
    city,
    owner_id,
    is_demo
  ) values (
    payload->>'name',
    payload->>'slug',
    coalesce(payload->>'state', 'DF'),
    coalesce(payload->>'city', 'Brasília'),
    v_uid,
    false
  )
  returning * into created;

  insert into fooddf_private.restaurant_members (restaurant_id, email)
  values (created.id, account_email)
  on conflict do nothing;

  return created;
end;
$$;

revoke all on function public.fooddf_create_restaurant(jsonb) from public, anon;
grant execute on function public.fooddf_create_restaurant(jsonb) to authenticated;
