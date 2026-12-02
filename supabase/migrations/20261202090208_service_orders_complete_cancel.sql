-- Serviços avulsos pagos viram "Solicitado" até o master marcar Concluído ou Cancelado (com estorno).
-- Planos continuam ativando na hora e liberando o limite de itens.

alter table fooddf_private.service_plan_orders drop constraint if exists service_plan_orders_status_check;
alter table fooddf_private.service_plan_orders add constraint service_plan_orders_status_check
  check (status in ('requested', 'active', 'expired', 'removed', 'completed', 'cancelled'));
alter table fooddf_private.service_plan_orders add column if not exists completed_at timestamptz;
alter table fooddf_private.service_plan_orders add column if not exists cancelled_at timestamptz;

-- Serviço pago → pedido "requested" (aguardando a equipe). Plano pago → ativo na hora.
create or replace function fooddf_private.billing_activate(p_purchase_id uuid, p_free_plan boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare p fooddf_private.billing_purchases; v_today date := (now() at time zone 'America/Sao_Paulo')::date; v_order uuid;
begin
  select * into p from fooddf_private.billing_purchases where id = p_purchase_id for update;
  if not found or p.service_order_id is not null then return; end if;
  if p.offer_kind = 'plan' then
    update fooddf_private.service_plan_orders set status = 'removed', archived_at = now(), updated_at = now()
     where restaurant_id = p.restaurant_id and offer_kind = 'plan' and status in ('active', 'requested') and archived_at is null;
  end if;
  insert into fooddf_private.service_plan_orders (restaurant_id, offer_id, offer_kind, offer_title, price_label, status, starts_on, expires_on, notes, requested_at)
  values (p.restaurant_id, p.offer_id, p.offer_kind, p.title, 'R$ ' || replace(to_char(p.amount / 100.0, 'FM9999990.00'), '.', ','),
          case when p.offer_kind = 'service' then 'requested' else 'active' end,
          case when p.offer_kind = 'service' then null else v_today end,
          case when p.offer_kind = 'plan' and p_free_plan then v_today + 30 else null end,
          case when p.amount = 0 then 'Cupom de 100%' else 'Pago pelo Mercado Pago' end || coalesce(' · cupom ' || p.coupon_code, ''),
          now())
  returning id into v_order;
  update fooddf_private.billing_purchases set service_order_id = v_order, updated_at = now() where id = p_purchase_id;
  perform fooddf_private.sync_plan_assignments_from_orders(p.restaurant_id);
end;
$$;

-- Não deixa comprar de novo o mesmo serviço enquanto o pedido anterior estiver em andamento.
create or replace function public.fooddf_billing_create_purchase(
  p_restaurant_id text, p_offer_id text, p_coupon_code text, p_payer_email text, p_created_by uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare q jsonb; v_id uuid;
begin
  q := public.fooddf_billing_quote(p_restaurant_id, p_offer_id, p_coupon_code);
  if q ? 'error' then return q; end if;
  if q->>'offer_kind' = 'plan' and exists (
    select 1 from fooddf_private.billing_purchases where restaurant_id = p_restaurant_id and offer_id = p_offer_id and status = 'authorized'
  ) then
    return jsonb_build_object('error', 'Este plano já está ativo no seu restaurante.');
  end if;
  if q->>'offer_kind' = 'service' and exists (
    select 1 from fooddf_private.service_plan_orders
     where restaurant_id = p_restaurant_id and offer_id = p_offer_id and status = 'requested' and archived_at is null
  ) then
    return jsonb_build_object('error', 'Este serviço já foi solicitado e está em andamento. Quando nossa equipe concluir, você pode contratar de novo.');
  end if;
  insert into fooddf_private.billing_purchases (restaurant_id, offer_id, offer_kind, title, list_price, discount, amount, coupon_id, coupon_code, payer_email, created_by)
  values (p_restaurant_id, p_offer_id, q->>'offer_kind', q->>'title', (q->>'list_price')::int, (q->>'discount')::int, (q->>'amount')::int,
          nullif(q->>'coupon_id', '')::uuid, q->>'coupon_code', nullif(lower(trim(coalesce(p_payer_email, ''))), ''), p_created_by)
  returning id into v_id;
  return q || jsonb_build_object('purchase_id', v_id);
end;
$$;

-- Pagamento avulso: estorno feito no próprio Mercado Pago também cancela o pedido.
-- Devolve "notify" = true na primeira aprovação de um serviço (aviso por e-mail ao master).
create or replace function public.fooddf_billing_apply_payment(
  p_purchase_id uuid, p_mp_payment_id text, p_mp_status text, p_amount integer, p_paid_at timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p fooddf_private.billing_purchases; v_status text; v_notify boolean := false; v_restaurant text;
begin
  select * into p from fooddf_private.billing_purchases where id = p_purchase_id for update;
  if not found then return jsonb_build_object('error', 'Compra não encontrada'); end if;
  insert into fooddf_private.billing_payments (purchase_id, restaurant_id, mp_payment_id, amount, status, paid_at)
  values (p.id, p.restaurant_id, p_mp_payment_id, coalesce(p_amount, 0), p_mp_status, p_paid_at)
  on conflict (mp_payment_id) do update set status = excluded.status, paid_at = coalesce(excluded.paid_at, fooddf_private.billing_payments.paid_at);
  if p.offer_kind = 'plan' then return jsonb_build_object('restaurant_id', p.restaurant_id); end if;
  v_status := case p_mp_status
    when 'approved' then 'approved'
    when 'refunded' then 'refunded' when 'charged_back' then 'refunded'
    when 'rejected' then 'rejected' when 'cancelled' then 'cancelled'
    else 'pending' end;
  if p.status in ('approved', 'refunded') and v_status in ('pending', 'rejected', 'cancelled') then
    return jsonb_build_object('restaurant_id', p.restaurant_id);
  end if;
  if p.status = 'refunded' and v_status = 'approved' then
    return jsonb_build_object('restaurant_id', p.restaurant_id, 'status', 'refunded');
  end if;
  v_notify := v_status = 'approved' and p.status <> 'approved';
  update fooddf_private.billing_purchases
     set status = v_status, mp_payment_id = p_mp_payment_id,
         paid_at = case when v_status = 'approved' then coalesce(paid_at, p_paid_at, now()) else paid_at end,
         cancelled_at = case when v_status in ('refunded', 'cancelled') then coalesce(cancelled_at, now()) else cancelled_at end, updated_at = now()
   where id = p.id;
  if v_status = 'approved' then
    perform fooddf_private.billing_activate(p.id);
  elsif v_status = 'refunded' and p.service_order_id is not null then
    update fooddf_private.service_plan_orders set status = 'cancelled', cancelled_at = coalesce(cancelled_at, now()), updated_at = now()
     where id = p.service_order_id and status <> 'cancelled';
    perform fooddf_private.sync_plan_assignments_from_orders(p.restaurant_id);
  end if;
  select name into v_restaurant from public.restaurants where id = p.restaurant_id;
  return jsonb_build_object('restaurant_id', p.restaurant_id, 'restaurant_name', v_restaurant, 'status', v_status,
                            'notify', v_notify, 'title', p.title, 'amount', p.amount);
end;
$$;

-- Master: marca o serviço como concluído (o botão do restaurante volta para "ADQUIRIR").
create or replace function public.fooddf_master_service_order_complete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'America/Sao_Paulo')::date; v_rid text;
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update fooddf_private.service_plan_orders
     set status = 'completed', completed_at = now(), starts_on = coalesce(starts_on, v_today),
         expires_on = case when offer_id = 'destaque-restaurante' then v_today + 30 else expires_on end, updated_at = now()
   where id = p_id and offer_kind = 'service' and status = 'requested' and archived_at is null
  returning restaurant_id into v_rid;
  if v_rid is null then raise exception 'Este pedido não está aguardando conclusão.' using errcode = '22023'; end if;
  perform fooddf_private.sync_plan_assignments_from_orders(v_rid);
end;
$$;

-- Servidor (service role): dados do pedido e do pagamento para o cancelamento com estorno.
create or replace function public.fooddf_billing_service_order_info(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'restaurant_id', o.restaurant_id, 'offer_kind', o.offer_kind, 'offer_title', o.offer_title, 'status', o.status,
    'purchase', (select jsonb_build_object('id', b.id, 'amount', b.amount, 'status', b.status, 'mp_payment_id', b.mp_payment_id)
                   from fooddf_private.billing_purchases b where b.service_order_id = o.id order by b.created_at desc limit 1)
  ) from fooddf_private.service_plan_orders o where o.id = p_order_id;
$$;

-- Servidor (service role): cancela o pedido depois do estorno (ou sem estorno, se não houve pagamento).
create or replace function public.fooddf_billing_cancel_service_order(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_rid text;
begin
  update fooddf_private.service_plan_orders
     set status = 'cancelled', cancelled_at = now(), updated_at = now()
   where id = p_order_id and offer_kind = 'service' and status = 'requested' and archived_at is null
  returning restaurant_id into v_rid;
  if v_rid is null then raise exception 'Este pedido não está aguardando conclusão.' using errcode = '22023'; end if;
  update fooddf_private.billing_purchases
     set status = 'refunded', cancelled_at = coalesce(cancelled_at, now()), updated_at = now()
   where service_order_id = p_order_id and status = 'approved';
  perform fooddf_private.sync_plan_assignments_from_orders(v_rid);
  return jsonb_build_object('restaurant_id', v_rid);
end;
$$;

-- Master: quantidade de serviços aguardando a equipe (notificação no menu).
create or replace function public.fooddf_master_pending_service_requests()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  return (select count(*)::int from fooddf_private.service_plan_orders
           where offer_kind = 'service' and status = 'requested' and archived_at is null);
end;
$$;

-- Lista do master com dados do pagamento (pago online, valor, cupom) e datas de conclusão/cancelamento.
create or replace function public.fooddf_master_list_service_plan_orders()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update fooddf_private.service_plan_orders set status = 'expired', updated_at = now()
   where archived_at is null and status = 'active' and expires_on is not null and expires_on < v_today;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', o.id, 'restaurant_id', o.restaurant_id, 'restaurant_name', r.name, 'restaurant_city', r.city,
        'restaurant_state', r.state, 'restaurant_cuisine', r.cuisine, 'restaurant_whatsapp', r.whatsapp,
        'offer_id', o.offer_id, 'offer_kind', o.offer_kind, 'offer_title', o.offer_title, 'price_label', o.price_label,
        'status', o.status, 'starts_on', o.starts_on, 'expires_on', o.expires_on, 'notes', o.notes,
        'requested_at', o.requested_at, 'updated_at', o.updated_at, 'completed_at', o.completed_at, 'cancelled_at', o.cancelled_at,
        'payment', (select jsonb_build_object('amount', b.amount, 'status', b.status, 'paid_online', b.mp_payment_id is not null, 'coupon_code', b.coupon_code)
                      from fooddf_private.billing_purchases b where b.service_order_id = o.id order by b.created_at desc limit 1)
      ) order by case o.status when 'requested' then 0 when 'active' then 1 else 2 end, o.requested_at desc)
      from fooddf_private.service_plan_orders o join public.restaurants r on r.id = o.restaurant_id
     where o.archived_at is null
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.fooddf_master_service_order_complete(uuid) from public, anon;
grant execute on function public.fooddf_master_service_order_complete(uuid) to authenticated;
revoke all on function public.fooddf_master_pending_service_requests() from public, anon;
grant execute on function public.fooddf_master_pending_service_requests() to authenticated;
revoke all on function public.fooddf_billing_service_order_info(uuid) from public, anon, authenticated;
grant execute on function public.fooddf_billing_service_order_info(uuid) to service_role;
revoke all on function public.fooddf_billing_cancel_service_order(uuid) from public, anon, authenticated;
grant execute on function public.fooddf_billing_cancel_service_order(uuid) to service_role;
revoke all on function public.fooddf_billing_create_purchase(text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.fooddf_billing_create_purchase(text, text, text, text, uuid) to service_role;
revoke all on function public.fooddf_billing_apply_payment(uuid, text, text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.fooddf_billing_apply_payment(uuid, text, text, integer, timestamptz) to service_role;
