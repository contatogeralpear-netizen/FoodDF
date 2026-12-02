-- Serviços: o master conclui ou cancela também pedidos que estão "Ativos" (vinculados à mão ou
-- ativados por engano), para o botão do restaurante voltar a "ADQUIRIR".
-- O editor de prazo não ativa mais um pedido de serviço solicitado: o caminho é CONCLUÍDO/CANCELADO.
-- Painel master: "Valor recebido no período" passa a somar os pagamentos do Mercado Pago (sem estornos).

create or replace function public.fooddf_master_service_order_complete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_today date := (now() at time zone 'America/Sao_Paulo')::date; v_rid text;
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update fooddf_private.service_plan_orders
     set status = 'completed', completed_at = now(), starts_on = coalesce(starts_on, v_today),
         expires_on = case when offer_id = 'destaque-restaurante' then v_today + 30 else expires_on end, updated_at = now()
   where id = p_id and offer_kind = 'service' and status in ('requested', 'active') and archived_at is null
  returning restaurant_id into v_rid;
  if v_rid is null then raise exception 'Este pedido já foi concluído ou cancelado.' using errcode = '22023'; end if;
  perform fooddf_private.sync_plan_assignments_from_orders(v_rid);
end;
$$;

create or replace function public.fooddf_billing_cancel_service_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_rid text;
begin
  update fooddf_private.service_plan_orders
     set status = 'cancelled', cancelled_at = now(), updated_at = now()
   where id = p_order_id and offer_kind = 'service' and status in ('requested', 'active') and archived_at is null
  returning restaurant_id into v_rid;
  if v_rid is null then raise exception 'Este pedido já foi concluído ou cancelado.' using errcode = '22023'; end if;
  update fooddf_private.billing_purchases
     set status = 'refunded', cancelled_at = coalesce(cancelled_at, now()), updated_at = now()
   where service_order_id = p_order_id and status = 'approved';
  perform fooddf_private.sync_plan_assignments_from_orders(v_rid);
  return jsonb_build_object('restaurant_id', v_rid);
end;
$$;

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
  v_current_status text;
  v_current_kind text;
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
    select restaurant_id, status, offer_kind into v_rid, v_current_status, v_current_kind
      from fooddf_private.service_plan_orders where id = p_id and archived_at is null;
    if v_rid is null then
      raise exception 'Registro não encontrado';
    end if;

    -- Pedido de serviço solicitado sai desse estado só por CONCLUÍDO ou CANCELADO.
    if v_current_kind = 'service' and v_current_status = 'requested' then
      raise exception 'Este pedido de serviço está aguardando: use Concluído ou Cancelado.' using errcode = '22023';
    end if;
    if v_current_status in ('completed', 'cancelled') then
      raise exception 'Este pedido já foi concluído ou cancelado.' using errcode = '22023';
    end if;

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
    -- Pagamentos registrados à mão + pagamentos aprovados no Mercado Pago (estornados ficam de fora).
    'payments', coalesce((
      select jsonb_agg(x.item order by x.paid_on desc, x.created_at desc)
      from (
        select p.paid_on, p.created_at,
               jsonb_build_object('id', p.id, 'restaurant_id', p.restaurant_id, 'amount', p.amount,
                                  'paid_on', p.paid_on, 'note', p.note, 'source', 'manual') as item
          from fooddf_private.plan_payments p
        union all
        select (coalesce(bp.paid_at, bp.created_at) at time zone 'America/Sao_Paulo')::date, bp.created_at,
               jsonb_build_object(
                 'id', bp.id, 'restaurant_id', bp.restaurant_id, 'amount', bp.amount,
                 'paid_on', (coalesce(bp.paid_at, bp.created_at) at time zone 'America/Sao_Paulo')::date,
                 'note', coalesce(pu.title, 'Pagamento online')
                         || case when pu.coupon_code is not null then ' · cupom ' || pu.coupon_code else '' end,
                 'source', 'mercadopago')
          from fooddf_private.billing_payments bp
          left join fooddf_private.billing_purchases pu on pu.id = bp.purchase_id
         where bp.status = 'approved'
           and bp.amount > 0
           and coalesce(pu.status, '') <> 'refunded'
      ) x
    ), '[]'::jsonb)
  );
end;
$$;
