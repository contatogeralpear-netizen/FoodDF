-- Redes sociais e Reservas: recursos do plano "Cadastro ilimitado".
-- O plano ilimitado é o restaurante sem limite de itens (restaurant_item_limit = null),
-- o que inclui o cardápio fictício (Brasa Burger).

alter table public.restaurants
  add column if not exists social_instagram text not null default '',
  add column if not exists social_facebook text not null default '',
  add column if not exists social_tiktok text not null default '',
  add column if not exists reservations_enabled boolean not null default true,
  add column if not exists reservation_info text not null default '',
  add column if not exists reservation_contact text not null default '',
  add column if not exists reservation_message text not null default '';

alter table public.restaurants drop constraint if exists restaurants_social_reservation_size;
alter table public.restaurants add constraint restaurants_social_reservation_size check (
  char_length(social_instagram) <= 200 and char_length(social_facebook) <= 200 and char_length(social_tiktok) <= 200
  and char_length(reservation_info) <= 1000 and char_length(reservation_contact) <= 120 and char_length(reservation_message) <= 1000
);

-- A tabela libera colunas uma a uma. O modelo da mensagem só é lido pelo painel (usuário logado).
grant select (social_instagram, social_facebook, social_tiktok, reservations_enabled, reservation_info, reservation_contact)
  on public.restaurants to anon, authenticated;
grant select (reservation_message) on public.restaurants to authenticated;
grant insert, update (social_instagram, social_facebook, social_tiktok, reservations_enabled, reservation_info, reservation_contact, reservation_message)
  on public.restaurants to authenticated;

-- Plano ilimitado: usado pelo cardápio público e pelo painel.
create or replace function public.fooddf_has_unlimited_plan(rid text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.restaurants r where r.id = rid and r.active)
     and fooddf_private.restaurant_item_limit(rid) is null;
$$;
revoke all on function public.fooddf_has_unlimited_plan(text) from public;
grant execute on function public.fooddf_has_unlimited_plan(text) to anon, authenticated, service_role;

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  customer_phone text not null check (customer_phone ~ '^(55)?[1-9]{2}[0-9]{8,9}$'),
  customer_email text not null default '' check (char_length(customer_email) <= 200),
  party_size integer not null check (party_size between 1 and 50),
  reserved_date date not null,
  reserved_time time not null,
  occasion text not null default '' check (char_length(occasion) <= 60),
  notes text not null default '' check (char_length(notes) <= 500),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  request_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reservations_restaurant_date on public.reservations (restaurant_id, reserved_date, reserved_time);

alter table public.reservations enable row level security;
revoke all on public.reservations from anon;
grant select, update, delete on public.reservations to authenticated;

drop policy if exists reservations_manage_select on public.reservations;
create policy reservations_manage_select on public.reservations for select to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));
drop policy if exists reservations_manage_update on public.reservations;
create policy reservations_manage_update on public.reservations for update to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)));
drop policy if exists reservations_manage_delete on public.reservations;
create policy reservations_manage_delete on public.reservations for delete to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));

-- Nova reserva: só o servidor (service role) chama, com limite de tentativas por IP.
create or replace function public.fooddf_create_reservation(
  p_bucket_key text,
  p_request_id uuid,
  p_restaurant_id text,
  p_name text,
  p_phone text,
  p_email text,
  p_party_size integer,
  p_date date,
  p_time time,
  p_occasion text,
  p_notes text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rest public.restaurants;
  v_id uuid;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_now time := (now() at time zone 'America/Sao_Paulo')::time;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  select id into v_id from public.reservations where request_id = p_request_id;
  if found then
    return jsonb_build_object('id', v_id);
  end if;

  if not public.fooddf_allow_request(p_bucket_key, 10) then
    return jsonb_build_object('error', 'Muitas tentativas. Aguarde um minuto e tente novamente.', 'status_code', 429);
  end if;

  select * into rest from public.restaurants where id = p_restaurant_id and active and status = 'published';
  if not found or not rest.reservations_enabled or not public.fooddf_has_unlimited_plan(rest.id) then
    return jsonb_build_object('error', 'Este restaurante não está recebendo reservas pelo FOODDF.', 'status_code', 409);
  end if;

  if char_length(trim(coalesce(p_name, ''))) not between 2 and 100 then
    return jsonb_build_object('error', 'Informe seu nome.', 'status_code', 400);
  end if;
  if v_phone !~ '^(55)?[1-9]{2}[0-9]{8,9}$' then
    return jsonb_build_object('error', 'Informe um WhatsApp válido com DDD.', 'status_code', 400);
  end if;
  if p_party_size is null or p_party_size not between 1 and 50 then
    return jsonb_build_object('error', 'Informe a quantidade de pessoas.', 'status_code', 400);
  end if;
  if p_date is null or p_time is null or p_date < v_today or p_date > v_today + 90
     or (p_date = v_today and p_time <= v_now) then
    return jsonb_build_object('error', 'Escolha uma data e um horário futuros.', 'status_code', 400);
  end if;

  insert into public.reservations (restaurant_id, customer_name, customer_phone, customer_email, party_size,
    reserved_date, reserved_time, occasion, notes, request_id)
  values (rest.id, trim(p_name), v_phone, left(trim(coalesce(p_email, '')), 200), p_party_size,
    p_date, p_time, left(trim(coalesce(p_occasion, '')), 60), left(trim(coalesce(p_notes, '')), 500), p_request_id)
  returning id into v_id;

  return jsonb_build_object('id', v_id);
exception
  when unique_violation then
    return jsonb_build_object('error', 'Reserva em processamento. Tente novamente.', 'status_code', 409);
end;
$$;
revoke all on function public.fooddf_create_reservation(text, uuid, text, text, text, text, integer, date, time, text, text) from public, anon, authenticated;
grant execute on function public.fooddf_create_reservation(text, uuid, text, text, text, text, integer, date, time, text, text) to service_role;

-- Cardápio fictício: registrado como plano ilimitado (já não tinha limite de itens).
update fooddf_private.plan_assignments set plan_tier = 'plano-ilimitado' where restaurant_id = 'brasa-burger';
insert into fooddf_private.plan_assignments (restaurant_id, plan, plan_tier)
select 'brasa-burger', 'none', 'plano-ilimitado'
where exists (select 1 from public.restaurants where id = 'brasa-burger')
  and not exists (select 1 from fooddf_private.plan_assignments where restaurant_id = 'brasa-burger');
