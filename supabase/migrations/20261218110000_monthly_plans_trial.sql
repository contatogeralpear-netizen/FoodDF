-- Planos mensais sem cobrança recorrente + teste grátis de 7 dias para restaurantes novos.
--
-- * Cada pagamento de plano (Pix ou cartão, pelo Checkout do Mercado Pago) libera 30 dias.
--   Pagar o mesmo plano antes do vencimento soma mais 30 dias ao fim do período atual.
--   Trocar de plano começa um novo período de 30 dias a partir de hoje.
-- * O plano vale até o fim do dia de expires_on (horário de Brasília). Sem novo pagamento,
--   a rotina de hora em hora devolve o restaurante ao plano padrão (10 itens, sem recursos do Ilimitado).
-- * Teste grátis: todo restaurante novo ganha o Plano Ilimitado por 7 dias, uma única vez por conta (e-mail).

-- 1. Marca de teste grátis nos pedidos de plano.
alter table fooddf_private.service_plan_orders add column if not exists is_trial boolean not null default false;

-- 2. Contas que já usaram (ou não têm direito a) o teste grátis.
create table if not exists fooddf_private.trial_grants (
  email text primary key,
  restaurant_id text,
  granted_at timestamptz not null default now()
);
alter table fooddf_private.trial_grants enable row level security;
revoke all on fooddf_private.trial_grants from anon, authenticated;

-- Restaurantes que já existem não ganham teste ("somente para novos restaurantes").
insert into fooddf_private.trial_grants (email, restaurant_id)
select lower(u.email), r.id
  from public.restaurants r
  join auth.users u on u.id = r.owner_id
 where u.email is not null
on conflict do nothing;
insert into fooddf_private.trial_grants (email, restaurant_id)
select lower(m.email), m.restaurant_id from fooddf_private.restaurant_members m where m.email is not null
on conflict do nothing;

-- 3. Fim exato de um plano: meia-noite (Brasília) depois do último dia.
create or replace function fooddf_private.plan_ends_at(p_expires_on date)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case when p_expires_on is null then null else ((p_expires_on + 1)::timestamp at time zone 'America/Sao_Paulo') end;
$$;

-- 4. Teste grátis ao criar o restaurante.
create or replace function fooddf_private.start_restaurant_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if new.is_demo or new.owner_id is null then return new; end if;
  select lower(email) into v_email from auth.users where id = new.owner_id;
  if v_email is null then return new; end if;
  insert into fooddf_private.trial_grants (email, restaurant_id) values (v_email, new.id) on conflict do nothing;
  if not found then return new; end if; -- esta conta já usou o teste
  insert into public.restaurant_plans (restaurant_id, trial_started_at) values (new.id, now())
  on conflict (restaurant_id) do update set trial_started_at = excluded.trial_started_at;
  insert into fooddf_private.service_plan_orders
    (restaurant_id, offer_id, offer_kind, offer_title, price_label, status, starts_on, expires_on, notes, requested_at, is_trial)
  values
    (new.id, 'plano-ilimitado', 'plan', 'Plano cadastro ilimitado', 'Grátis por 7 dias', 'active', v_today, v_today + 7,
     'Teste grátis de 7 dias', now(), true);
  perform fooddf_private.sync_plan_assignments_from_orders(new.id);
  return new;
end;
$$;
revoke all on function fooddf_private.start_restaurant_trial() from public, anon, authenticated;

drop trigger if exists restaurants_start_trial on public.restaurants;
create trigger restaurants_start_trial
after insert on public.restaurants
for each row execute function fooddf_private.start_restaurant_trial();

-- 5. Ativação de uma compra paga: plano vale 30 dias (sem renovação automática).
create or replace function fooddf_private.billing_activate(p_purchase_id uuid, p_free_plan boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p fooddf_private.billing_purchases;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_order uuid;
  v_current_end date;
  v_end date;
begin
  select * into p from fooddf_private.billing_purchases where id = p_purchase_id for update;
  if not found or p.service_order_id is not null then return; end if;
  if p.offer_kind = 'plan' then
    -- Mesmo plano ainda vigente (inclusive o teste grátis do Ilimitado): soma 30 dias ao fim atual.
    select max(expires_on) into v_current_end
      from fooddf_private.service_plan_orders
     where restaurant_id = p.restaurant_id and offer_kind = 'plan' and offer_id = p.offer_id
       and status = 'active' and archived_at is null and expires_on >= v_today;
    v_end := greatest(coalesce(v_current_end, v_today), v_today) + 30;
    update fooddf_private.service_plan_orders set status = 'removed', archived_at = now(), updated_at = now()
     where restaurant_id = p.restaurant_id and offer_kind = 'plan' and status in ('active', 'requested') and archived_at is null;
    insert into fooddf_private.service_plan_orders (restaurant_id, offer_id, offer_kind, offer_title, price_label, status, starts_on, expires_on, notes, requested_at)
    values (p.restaurant_id, p.offer_id, 'plan', p.title, 'R$ ' || replace(to_char(p.amount / 100.0, 'FM9999990.00'), '.', ','),
            'active', v_today, v_end,
            case when p.amount = 0 then 'Cupom de 100%' else 'Pago pelo Mercado Pago' end || ' · 30 dias' || coalesce(' · cupom ' || p.coupon_code, ''),
            now())
    returning id into v_order;
  else
    insert into fooddf_private.service_plan_orders (restaurant_id, offer_id, offer_kind, offer_title, price_label, status, starts_on, expires_on, notes, requested_at)
    values (p.restaurant_id, p.offer_id, p.offer_kind, p.title, 'R$ ' || replace(to_char(p.amount / 100.0, 'FM9999990.00'), '.', ','),
            'requested', null, null,
            case when p.amount = 0 then 'Cupom de 100%' else 'Pago pelo Mercado Pago' end || coalesce(' · cupom ' || p.coupon_code, ''),
            now())
    returning id into v_order;
  end if;
  update fooddf_private.billing_purchases set service_order_id = v_order, updated_at = now() where id = p_purchase_id;
  perform fooddf_private.sync_plan_assignments_from_orders(p.restaurant_id);
end;
$$;

-- 6. Pagamento confirmado: planos agora seguem o mesmo caminho dos serviços avulsos.
create or replace function public.fooddf_billing_apply_payment(p_purchase_id uuid, p_mp_payment_id text, p_mp_status text, p_amount integer, p_paid_at timestamp with time zone)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare p fooddf_private.billing_purchases; v_status text; v_notify boolean := false; v_restaurant text;
begin
  select * into p from fooddf_private.billing_purchases where id = p_purchase_id for update;
  if not found then return jsonb_build_object('error', 'Compra não encontrada'); end if;
  insert into fooddf_private.billing_payments (purchase_id, restaurant_id, mp_payment_id, amount, status, paid_at)
  values (p.id, p.restaurant_id, p_mp_payment_id, coalesce(p_amount, 0), p_mp_status, p_paid_at)
  on conflict (mp_payment_id) do update set status = excluded.status, paid_at = coalesce(excluded.paid_at, fooddf_private.billing_payments.paid_at);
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
  v_notify := v_status = 'approved' and p.status <> 'approved' and p.offer_kind = 'service';
  update fooddf_private.billing_purchases
     set status = v_status, mp_payment_id = p_mp_payment_id,
         paid_at = case when v_status = 'approved' then coalesce(paid_at, p_paid_at, now()) else paid_at end,
         cancelled_at = case when v_status in ('refunded', 'cancelled') then coalesce(cancelled_at, now()) else cancelled_at end, updated_at = now()
   where id = p.id;
  if v_status = 'approved' then
    perform fooddf_private.billing_activate(p.id);
  elsif v_status = 'refunded' and p.service_order_id is not null then
    update fooddf_private.service_plan_orders
       set status = case when offer_kind = 'plan' then 'removed' else 'cancelled' end,
           archived_at = case when offer_kind = 'plan' then coalesce(archived_at, now()) else archived_at end,
           cancelled_at = coalesce(cancelled_at, now()), updated_at = now()
     where id = p.service_order_id and status <> 'cancelled';
    perform fooddf_private.sync_plan_assignments_from_orders(p.restaurant_id);
  end if;
  select name into v_restaurant from public.restaurants where id = p.restaurant_id;
  return jsonb_build_object('restaurant_id', p.restaurant_id, 'restaurant_name', v_restaurant, 'status', v_status,
                            'notify', v_notify, 'title', p.title, 'amount', p.amount);
end;
$$;

-- 7. Nova compra: permite renovar o mesmo plano (até 60 dias de antecedência).
create or replace function public.fooddf_billing_create_purchase(p_restaurant_id text, p_offer_id text, p_coupon_code text, p_payer_email text, p_created_by uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare q jsonb; v_id uuid; v_end date; v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  q := public.fooddf_billing_quote(p_restaurant_id, p_offer_id, p_coupon_code);
  if q ? 'error' then return q; end if;
  if q->>'offer_kind' = 'plan' then
    select max(expires_on) into v_end from fooddf_private.service_plan_orders
     where restaurant_id = p_restaurant_id and offer_id = p_offer_id and offer_kind = 'plan' and status = 'active' and archived_at is null;
    if v_end is not null and v_end > v_today + 60 then
      return jsonb_build_object('error', 'Seu plano já está pago até ' || to_char(v_end, 'DD/MM/YYYY') || '. Você pode renovar mais perto do vencimento.');
    end if;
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

-- 8. Painel: devolve o fim exato do plano atual e se é teste grátis (para o cronômetro).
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
  v_current fooddf_private.service_plan_orders;
begin
  if not fooddf_private.can_manage(rid) then
    return jsonb_build_object('plan_tier', 'none', 'item_limit', 10, 'active_services', '[]'::jsonb, 'orders', '[]'::jsonb);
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

  select * into v_current from fooddf_private.service_plan_orders o
   where o.restaurant_id = rid and o.offer_kind = 'plan' and o.status = 'active' and o.archived_at is null and o.offer_id = v_tier
   order by o.expires_on desc nulls first limit 1;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', o.id, 'offer_id', o.offer_id, 'offer_kind', o.offer_kind, 'offer_title', o.offer_title,
      'price_label', o.price_label, 'status', o.status, 'starts_on', o.starts_on, 'expires_on', o.expires_on,
      'ends_at', fooddf_private.plan_ends_at(o.expires_on), 'is_trial', o.is_trial, 'requested_at', o.requested_at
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
    'orders', v_orders,
    'plan_ends_at', case when v_current.id is null then null else fooddf_private.plan_ends_at(v_current.expires_on) end,
    'plan_is_trial', coalesce(v_current.is_trial, false)
  );
end;
$$;

-- 9. Vencimento automático: devolve ao plano padrão quem não pagou (roda de hora em hora).
create or replace function fooddf_private.expire_plans()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  r record;
  n integer := 0;
begin
  for r in
    select distinct restaurant_id from fooddf_private.service_plan_orders
     where archived_at is null and status = 'active' and expires_on is not null and expires_on < v_today
  loop
    perform fooddf_private.sync_plan_assignments_from_orders(r.restaurant_id);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function fooddf_private.expire_plans() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'fooddf-expire-plans';
select cron.schedule('fooddf-expire-plans', '5 * * * *', 'select fooddf_private.expire_plans()');
