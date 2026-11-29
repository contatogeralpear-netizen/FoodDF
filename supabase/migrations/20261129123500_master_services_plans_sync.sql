alter table fooddf_private.plan_assignments
  add column if not exists item_limit integer,
  add column if not exists plan_tier text not null default 'none',
  add column if not exists active_services text[] not null default '{}'::text[];

update fooddf_private.plan_assignments
   set plan_tier = 'plano-ilimitado'
 where plan = 'pro' and plan_tier = 'none';

create or replace function fooddf_private.restaurant_item_limit(rid text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_tier text;
  v_limit integer;
begin
  select plan, plan_tier, item_limit
    into v_plan, v_tier, v_limit
    from fooddf_private.plan_assignments
   where restaurant_id = rid;

  if v_tier = 'plano-ilimitado' or v_plan = 'pro' then
    return null;
  end if;

  if v_tier = 'plano-50-itens' then
    return 50;
  end if;

  if v_tier = 'plano-20-itens' then
    return 20;
  end if;

  if v_limit is not null then
    return v_limit;
  end if;

  return 10;
end;
$$;

create or replace function public.fooddf_restaurant_services_plans(rid text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_tier text;
  v_services text[];
  v_limit integer;
begin
  if not fooddf_private.can_manage(rid) and not fooddf_private.can_manage_restaurant(rid) then
    return jsonb_build_object(
      'plan_tier', 'none',
      'item_limit', 10,
      'active_services', '[]'::jsonb
    );
  end if;

  select plan, plan_tier, coalesce(active_services, '{}'::text[])
    into v_plan, v_tier, v_services
    from fooddf_private.plan_assignments
   where restaurant_id = rid;

  if v_tier is null or v_tier = '' then
    v_tier := case when v_plan = 'pro' then 'plano-ilimitado' else 'none' end;
  end if;

  v_limit := fooddf_private.restaurant_item_limit(rid);

  return jsonb_build_object(
    'plan_tier', v_tier,
    'item_limit', v_limit,
    'active_services', to_jsonb(coalesce(v_services, '{}'::text[]))
  );
end;
$$;

grant execute on function public.fooddf_restaurant_services_plans(text) to authenticated;

create or replace function public.fooddf_master_set_services_plans(
  rid text,
  selected_option text,
  remove_service text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text := trim(coalesce(selected_option, ''));
  v_svc text;
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  if not exists (select 1 from public.restaurants where id = rid) then
    raise exception 'Restaurante não encontrado';
  end if;

  insert into fooddf_private.plan_assignments (restaurant_id, plan, plan_tier, item_limit, active_services, updated_by)
  values (rid, 'none', 'none', 10, '{}'::text[], auth.uid())
  on conflict (restaurant_id) do nothing;

  if remove_service is not null and trim(remove_service) <> '' then
    update fooddf_private.plan_assignments
       set active_services = array_remove(coalesce(active_services, '{}'::text[]), trim(remove_service)),
           updated_at = now(),
           updated_by = auth.uid()
     where restaurant_id = rid;
    return public.fooddf_restaurant_services_plans(rid);
  end if;

  if v_clean in ('none', 'plan:none', 'free', 'trial') then
    update fooddf_private.plan_assignments
       set plan = 'none',
           plan_tier = 'none',
           item_limit = 10,
           updated_at = now(),
           updated_by = auth.uid()
     where restaurant_id = rid;
  elsif v_clean in ('plano-20-itens', 'plan:plano-20-itens') then
    update fooddf_private.plan_assignments
       set plan = 'none',
           plan_tier = 'plano-20-itens',
           item_limit = 20,
           updated_at = now(),
           updated_by = auth.uid()
     where restaurant_id = rid;
  elsif v_clean in ('plano-50-itens', 'plan:plano-50-itens') then
    update fooddf_private.plan_assignments
       set plan = 'none',
           plan_tier = 'plano-50-itens',
           item_limit = 50,
           updated_at = now(),
           updated_by = auth.uid()
     where restaurant_id = rid;
  elsif v_clean in ('plano-ilimitado', 'plan:plano-ilimitado', 'pro') then
    update fooddf_private.plan_assignments
       set plan = 'pro',
           plan_tier = 'plano-ilimitado',
           item_limit = null,
           updated_at = now(),
           updated_by = auth.uid()
     where restaurant_id = rid;
  elsif v_clean in (
    'criacao-imagens', 'service:criacao-imagens',
    'configuracao-restaurante', 'service:configuracao-restaurante',
    'destaque-restaurante', 'service:destaque-restaurante'
  ) then
    v_svc := replace(v_clean, 'service:', '');
    update fooddf_private.plan_assignments
       set active_services = case
             when v_svc = any(coalesce(active_services, '{}'::text[]))
               then coalesce(active_services, '{}'::text[])
             else array_append(coalesce(active_services, '{}'::text[]), v_svc)
           end,
           updated_at = now(),
           updated_by = auth.uid()
     where restaurant_id = rid;
  elsif v_clean = 'clear-services' then
    update fooddf_private.plan_assignments
       set active_services = '{}'::text[],
           updated_at = now(),
           updated_by = auth.uid()
     where restaurant_id = rid;
  else
    raise exception 'Opção de serviço ou plano inválida';
  end if;

  return public.fooddf_restaurant_services_plans(rid);
end;
$$;

grant execute on function public.fooddf_master_set_services_plans(text, text, text) to authenticated;

create or replace function public.fooddf_master_set_plan(rid text, selected_plan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.fooddf_master_set_services_plans(rid, selected_plan, null);
end;
$$;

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
  if not fooddf_private.can_manage(rid) and not fooddf_private.can_manage_restaurant(rid) then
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

create or replace function public.fooddf_master_extras()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'restrictions', coalesce((select jsonb_agg(to_jsonb(x)) from fooddf_private.restaurant_restrictions x), '[]'::jsonb),
    'plans', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'restaurant_id', restaurant_id,
          'plan', case when plan_tier is not null and plan_tier <> 'none' then plan_tier when plan = 'pro' then 'plano-ilimitado' else 'none' end,
          'plan_tier', coalesce(plan_tier, case when plan = 'pro' then 'plano-ilimitado' else 'none' end),
          'item_limit', fooddf_private.restaurant_item_limit(restaurant_id),
          'active_services', coalesce(active_services, '{}'::text[])
        )
      )
      from fooddf_private.plan_assignments
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.fooddf_master_update_restaurant(rid text, fields jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_demo boolean := false;
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  select coalesce(is_demo, false) into v_is_demo from public.restaurants where id = rid;
  if not found then
    raise exception 'Restaurante não encontrado';
  end if;

  if length(trim(coalesce(fields->>'name', ''))) < 2
     or length(coalesce(fields->>'name', '')) > 120
     or length(trim(coalesce(fields->>'city', ''))) < 2
     or coalesce(fields->>'state', '') !~ '^[A-Z]{2}$'
     or coalesce(fields->>'status', '') not in ('draft', 'published') then
    raise exception 'Confira os dados do estabelecimento';
  end if;

  if fields->>'status' = 'published' and not v_is_demo and (
     length(trim(coalesce(fields->>'address', ''))) = 0
     or coalesce(fields->>'whatsapp', '') !~ '^55[1-9][0-9]{9,10}$'
  ) then
    raise exception 'Para publicar, informe endereço e WhatsApp com DDD';
  end if;

  update public.restaurants
     set name = trim(fields->>'name'),
         city = trim(fields->>'city'),
         pix_city = trim(fields->>'city'),
         state = fields->>'state',
         cuisine = left(coalesce(fields->>'cuisine', ''), 100),
         address = left(coalesce(fields->>'address', ''), 300),
         whatsapp = nullif(left(coalesce(fields->>'whatsapp', ''), 20), ''),
         status = fields->>'status',
         active = coalesce((fields->>'active')::boolean, false)
   where id = rid;
end;
$$;
