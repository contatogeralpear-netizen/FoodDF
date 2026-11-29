-- Tabela de solicitações e vigências (prazos) de Serviços e Planos por restaurante
create table if not exists fooddf_private.service_plan_orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  offer_id text not null check (length(offer_id) between 1 and 80),
  offer_kind text not null check (offer_kind in ('plan', 'service')),
  offer_title text not null check (length(offer_title) between 1 and 140),
  price_label text not null default '',
  status text not null default 'requested' check (status in ('requested', 'active', 'expired', 'removed')),
  starts_on date,
  expires_on date,
  notes text not null default '',
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index if not exists service_plan_orders_rest_idx
  on fooddf_private.service_plan_orders(restaurant_id, archived_at, status);

-- Sincroniza fooddf_private.plan_assignments a partir dos registros ativos e dentro do prazo em service_plan_orders
create or replace function fooddf_private.sync_plan_assignments_from_orders(rid text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_best_plan text := 'none';
  v_limit integer := 10;
  v_legacy_plan text := 'none';
  v_services text[] := '{}'::text[];
begin
  -- Marca automaticamente como expirados os ativos cujo prazo já venceu
  update fooddf_private.service_plan_orders
     set status = 'expired',
         updated_at = now()
   where restaurant_id = rid
     and archived_at is null
     and status = 'active'
     and expires_on is not null
     and expires_on < v_today;

  -- Seleciona o maior plano mensal ativo dentro do prazo
  select o.offer_id
    into v_best_plan
    from fooddf_private.service_plan_orders o
   where o.restaurant_id = rid
     and o.archived_at is null
     and o.offer_kind = 'plan'
     and o.status = 'active'
     and (o.starts_on is null or o.starts_on <= v_today)
     and (o.expires_on is null or o.expires_on >= v_today)
   order by case o.offer_id
     when 'plano-ilimitado' then 3
     when 'plano-50-itens' then 2
     when 'plano-20-itens' then 1
     else 0
   end desc,
   o.updated_at desc
   limit 1;

  if v_best_plan is null then
    v_best_plan := 'none';
  end if;

  if v_best_plan = 'plano-ilimitado' then
    v_limit := null;
    v_legacy_plan := 'pro';
  elsif v_best_plan = 'plano-50-itens' then
    v_limit := 50;
    v_legacy_plan := 'none';
  elsif v_best_plan = 'plano-20-itens' then
    v_limit := 20;
    v_legacy_plan := 'none';
  else
    v_limit := 10;
    v_legacy_plan := 'none';
  end if;

  select coalesce(array_agg(distinct o.offer_id), '{}'::text[])
    into v_services
    from fooddf_private.service_plan_orders o
   where o.restaurant_id = rid
     and o.archived_at is null
     and o.offer_kind = 'service'
     and o.status = 'active'
     and (o.starts_on is null or o.starts_on <= v_today)
     and (o.expires_on is null or o.expires_on >= v_today);

  insert into fooddf_private.plan_assignments (restaurant_id, plan, plan_tier, item_limit, active_services, updated_at)
  values (rid, v_legacy_plan, v_best_plan, v_limit, coalesce(v_services, '{}'::text[]), now())
  on conflict (restaurant_id) do update
    set plan = excluded.plan,
        plan_tier = excluded.plan_tier,
        item_limit = excluded.item_limit,
        active_services = excluded.active_services,
        updated_at = now();
end;
$$;

-- Migra eventuais planos/serviços já ativos em plan_assignments para service_plan_orders sem duplicar
do $$
declare
  rec record;
  svc text;
begin
  for rec in
    select restaurant_id, plan_tier, active_services
      from fooddf_private.plan_assignments
     where (plan_tier is not null and plan_tier <> 'none')
        or coalesce(array_length(active_services, 1), 0) > 0
  loop
    if rec.plan_tier is not null and rec.plan_tier <> 'none' then
      if not exists (
        select 1 from fooddf_private.service_plan_orders
         where restaurant_id = rec.restaurant_id
           and offer_id = rec.plan_tier
           and archived_at is null
      ) then
        insert into fooddf_private.service_plan_orders (
          restaurant_id, offer_id, offer_kind, offer_title, price_label, status, starts_on
        ) values (
          rec.restaurant_id,
          rec.plan_tier,
          'plan',
          case rec.plan_tier
            when 'plano-20-itens' then 'Até 20 itens'
            when 'plano-50-itens' then 'Até 50 itens'
            when 'plano-ilimitado' then 'Cadastro ilimitado'
            else rec.plan_tier
          end,
          case rec.plan_tier
            when 'plano-20-itens' then 'R$ 19,90/mês'
            when 'plano-50-itens' then 'R$ 49,90/mês'
            when 'plano-ilimitado' then 'R$ 119,90/mês'
            else ''
          end,
          'active',
          (now() at time zone 'America/Sao_Paulo')::date
        );
      end if;
    end if;

    foreach svc in array coalesce(rec.active_services, '{}'::text[]) loop
      if not exists (
        select 1 from fooddf_private.service_plan_orders
         where restaurant_id = rec.restaurant_id
           and offer_id = svc
           and archived_at is null
      ) then
        insert into fooddf_private.service_plan_orders (
          restaurant_id, offer_id, offer_kind, offer_title, price_label, status, starts_on
        ) values (
          rec.restaurant_id,
          svc,
          'service',
          case svc
            when 'criacao-imagens' then 'Criação de imagens para restaurante'
            when 'configuracao-restaurante' then 'Configuração do restaurante'
            when 'destaque-restaurante' then 'Destaque do restaurante'
            else svc
          end,
          case svc
            when 'criacao-imagens' then 'R$ 74,90'
            when 'configuracao-restaurante' then 'R$ 149,90'
            when 'destaque-restaurante' then 'R$ 49,90'
            else ''
          end,
          'active',
          (now() at time zone 'America/Sao_Paulo')::date
        );
      end if;
    end loop;
  end loop;
end $$;

-- RPC chamada pelo restaurante ao clicar em "ADQUIRIR" no painel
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
  if not fooddf_private.can_manage(p_restaurant_id) and not fooddf_private.can_manage_restaurant(p_restaurant_id) then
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

grant execute on function public.fooddf_request_service_plan(text, text, text, text, text) to authenticated;

-- Atualiza fooddf_restaurant_services_plans para também retornar solicitações pendentes e prazos ao restaurante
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
  if not fooddf_private.can_manage(rid) and not fooddf_private.can_manage_restaurant(rid) then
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

-- RPC Master: lista todas as solicitações e contratações de Serviços e Planos
create or replace function public.fooddf_master_list_service_plan_orders()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  update fooddf_private.service_plan_orders
     set status = 'expired',
         updated_at = now()
   where archived_at is null
     and status = 'active'
     and expires_on is not null
     and expires_on < v_today;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'restaurant_id', o.restaurant_id,
        'restaurant_name', r.name,
        'restaurant_city', r.city,
        'restaurant_state', r.state,
        'restaurant_cuisine', r.cuisine,
        'restaurant_whatsapp', r.whatsapp,
        'offer_id', o.offer_id,
        'offer_kind', o.offer_kind,
        'offer_title', o.offer_title,
        'price_label', o.price_label,
        'status', o.status,
        'starts_on', o.starts_on,
        'expires_on', o.expires_on,
        'notes', o.notes,
        'requested_at', o.requested_at,
        'updated_at', o.updated_at
      )
      order by
        case o.status when 'requested' then 0 when 'active' then 1 else 2 end asc,
        o.requested_at desc
    )
    from fooddf_private.service_plan_orders o
    join public.restaurants r on r.id = o.restaurant_id
   where o.archived_at is null
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.fooddf_master_list_service_plan_orders() to authenticated;

-- RPC Master: criar ou editar prazo/status/serviço escolhido
create or replace function public.fooddf_master_save_service_plan_order(
  p_id uuid default null,
  p_restaurant_id text default null,
  p_offer_id text default null,
  p_offer_kind text default null,
  p_offer_title text default null,
  p_price_label text default '',
  p_status text default 'active',
  p_starts_on date default null,
  p_expires_on date default null,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rid text;
  v_id uuid;
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  if p_status not in ('requested', 'active', 'expired') then
    raise exception 'Status inválido';
  end if;

  if p_starts_on is not null and p_expires_on is not null and p_expires_on < p_starts_on then
    raise exception 'A data final do prazo não pode ser anterior à data inicial';
  end if;

  if p_id is not null then
    select restaurant_id into v_rid from fooddf_private.service_plan_orders where id = p_id and archived_at is null;
    if v_rid is null then
      raise exception 'Registro não encontrado';
    end if;

    -- Se estiver ativando um plano mensal, arquiva outros planos mensais ativos anteriores desse restaurante
    if p_status = 'active' and coalesce(p_offer_kind, 'plan') = 'plan' then
      update fooddf_private.service_plan_orders
         set archived_at = now(),
             status = 'removed',
             updated_at = now()
       where restaurant_id = v_rid
         and id <> p_id
         and offer_kind = 'plan'
         and status = 'active'
         and archived_at is null;
    end if;

    update fooddf_private.service_plan_orders
       set offer_id = coalesce(nullif(trim(p_offer_id), ''), offer_id),
           offer_kind = coalesce(nullif(trim(p_offer_kind), ''), offer_kind),
           offer_title = coalesce(nullif(trim(p_offer_title), ''), offer_title),
           price_label = coalesce(p_price_label, price_label),
           status = p_status,
           starts_on = p_starts_on,
           expires_on = p_expires_on,
           notes = left(coalesce(p_notes, ''), 300),
           updated_at = now()
     where id = p_id
    returning id into v_id;
  else
    v_rid := trim(coalesce(p_restaurant_id, ''));
    if not exists (select 1 from public.restaurants where id = v_rid) then
      raise exception 'Restaurante não encontrado';
    end if;

    if p_status = 'active' and p_offer_kind = 'plan' then
      update fooddf_private.service_plan_orders
         set archived_at = now(),
             status = 'removed',
             updated_at = now()
       where restaurant_id = v_rid
         and offer_kind = 'plan'
         and status = 'active'
         and archived_at is null;
    end if;

    insert into fooddf_private.service_plan_orders (
      restaurant_id, offer_id, offer_kind, offer_title, price_label, status, starts_on, expires_on, notes
    ) values (
      v_rid,
      trim(p_offer_id),
      p_offer_kind,
      left(trim(p_offer_title), 140),
      left(trim(coalesce(p_price_label, '')), 60),
      p_status,
      coalesce(p_starts_on, (now() at time zone 'America/Sao_Paulo')::date),
      p_expires_on,
      left(coalesce(p_notes, ''), 300)
    )
    returning id into v_id;
  end if;

  perform fooddf_private.sync_plan_assignments_from_orders(v_rid);

  return jsonb_build_object('id', v_id, 'restaurant_id', v_rid);
end;
$$;

grant execute on function public.fooddf_master_save_service_plan_order(uuid, text, text, text, text, text, text, date, date, text) to authenticated;

-- RPC Master: excluir o Serviço ou Plano escolhido do restaurante
create or replace function public.fooddf_master_remove_service_plan_order(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rid text;
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  update fooddf_private.service_plan_orders
     set archived_at = now(),
         status = 'removed',
         updated_at = now()
   where id = p_id
     and archived_at is null
  returning restaurant_id into v_rid;

  if v_rid is not null then
    perform fooddf_private.sync_plan_assignments_from_orders(v_rid);
    return true;
  end if;

  return false;
end;
$$;

grant execute on function public.fooddf_master_remove_service_plan_order(uuid) to authenticated;

-- Mantém fooddf_master_set_services_plans (modal Editar restaurante) sincronizado com service_plan_orders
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
  v_plan_id text;
  v_title text;
  v_price text;
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  if not exists (select 1 from public.restaurants where id = rid) then
    raise exception 'Restaurante não encontrado';
  end if;

  if remove_service is not null and trim(remove_service) <> '' then
    update fooddf_private.service_plan_orders
       set archived_at = now(),
           status = 'removed',
           updated_at = now()
     where restaurant_id = rid
       and offer_id = trim(remove_service)
       and archived_at is null;
    perform fooddf_private.sync_plan_assignments_from_orders(rid);
    return public.fooddf_restaurant_services_plans(rid);
  end if;

  if v_clean in ('none', 'plan:none', 'free', 'trial') then
    update fooddf_private.service_plan_orders
       set archived_at = now(),
           status = 'removed',
           updated_at = now()
     where restaurant_id = rid
       and offer_kind = 'plan'
       and archived_at is null;
    perform fooddf_private.sync_plan_assignments_from_orders(rid);
    return public.fooddf_restaurant_services_plans(rid);
  elsif v_clean in ('plano-20-itens', 'plan:plano-20-itens', 'plano-50-itens', 'plan:plano-50-itens', 'plano-ilimitado', 'plan:plano-ilimitado', 'pro') then
    v_plan_id := case
      when v_clean in ('plano-ilimitado', 'plan:plano-ilimitado', 'pro') then 'plano-ilimitado'
      else replace(v_clean, 'plan:', '')
    end;
    v_title := case v_plan_id
      when 'plano-20-itens' then 'Até 20 itens'
      when 'plano-50-itens' then 'Até 50 itens'
      else 'Cadastro ilimitado'
    end;
    v_price := case v_plan_id
      when 'plano-20-itens' then 'R$ 19,90/mês'
      when 'plano-50-itens' then 'R$ 49,90/mês'
      else 'R$ 119,90/mês'
    end;
    perform public.fooddf_master_save_service_plan_order(
      null, rid, v_plan_id, 'plan', v_title, v_price, 'active',
      (now() at time zone 'America/Sao_Paulo')::date,
      ((now() at time zone 'America/Sao_Paulo')::date + 30),
      'Ativado pelo painel Master'
    );
    return public.fooddf_restaurant_services_plans(rid);
  elsif v_clean in (
    'criacao-imagens', 'service:criacao-imagens',
    'configuracao-restaurante', 'service:configuracao-restaurante',
    'destaque-restaurante', 'service:destaque-restaurante'
  ) then
    v_svc := replace(v_clean, 'service:', '');
    v_title := case v_svc
      when 'criacao-imagens' then 'Criação de imagens para restaurante'
      when 'configuracao-restaurante' then 'Configuração do restaurante'
      else 'Destaque do restaurante'
    end;
    v_price := case v_svc
      when 'criacao-imagens' then 'R$ 74,90'
      when 'configuracao-restaurante' then 'R$ 149,90'
      else 'R$ 49,90'
    end;
    if not exists (
      select 1 from fooddf_private.service_plan_orders
       where restaurant_id = rid and offer_id = v_svc and status = 'active' and archived_at is null
    ) then
      perform public.fooddf_master_save_service_plan_order(
        null, rid, v_svc, 'service', v_title, v_price, 'active',
        (now() at time zone 'America/Sao_Paulo')::date,
        null,
        'Serviço ativado pelo painel Master'
      );
    end if;
    return public.fooddf_restaurant_services_plans(rid);
  else
    raise exception 'Opção de serviço ou plano inválida';
  end if;
end;
$$;

-- Inclui cover_url e delivery_fee em fooddf_master_dashboard para a prévia real dos restaurantes
create or replace function public.fooddf_master_dashboard()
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
    'restaurants', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'name', r.name,
          'slug', r.slug,
          'state', r.state,
          'city', r.city,
          'address', r.address,
          'whatsapp', r.whatsapp,
          'cuisine', r.cuisine,
          'status', r.status,
          'active', r.active,
          'is_demo', r.is_demo,
          'cover_url', r.cover_url,
          'delivery_fee', coalesce(r.delivery_fee, 0),
          'created_at', r.created_at,
          'trial_started_at', p.trial_started_at,
          'requested_plan', p.requested_plan,
          'requested_at', p.requested_at,
          'visits', coalesce(ev.visits, 0),
          'whatsapp_clicks', coalesce(ev.whatsapp_clicks, 0),
          'reviews_count', coalesce(rv.reviews_count, 0),
          'avg_rating', coalesce(rv.avg_rating, 0)
        )
        order by r.created_at desc
      )
      from public.restaurants r
      left join public.restaurant_plans p on p.restaurant_id = r.id
      left join (
        select restaurant_id,
               count(*) filter (where event_type = 'visit')::int as visits,
               count(*) filter (where event_type = 'whatsapp')::int as whatsapp_clicks
          from public.catalog_events
         group by restaurant_id
      ) ev on ev.restaurant_id = r.id
      left join (
        select restaurant_id,
               count(*)::int as reviews_count,
               round(avg(rating)::numeric, 1) as avg_rating
          from public.order_reviews
         group by restaurant_id
      ) rv on rv.restaurant_id = r.id
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'restaurant_id', p.restaurant_id,
          'amount', p.amount,
          'paid_on', p.paid_on,
          'note', p.note
        )
        order by p.paid_on desc
      )
      from fooddf_private.plan_payments p
    ), '[]'::jsonb)
  );
end;
$$;
