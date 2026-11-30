-- Cobrança pelo Mercado Pago (serviços avulsos e assinaturas dos planos), cupons de desconto,
-- extrato do restaurante e congelamento de itens quando o plano é cancelado.
-- Tabelas em fooddf_private (fora da API REST). Funções fooddf_billing_* só para o servidor
-- (service_role), exceto o extrato (dono do restaurante) e fooddf_master_coupon_* (conta master).

-- ===== Congelamento de itens acima do limite do plano =====
alter table public.products add column if not exists frozen boolean not null default false;

create or replace function fooddf_private.guard_frozen_product()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.frozen is distinct from old.frozen then
      raise exception 'O congelamento de itens é controlado pelo plano.' using errcode = '42501';
    end if;
    if new.frozen and new.active then
      raise exception 'Este item está congelado pelo limite do plano. Contrate um plano em "Serviços e Planos" para reativá-lo.' using errcode = '42501';
    end if;
  end if;
  if new.frozen then new.active := false; end if;
  return new;
end;
$$;
drop trigger if exists tr_guard_frozen_product on public.products;
create trigger tr_guard_frozen_product before update on public.products
  for each row execute function fooddf_private.guard_frozen_product();

-- Mantém ativos só os primeiros N itens (ordem do cardápio); os demais ficam congelados (inativos, não excluídos).
-- Ao voltar para um plano maior, os congelados são reativados até o novo limite.
create or replace function fooddf_private.apply_item_limit(rid text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_limit integer := fooddf_private.restaurant_item_limit(rid);
begin
  if v_limit is null then
    update public.products set frozen = false, active = true where restaurant_id = rid and frozen;
    return;
  end if;
  with ranked as (
    select id, row_number() over (order by frozen, sort_order, created_at, id) as rn
      from public.products where restaurant_id = rid
  )
  update public.products p
     set frozen = (r.rn > v_limit),
         active = case when r.rn > v_limit then false when p.frozen then true else p.active end
    from ranked r
   where p.id = r.id and p.frozen is distinct from (r.rn > v_limit);
end;
$$;

-- Recalcula o plano a partir dos pedidos e aplica o limite de itens (vale também para mudanças feitas pelo master).
create or replace function fooddf_private.sync_plan_assignments_from_orders(rid text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_best_plan text := 'none';
  v_limit integer := 10;
  v_legacy_plan text := 'none';
  v_services text[] := '{}'::text[];
begin
  update fooddf_private.service_plan_orders set status = 'expired', updated_at = now()
   where restaurant_id = rid and archived_at is null and status = 'active' and expires_on is not null and expires_on < v_today;
  select o.offer_id into v_best_plan from fooddf_private.service_plan_orders o
   where o.restaurant_id = rid and o.archived_at is null and o.offer_kind = 'plan' and o.status = 'active'
     and (o.starts_on is null or o.starts_on <= v_today) and (o.expires_on is null or o.expires_on >= v_today)
   order by case o.offer_id when 'plano-ilimitado' then 3 when 'plano-50-itens' then 2 when 'plano-20-itens' then 1 else 0 end desc, o.updated_at desc
   limit 1;
  if v_best_plan is null then v_best_plan := 'none'; end if;
  if v_best_plan = 'plano-ilimitado' then v_limit := null; v_legacy_plan := 'pro';
  elsif v_best_plan = 'plano-50-itens' then v_limit := 50;
  elsif v_best_plan = 'plano-20-itens' then v_limit := 20;
  else v_limit := 10; end if;
  select coalesce(array_agg(distinct o.offer_id), '{}'::text[]) into v_services from fooddf_private.service_plan_orders o
   where o.restaurant_id = rid and o.archived_at is null and o.offer_kind = 'service' and o.status = 'active'
     and (o.starts_on is null or o.starts_on <= v_today) and (o.expires_on is null or o.expires_on >= v_today);
  insert into fooddf_private.plan_assignments (restaurant_id, plan, plan_tier, item_limit, active_services, updated_at)
  values (rid, v_legacy_plan, v_best_plan, v_limit, coalesce(v_services, '{}'::text[]), now())
  on conflict (restaurant_id) do update set plan = excluded.plan, plan_tier = excluded.plan_tier, item_limit = excluded.item_limit,
    active_services = excluded.active_services, updated_at = now();
  perform fooddf_private.apply_item_limit(rid);
end;
$$;

-- ===== Cupons =====
create table if not exists fooddf_private.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{3,30}$'),
  description text not null default '' check (char_length(description) <= 200),
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  applies_to text not null default 'all' check (applies_to in ('all', 'services', 'plans')),
  offer_ids text[] not null default '{}',
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  per_restaurant_limit integer not null default 1 check (per_restaurant_limit > 0),
  valid_from timestamptz,
  valid_until timestamptz,
  active boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100),
  check (valid_from is null or valid_until is null or valid_from < valid_until)
);

-- ===== Compras e pagamentos (extrato) =====
create table if not exists fooddf_private.billing_purchases (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  offer_id text not null,
  offer_kind text not null check (offer_kind in ('service', 'plan')),
  title text not null,
  list_price integer not null check (list_price >= 0),
  discount integer not null default 0 check (discount >= 0),
  amount integer not null check (amount >= 0),
  coupon_id uuid references fooddf_private.coupons(id) on delete set null,
  coupon_code text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'authorized', 'rejected', 'cancelled', 'paused', 'refunded')),
  mp_preference_id text,
  mp_payment_id text,
  mp_preapproval_id text unique,
  payer_email text,
  service_order_id uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  cancelled_at timestamptz,
  next_payment_at timestamptz
);
create index if not exists billing_purchases_restaurant_idx on fooddf_private.billing_purchases (restaurant_id, created_at desc);

create table if not exists fooddf_private.billing_payments (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references fooddf_private.billing_purchases(id) on delete cascade,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  mp_payment_id text not null unique,
  amount integer not null default 0,
  status text not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

alter table fooddf_private.coupons enable row level security;
alter table fooddf_private.billing_purchases enable row level security;
alter table fooddf_private.billing_payments enable row level security;
revoke all on fooddf_private.coupons, fooddf_private.billing_purchases, fooddf_private.billing_payments from public, anon, authenticated;

-- Tabela de preços (fonte da verdade; o navegador nunca define o valor).
create or replace function fooddf_private.billing_offer(p_offer_id text)
returns table (offer_kind text, title text, price integer) language sql immutable set search_path = '' as $$
  select v.kind, v.title, v.price from (values
    ('criacao-imagens', 'service', 'Criação de imagens para restaurante', 7490),
    ('configuracao-restaurante', 'service', 'Configuração do restaurante', 14990),
    ('destaque-restaurante', 'service', 'Destaque do restaurante (30 dias)', 4990),
    ('plano-20-itens', 'plan', 'Plano até 20 itens', 1990),
    ('plano-50-itens', 'plan', 'Plano até 50 itens', 4990),
    ('plano-ilimitado', 'plan', 'Plano cadastro ilimitado', 11990)
  ) as v(id, kind, title, price) where v.id = p_offer_id;
$$;

-- Calcula preço final com cupom. Erros voltam em {error}.
create or replace function public.fooddf_billing_quote(p_restaurant_id text, p_offer_id text, p_coupon_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  o record; c fooddf_private.coupons; v_code text := upper(trim(coalesce(p_coupon_code, '')));
  v_discount integer := 0; v_used integer; v_used_here integer;
begin
  select * into o from fooddf_private.billing_offer(p_offer_id);
  if not found then return jsonb_build_object('error', 'Serviço ou plano inválido.'); end if;
  if v_code <> '' then
    select * into c from fooddf_private.coupons where code = v_code;
    if not found or not c.active then return jsonb_build_object('error', 'Cupom inválido.'); end if;
    if c.valid_from is not null and now() < c.valid_from then return jsonb_build_object('error', 'Este cupom ainda não está valendo.'); end if;
    if c.valid_until is not null and now() > c.valid_until then return jsonb_build_object('error', 'Este cupom expirou.'); end if;
    if c.applies_to = 'services' and o.offer_kind <> 'service' then return jsonb_build_object('error', 'Este cupom vale só para serviços avulsos.'); end if;
    if c.applies_to = 'plans' and o.offer_kind <> 'plan' then return jsonb_build_object('error', 'Este cupom vale só para os planos mensais.'); end if;
    if cardinality(c.offer_ids) > 0 and not (p_offer_id = any(c.offer_ids)) then return jsonb_build_object('error', 'Este cupom não vale para este item.'); end if;
    select count(*) filter (where true), count(*) filter (where restaurant_id = p_restaurant_id) into v_used, v_used_here
      from fooddf_private.billing_purchases where coupon_id = c.id and status in ('approved', 'authorized', 'paused', 'cancelled');
    if c.max_redemptions is not null and v_used >= c.max_redemptions then return jsonb_build_object('error', 'Este cupom esgotou.'); end if;
    if v_used_here >= c.per_restaurant_limit then return jsonb_build_object('error', 'Seu restaurante já usou este cupom.'); end if;
    v_discount := case when c.discount_type = 'percent' then round(o.price * c.discount_value / 100.0)::integer else least(c.discount_value, o.price) end;
    -- Pagamentos têm mínimo de R$ 1,00 (exceto 100% de desconto, que é gratuito).
    if o.price - v_discount between 1 and 99 then v_discount := o.price - 100; end if;
  end if;
  return jsonb_build_object(
    'offer_id', p_offer_id, 'offer_kind', o.offer_kind, 'title', o.title,
    'list_price', o.price, 'discount', v_discount, 'amount', o.price - v_discount,
    'coupon_id', c.id, 'coupon_code', case when c.id is null then null else c.code end,
    'coupon_label', case when c.id is null then null when c.discount_type = 'percent' then c.discount_value || '% de desconto' else 'Desconto fixo' end
  );
end;
$$;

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
  insert into fooddf_private.billing_purchases (restaurant_id, offer_id, offer_kind, title, list_price, discount, amount, coupon_id, coupon_code, payer_email, created_by)
  values (p_restaurant_id, p_offer_id, q->>'offer_kind', q->>'title', (q->>'list_price')::int, (q->>'discount')::int, (q->>'amount')::int,
          nullif(q->>'coupon_id', '')::uuid, q->>'coupon_code', nullif(lower(trim(coalesce(p_payer_email, ''))), ''), p_created_by)
  returning id into v_id;
  return q || jsonb_build_object('purchase_id', v_id);
end;
$$;

create or replace function public.fooddf_billing_set_refs(p_purchase_id uuid, p_preference_id text, p_preapproval_id text)
returns void language sql security definer set search_path = '' as $$
  update fooddf_private.billing_purchases
     set mp_preference_id = coalesce(p_preference_id, mp_preference_id),
         mp_preapproval_id = coalesce(p_preapproval_id, mp_preapproval_id), updated_at = now()
   where id = p_purchase_id;
$$;

-- Ativa o que foi comprado (serviço ou plano) e devolve o id do pedido de serviço/plano.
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
  insert into fooddf_private.service_plan_orders (restaurant_id, offer_id, offer_kind, offer_title, price_label, status, starts_on, expires_on, notes)
  values (p.restaurant_id, p.offer_id, p.offer_kind, p.title, 'R$ ' || replace(to_char(p.amount / 100.0, 'FM9999990.00'), '.', ','), 'active', v_today,
          case when p.offer_id = 'destaque-restaurante' or p_free_plan then v_today + 30 else null end,
          'Pago pelo Mercado Pago' || coalesce(' · cupom ' || p.coupon_code, ''))
  returning id into v_order;
  update fooddf_private.billing_purchases set service_order_id = v_order, updated_at = now() where id = p_purchase_id;
  perform fooddf_private.sync_plan_assignments_from_orders(p.restaurant_id);
end;
$$;

-- Compra gratuita (cupom de 100%): ativa sem passar pelo Mercado Pago. Plano gratuito vale 30 dias.
create or replace function public.fooddf_billing_activate_free(p_purchase_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare p fooddf_private.billing_purchases;
begin
  select * into p from fooddf_private.billing_purchases where id = p_purchase_id;
  if not found or p.amount <> 0 then raise exception 'Compra não é gratuita'; end if;
  update fooddf_private.billing_purchases set status = 'approved', paid_at = now(), updated_at = now() where id = p_purchase_id;
  perform fooddf_private.billing_activate(p_purchase_id, p.offer_kind = 'plan');
end;
$$;

-- Pagamento avulso (Checkout Pro) confirmado pelo webhook, sempre consultado na API do Mercado Pago.
create or replace function public.fooddf_billing_apply_payment(
  p_purchase_id uuid, p_mp_payment_id text, p_mp_status text, p_amount integer, p_paid_at timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p fooddf_private.billing_purchases; v_status text;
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
  update fooddf_private.billing_purchases
     set status = v_status, mp_payment_id = p_mp_payment_id,
         paid_at = case when v_status = 'approved' then coalesce(paid_at, p_paid_at, now()) else paid_at end,
         cancelled_at = case when v_status in ('refunded', 'cancelled') then now() else cancelled_at end, updated_at = now()
   where id = p.id;
  if v_status = 'approved' then
    perform fooddf_private.billing_activate(p.id);
  elsif v_status = 'refunded' and p.service_order_id is not null then
    update fooddf_private.service_plan_orders set status = 'removed', updated_at = now() where id = p.service_order_id;
    perform fooddf_private.sync_plan_assignments_from_orders(p.restaurant_id);
  end if;
  return jsonb_build_object('restaurant_id', p.restaurant_id, 'status', v_status);
end;
$$;

-- Assinatura (preapproval) atualizada. Devolve outras assinaturas do restaurante que precisam ser
-- canceladas no Mercado Pago (troca de plano: fica só a mais recente).
create or replace function public.fooddf_billing_apply_preapproval(
  p_purchase_id uuid, p_preapproval_id text, p_mp_status text, p_next_payment timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p fooddf_private.billing_purchases; v_status text; v_to_cancel jsonb := '[]'::jsonb;
begin
  select * into p from fooddf_private.billing_purchases
   where id = p_purchase_id or (p_preapproval_id is not null and mp_preapproval_id = p_preapproval_id)
   order by (id = p_purchase_id) desc limit 1 for update;
  if not found then return jsonb_build_object('error', 'Assinatura não encontrada'); end if;
  v_status := case p_mp_status when 'authorized' then 'authorized' when 'paused' then 'paused' when 'cancelled' then 'cancelled' else 'pending' end;
  if p.status = 'cancelled' and v_status <> 'cancelled' then
    return jsonb_build_object('restaurant_id', p.restaurant_id, 'status', p.status, 'cancel', v_to_cancel);
  end if;
  update fooddf_private.billing_purchases
     set status = v_status, mp_preapproval_id = coalesce(mp_preapproval_id, p_preapproval_id),
         next_payment_at = coalesce(p_next_payment, next_payment_at),
         paid_at = case when v_status = 'authorized' then coalesce(paid_at, now()) else paid_at end,
         cancelled_at = case when v_status = 'cancelled' then coalesce(cancelled_at, now()) else cancelled_at end,
         updated_at = now()
   where id = p.id;
  if v_status = 'authorized' then
    select coalesce(jsonb_agg(mp_preapproval_id), '[]'::jsonb) into v_to_cancel from fooddf_private.billing_purchases
     where restaurant_id = p.restaurant_id and offer_kind = 'plan' and id <> p.id and status in ('authorized', 'paused') and mp_preapproval_id is not null;
    update fooddf_private.billing_purchases set status = 'cancelled', cancelled_at = now(), updated_at = now()
     where restaurant_id = p.restaurant_id and offer_kind = 'plan' and id <> p.id and status in ('authorized', 'paused', 'pending');
    perform fooddf_private.billing_activate(p.id);
  elsif v_status in ('paused', 'cancelled') and p.service_order_id is not null then
    update fooddf_private.service_plan_orders set status = 'removed', archived_at = now(), updated_at = now() where id = p.service_order_id;
    update fooddf_private.billing_purchases set service_order_id = null where id = p.id;
    perform fooddf_private.sync_plan_assignments_from_orders(p.restaurant_id);
  end if;
  return jsonb_build_object('restaurant_id', p.restaurant_id, 'status', v_status, 'cancel', v_to_cancel);
end;
$$;

-- Cobrança mensal de uma assinatura (para o extrato).
create or replace function public.fooddf_billing_record_subscription_payment(
  p_preapproval_id text, p_mp_payment_id text, p_mp_status text, p_amount integer, p_paid_at timestamptz
) returns void language plpgsql security definer set search_path = '' as $$
declare p fooddf_private.billing_purchases;
begin
  select * into p from fooddf_private.billing_purchases where mp_preapproval_id = p_preapproval_id;
  if not found then return; end if;
  insert into fooddf_private.billing_payments (purchase_id, restaurant_id, mp_payment_id, amount, status, paid_at)
  values (p.id, p.restaurant_id, p_mp_payment_id, coalesce(p_amount, 0), p_mp_status, p_paid_at)
  on conflict (mp_payment_id) do update set status = excluded.status, paid_at = coalesce(excluded.paid_at, fooddf_private.billing_payments.paid_at);
end;
$$;

-- Assinaturas do restaurante que precisam ser canceladas no Mercado Pago antes do cancelamento local.
create or replace function public.fooddf_billing_active_subscriptions(p_restaurant_id text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('purchase_id', id, 'preapproval_id', mp_preapproval_id, 'offer_id', offer_id)), '[]'::jsonb)
    from fooddf_private.billing_purchases
   where restaurant_id = p_restaurant_id and offer_kind = 'plan' and status in ('authorized', 'paused', 'approved');
$$;

-- Cancela o plano do restaurante: volta ao padrão (10 itens) congelando os excedentes, sem excluir nada.
create or replace function public.fooddf_billing_cancel_plan(p_restaurant_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update fooddf_private.billing_purchases set status = 'cancelled', cancelled_at = now(), service_order_id = null, updated_at = now()
   where restaurant_id = p_restaurant_id and offer_kind = 'plan' and status in ('authorized', 'paused', 'approved', 'pending');
  update fooddf_private.service_plan_orders set status = 'removed', archived_at = now(), updated_at = now()
   where restaurant_id = p_restaurant_id and offer_kind = 'plan' and status in ('active', 'requested') and archived_at is null;
  perform fooddf_private.sync_plan_assignments_from_orders(p_restaurant_id);
end;
$$;

-- ===== Extrato (dono do restaurante) =====
create or replace function public.fooddf_billing_statement(rid text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  return jsonb_build_object(
    'purchases', coalesce((select jsonb_agg(jsonb_build_object(
        'id', b.id, 'offer_id', b.offer_id, 'offer_kind', b.offer_kind, 'title', b.title,
        'list_price', b.list_price, 'discount', b.discount, 'amount', b.amount, 'coupon_code', b.coupon_code,
        'status', b.status, 'created_at', b.created_at, 'paid_at', b.paid_at, 'cancelled_at', b.cancelled_at,
        'next_payment_at', b.next_payment_at,
        'payments', coalesce((select jsonb_agg(jsonb_build_object('amount', x.amount, 'status', x.status, 'paid_at', x.paid_at) order by x.created_at desc)
                              from fooddf_private.billing_payments x where x.purchase_id = b.id), '[]'::jsonb)
      ) order by b.created_at desc) from fooddf_private.billing_purchases b where b.restaurant_id = rid), '[]'::jsonb),
    'frozen_items', (select count(*) from public.products where restaurant_id = rid and frozen)
  );
end;
$$;

-- ===== Cupons no painel master =====
create or replace function public.fooddf_master_coupons()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object(
      'redemptions', (select count(*) from fooddf_private.billing_purchases b where b.coupon_id = c.id and b.status in ('approved', 'authorized', 'paused', 'cancelled')),
      'discount_total', (select coalesce(sum(b.discount), 0) from fooddf_private.billing_purchases b where b.coupon_id = c.id and b.status in ('approved', 'authorized', 'paused', 'cancelled'))
    ) order by c.created_at desc) from fooddf_private.coupons c), '[]'::jsonb);
end;
$$;

create or replace function public.fooddf_master_coupon_save(
  p_id uuid, p_code text, p_description text, p_discount_type text, p_discount_value integer, p_applies_to text,
  p_offer_ids text[], p_max_redemptions integer, p_per_restaurant_limit integer, p_valid_from timestamptz, p_valid_until timestamptz, p_active boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_code text := upper(trim(coalesce(p_code, '')));
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  if v_code !~ '^[A-Z0-9_-]{3,30}$' then raise exception 'Código do cupom: use de 3 a 30 letras, números, - ou _.'; end if;
  if exists (select 1 from unnest(coalesce(p_offer_ids, '{}')) x where not exists (select 1 from fooddf_private.billing_offer(x))) then
    raise exception 'Item inválido na lista do cupom.';
  end if;
  if p_id is null then
    insert into fooddf_private.coupons (code, description, discount_type, discount_value, applies_to, offer_ids, max_redemptions, per_restaurant_limit, valid_from, valid_until, active, created_by)
    values (v_code, trim(coalesce(p_description, '')), p_discount_type, p_discount_value, coalesce(p_applies_to, 'all'), coalesce(p_offer_ids, '{}'),
            p_max_redemptions, coalesce(p_per_restaurant_limit, 1), p_valid_from, p_valid_until, coalesce(p_active, true), auth.uid())
    returning id into v_id;
  else
    update fooddf_private.coupons set code = v_code, description = trim(coalesce(p_description, '')), discount_type = p_discount_type,
      discount_value = p_discount_value, applies_to = coalesce(p_applies_to, 'all'), offer_ids = coalesce(p_offer_ids, '{}'),
      max_redemptions = p_max_redemptions, per_restaurant_limit = coalesce(p_per_restaurant_limit, 1),
      valid_from = p_valid_from, valid_until = p_valid_until, active = coalesce(p_active, true), updated_at = now()
     where id = p_id returning id into v_id;
    if v_id is null then raise exception 'Cupom não encontrado.'; end if;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'Já existe um cupom com o código %.', v_code;
end;
$$;

create or replace function public.fooddf_master_coupon_delete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  delete from fooddf_private.coupons where id = p_id;
  if not found then raise exception 'Cupom não encontrado.'; end if;
end;
$$;

-- ===== Permissões =====
revoke execute on function public.fooddf_billing_quote(text, text, text) from public, anon, authenticated;
revoke execute on function public.fooddf_billing_create_purchase(text, text, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.fooddf_billing_set_refs(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.fooddf_billing_activate_free(uuid) from public, anon, authenticated;
revoke execute on function public.fooddf_billing_apply_payment(uuid, text, text, integer, timestamptz) from public, anon, authenticated;
revoke execute on function public.fooddf_billing_apply_preapproval(uuid, text, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.fooddf_billing_record_subscription_payment(text, text, text, integer, timestamptz) from public, anon, authenticated;
revoke execute on function public.fooddf_billing_active_subscriptions(text) from public, anon, authenticated;
revoke execute on function public.fooddf_billing_cancel_plan(text) from public, anon, authenticated;
grant execute on function public.fooddf_billing_quote(text, text, text) to service_role;
grant execute on function public.fooddf_billing_create_purchase(text, text, text, text, uuid) to service_role;
grant execute on function public.fooddf_billing_set_refs(uuid, text, text) to service_role;
grant execute on function public.fooddf_billing_activate_free(uuid) to service_role;
grant execute on function public.fooddf_billing_apply_payment(uuid, text, text, integer, timestamptz) to service_role;
grant execute on function public.fooddf_billing_apply_preapproval(uuid, text, text, timestamptz) to service_role;
grant execute on function public.fooddf_billing_record_subscription_payment(text, text, text, integer, timestamptz) to service_role;
grant execute on function public.fooddf_billing_active_subscriptions(text) to service_role;
grant execute on function public.fooddf_billing_cancel_plan(text) to service_role;

revoke execute on function public.fooddf_billing_statement(text) from public, anon;
revoke execute on function public.fooddf_master_coupons() from public, anon;
revoke execute on function public.fooddf_master_coupon_save(uuid, text, text, text, integer, text, text[], integer, integer, timestamptz, timestamptz, boolean) from public, anon;
revoke execute on function public.fooddf_master_coupon_delete(uuid) from public, anon;
grant execute on function public.fooddf_billing_statement(text) to authenticated, service_role;
grant execute on function public.fooddf_master_coupons() to authenticated, service_role;
grant execute on function public.fooddf_master_coupon_save(uuid, text, text, text, integer, text, text[], integer, integer, timestamptz, timestamptz, boolean) to authenticated, service_role;
grant execute on function public.fooddf_master_coupon_delete(uuid) to authenticated, service_role;

revoke execute on function fooddf_private.apply_item_limit(text) from public, anon, authenticated;
revoke execute on function fooddf_private.billing_activate(uuid, boolean) from public, anon, authenticated;
