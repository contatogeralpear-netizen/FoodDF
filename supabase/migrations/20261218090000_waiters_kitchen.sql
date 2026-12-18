-- Garçons, painel do garçom (/{slug}/garcom), cozinha (KDS) e monitor da cozinha (/{slug}/cozinha).
--
-- Regras:
-- * Garçom e cozinha NÃO são usuários do Supabase Auth. Entram com um código; o servidor Next cria a
--   sessão (cookie httpOnly) e guarda aqui só o hash SHA-256 do token. Todas as RPCs da equipe são
--   liberadas apenas para service_role: o navegador nunca chama o banco com a sessão do garçom.
-- * O dono do restaurante lê tudo do próprio restaurante pelo RLS (can_manage) e altera só por RPC.
-- * Recurso do plano Ilimitado, como Mesas e Reservas.
-- * "Dia de operação" começa às 06:00 de Brasília (um turno que passa da meia-noite conta no mesmo dia).

-- 0. Dia de operação ---------------------------------------------------------------------------
create or replace function fooddf_private.service_day(p_at timestamptz default now())
returns date
language sql
stable
set search_path = ''
as $$
  select ((p_at at time zone 'America/Sao_Paulo') - interval '6 hours')::date;
$$;
revoke all on function fooddf_private.service_day(timestamptz) from public, anon, authenticated;

-- 1. Configurações da equipe -------------------------------------------------------------------
create table if not exists public.staff_settings (
  restaurant_id text primary key references public.restaurants(id) on delete cascade,
  service_fee_percent numeric(4,1) not null default 0 check (service_fee_percent between 0 and 20),
  kitchen_warn_minutes integer not null default 10 check (kitchen_warn_minutes between 1 and 180),
  kitchen_late_minutes integer not null default 20 check (kitchen_late_minutes between 2 and 240),
  updated_at timestamptz not null default now(),
  check (kitchen_late_minutes > kitchen_warn_minutes)
);
alter table public.staff_settings enable row level security;
revoke all on public.staff_settings from anon;
grant select, insert, update on public.staff_settings to authenticated;
drop policy if exists staff_settings_manage on public.staff_settings;
create policy staff_settings_manage on public.staff_settings for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)));

-- 2. Garçons ------------------------------------------------------------------------------------
create table if not exists public.waiters (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 60),
  phone text not null default '' check (char_length(phone) <= 20),
  kind text not null default 'fixed' check (kind in ('fixed', 'temporary')),
  active boolean not null default true,
  on_duty_date date,
  stats_reset_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists waiters_restaurant on public.waiters (restaurant_id, created_at);
alter table public.waiters enable row level security;
revoke all on public.waiters from anon;
grant select on public.waiters to authenticated;
drop policy if exists waiters_read on public.waiters;
create policy waiters_read on public.waiters for select to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));

-- Códigos de acesso (garçom ou cozinha). Fora do alcance da API pública; o dono lê por RPC.
create table if not exists fooddf_private.staff_codes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  role text not null check (role in ('waiter', 'kitchen')),
  waiter_id uuid references public.waiters(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{6,12}$'),
  created_at timestamptz not null default now(),
  check ((role = 'waiter') = (waiter_id is not null))
);
create unique index if not exists staff_codes_code on fooddf_private.staff_codes (restaurant_id, code);
create unique index if not exists staff_codes_waiter on fooddf_private.staff_codes (waiter_id) where waiter_id is not null;
create unique index if not exists staff_codes_kitchen on fooddf_private.staff_codes (restaurant_id) where role = 'kitchen';
revoke all on fooddf_private.staff_codes from public, anon, authenticated;

create table if not exists fooddf_private.staff_sessions (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  role text not null check (role in ('waiter', 'kitchen')),
  waiter_id uuid references public.waiters(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists staff_sessions_restaurant on fooddf_private.staff_sessions (restaurant_id, role);
create index if not exists staff_sessions_waiter on fooddf_private.staff_sessions (waiter_id) where waiter_id is not null;
revoke all on fooddf_private.staff_sessions from public, anon, authenticated;

-- Freio contra tentativa de adivinhar códigos (além do limite por IP feito no servidor).
create table if not exists fooddf_private.staff_login_guard (
  restaurant_id text primary key references public.restaurants(id) on delete cascade,
  window_start timestamptz not null default now(),
  failures integer not null default 0
);
revoke all on fooddf_private.staff_login_guard from public, anon, authenticated;

-- 3. Mesas: estado "Em limpeza" -----------------------------------------------------------------
alter table public.restaurant_tables add column if not exists cleaning_since timestamptz;

-- 4. Conta da mesa (comanda), itens e fila da cozinha ------------------------------------------
create table if not exists public.table_tabs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  table_id uuid references public.restaurant_tables(id) on delete set null,
  table_label text not null default '',
  waiter_id uuid references public.waiters(id) on delete set null,
  waiter_name text not null default '',
  guests integer not null default 1 check (guests between 1 and 99),
  status text not null default 'open' check (status in ('open', 'closed', 'released', 'cancelled')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  released_at timestamptz,
  payment_method text check (payment_method in ('card', 'cash', 'pix')),
  subtotal integer not null default 0 check (subtotal >= 0),
  service_fee integer not null default 0 check (service_fee >= 0),
  total integer not null default 0 check (total >= 0),
  split_count integer check (split_count between 1 and 50)
);
create unique index if not exists table_tabs_open on public.table_tabs (table_id) where status in ('open', 'closed');
create index if not exists table_tabs_restaurant on public.table_tabs (restaurant_id, closed_at desc);
create index if not exists table_tabs_waiter on public.table_tabs (waiter_id, closed_at desc);
alter table public.table_tabs enable row level security;
revoke all on public.table_tabs from anon;
grant select on public.table_tabs to authenticated;
drop policy if exists table_tabs_read on public.table_tabs;
create policy table_tabs_read on public.table_tabs for select to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));

create table if not exists public.kitchen_tickets (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  source text not null check (source in ('table', 'delivery', 'pickup')),
  order_id uuid references public.orders(id) on delete cascade,
  tab_id uuid references public.table_tabs(id) on delete cascade,
  request_id uuid unique,
  reference text not null default '',
  table_label text not null default '',
  waiter_id uuid references public.waiters(id) on delete set null,
  waiter_name text not null default '',
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  notes text not null default '' check (char_length(notes) <= 1000),
  status text not null default 'queued' check (status in ('queued', 'preparing', 'ready', 'done', 'cancelled')),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ready_at timestamptz,
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  waiter_seen_at timestamptz,
  owner_seen_at timestamptz,
  check ((source = 'table') = (tab_id is not null)),
  check ((source <> 'table') = (order_id is not null))
);
create unique index if not exists kitchen_tickets_order on public.kitchen_tickets (order_id) where order_id is not null;
create index if not exists kitchen_tickets_queue on public.kitchen_tickets (restaurant_id, status, created_at);
create index if not exists kitchen_tickets_waiter on public.kitchen_tickets (waiter_id, status);
create index if not exists kitchen_tickets_tab on public.kitchen_tickets (tab_id);
alter table public.kitchen_tickets enable row level security;
revoke all on public.kitchen_tickets from anon;
grant select on public.kitchen_tickets to authenticated;
drop policy if exists kitchen_tickets_read on public.kitchen_tickets;
create policy kitchen_tickets_read on public.kitchen_tickets for select to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));

create table if not exists public.tab_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  tab_id uuid not null references public.table_tabs(id) on delete cascade,
  ticket_id uuid references public.kitchen_tickets(id) on delete set null,
  waiter_id uuid references public.waiters(id) on delete set null,
  product_id text,
  product_name text not null check (char_length(product_name) between 1 and 200),
  quantity integer not null check (quantity between 1 and 50),
  unit_price integer not null check (unit_price between 0 and 1000000),
  total integer not null check (total = unit_price * quantity),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  notes text not null default '' check (char_length(notes) <= 300),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancel_reason text not null default '' check (char_length(cancel_reason) <= 200),
  cancelled_by text not null default ''
);
create index if not exists tab_items_tab on public.tab_items (tab_id);
create index if not exists tab_items_restaurant on public.tab_items (restaurant_id, created_at desc);
alter table public.tab_items enable row level security;
revoke all on public.tab_items from anon;
grant select on public.tab_items to authenticated;
drop policy if exists tab_items_read on public.tab_items;
create policy tab_items_read on public.tab_items for select to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));

-- 5. Funções internas ---------------------------------------------------------------------------
create or replace function fooddf_private.random_staff_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 símbolos, sem 0/O/1/I
  bytes bytea := extensions.gen_random_bytes(6);
  result text := '';
begin
  for i in 0..5 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return result;
end;
$$;
revoke all on function fooddf_private.random_staff_code() from public, anon, authenticated;

-- Valida (ou gera) um código único no restaurante. p_code vazio = gerar.
create or replace function fooddf_private.pick_staff_code(p_restaurant text, p_code text, p_ignore uuid)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  tries integer := 0;
begin
  if v = '' then
    loop
      v := fooddf_private.random_staff_code();
      exit when not exists (select 1 from fooddf_private.staff_codes c where c.restaurant_id = p_restaurant and c.code = v);
      tries := tries + 1;
      if tries > 20 then raise exception 'Não foi possível gerar um código. Tente novamente.'; end if;
    end loop;
    return v;
  end if;
  if v !~ '^[A-Z0-9]{6,12}$' or v !~ '[A-Z]' or v !~ '[0-9]' then
    raise exception 'O código precisa ter de 6 a 12 caracteres, com letras e números.';
  end if;
  if exists (select 1 from fooddf_private.staff_codes c where c.restaurant_id = p_restaurant and c.code = v and c.id is distinct from p_ignore) then
    raise exception 'Este código já está em uso neste restaurante. Escolha outro.';
  end if;
  return v;
end;
$$;
revoke all on function fooddf_private.pick_staff_code(text, text, uuid) from public, anon, authenticated;

create or replace function fooddf_private.restaurant_usable(p_restaurant text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.restaurants r where r.id = p_restaurant and r.active)
     and not exists (
       select 1 from fooddf_private.restaurant_restrictions x
       where x.restaurant_id = p_restaurant and (x.blocked or x.deleted_at is not null)
     )
     and public.fooddf_has_unlimited_plan(p_restaurant);
$$;
revoke all on function fooddf_private.restaurant_usable(text) from public, anon, authenticated;

-- Confere a sessão da equipe. Erro 28000 = sessão inválida (o servidor responde 401).
create or replace function fooddf_private.staff_session(p_token_hash text, p_role text)
returns fooddf_private.staff_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  s fooddf_private.staff_sessions;
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Sessão expirada. Entre novamente.' using errcode = '28000';
  end if;
  select * into s from fooddf_private.staff_sessions where token_hash = p_token_hash;
  if not found or s.revoked_at is not null or s.expires_at <= now() or s.role <> p_role then
    raise exception 'Sessão expirada. Entre novamente.' using errcode = '28000';
  end if;
  if not fooddf_private.restaurant_usable(s.restaurant_id) then
    raise exception 'O acesso da equipe está indisponível. Fale com o gerente.' using errcode = '28000';
  end if;
  if s.role = 'waiter' and not exists (
    select 1 from public.waiters w where w.id = s.waiter_id and w.active and w.deleted_at is null
  ) then
    raise exception 'Seu acesso foi desativado. Fale com o gerente.' using errcode = '28000';
  end if;
  if s.last_seen_at < now() - interval '1 minute' then
    update fooddf_private.staff_sessions set last_seen_at = now() where token_hash = p_token_hash;
  end if;
  return s;
end;
$$;
revoke all on function fooddf_private.staff_session(text, text) from public, anon, authenticated;

-- Itens de um ticket da cozinha a partir dos itens da conta (sem preços).
create or replace function fooddf_private.ticket_items(p_ticket uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', i.id,
      'name', i.product_name,
      'quantity', i.quantity,
      'details', i.details,
      'notes', i.notes,
      'cancelled', i.cancelled_at is not null
    ) order by i.created_at, i.id), '[]'::jsonb)
  from public.tab_items i where i.ticket_id = p_ticket;
$$;
revoke all on function fooddf_private.ticket_items(uuid) from public, anon, authenticated;

-- Libera a mesa: fecha o histórico de ocupação e deixa a mesa livre.
create or replace function fooddf_private.free_table(p_table uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_table is null then return; end if;
  update public.table_sessions set ended_at = now() where table_id = p_table and ended_at is null;
  update public.restaurant_tables
    set occupied_since = null, occupied_guests = null, occupied_name = '', occupied_reservation_id = null,
        cleaning_since = null, updated_at = now()
    where id = p_table;
end;
$$;
revoke all on function fooddf_private.free_table(uuid) from public, anon, authenticated;

create or replace function fooddf_private.tab_subtotal(p_tab uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(total), 0)::integer from public.tab_items where tab_id = p_tab and cancelled_at is null;
$$;
revoke all on function fooddf_private.tab_subtotal(uuid) from public, anon, authenticated;

-- 6. Pedidos delivery/retirada → cozinha --------------------------------------------------------
-- "Confirmar e iniciar preparo" (status preparing) cria o ticket. Avançar o pedido pelo painel
-- fecha o ticket; a cozinha marcar "Pronto" muda o pedido para ready (rastreio do cliente).
create or replace function fooddf_private.sync_kitchen_from_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    update public.kitchen_tickets set status = 'cancelled', done_at = now(), updated_at = now()
      where order_id = new.id and status in ('queued', 'preparing', 'ready');
    return new;
  end if;
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'preparing' then
    if exists (select 1 from public.kitchen_tickets where order_id = new.id) then
      update public.kitchen_tickets
        set status = case when started_at is null then 'queued' else 'preparing' end,
            ready_at = null, done_at = null, owner_seen_at = null, updated_at = now()
        where order_id = new.id and status in ('ready', 'done', 'cancelled');
    elsif public.fooddf_has_unlimited_plan(new.restaurant_id) then
      insert into public.kitchen_tickets (restaurant_id, source, order_id, reference, items, notes)
      values (new.restaurant_id, new.fulfillment, new.id, 'FD' || new.reference, coalesce(new.items, '[]'::jsonb), left(coalesce(new.notes, ''), 1000));
    end if;
  elsif new.status = 'ready' then
    -- Avançado pelo próprio painel do dono: não precisa avisar o dono.
    update public.kitchen_tickets
      set status = 'ready', started_at = coalesce(started_at, now()), ready_at = now(), owner_seen_at = now(), updated_at = now()
      where order_id = new.id and status in ('queued', 'preparing');
  elsif new.status in ('delivering', 'completed') then
    update public.kitchen_tickets
      set status = 'done', ready_at = coalesce(ready_at, now()), done_at = now(), owner_seen_at = coalesce(owner_seen_at, now()), updated_at = now()
      where order_id = new.id and status in ('queued', 'preparing', 'ready');
  else
    update public.kitchen_tickets set status = 'cancelled', done_at = now(), updated_at = now()
      where order_id = new.id and status in ('queued', 'preparing', 'ready');
  end if;
  return new;
end;
$$;
revoke all on function fooddf_private.sync_kitchen_from_order() from public, anon, authenticated;
drop trigger if exists orders_kitchen_sync on public.orders;
create trigger orders_kitchen_sync after update of status, deleted_at on public.orders
  for each row execute function fooddf_private.sync_kitchen_from_order();

-- 7. Mesas do painel do dono: não liberar mesa com conta aberta do garçom ------------------------
create or replace function public.fooddf_table_release(p_table uuid)
returns public.restaurant_tables
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t public.restaurant_tables;
  open_tab public.table_tabs;
begin
  select * into t from public.restaurant_tables where id = p_table for update;
  if not found or not (select fooddf_private.can_manage(t.restaurant_id)) then
    raise exception 'Mesa não encontrada.';
  end if;
  select * into open_tab from public.table_tabs where table_id = t.id and status = 'open' limit 1;
  if found then
    raise exception 'A mesa tem uma conta aberta pelo garçom %. Feche a conta no painel do garçom ou transfira a mesa.', open_tab.waiter_name;
  end if;
  update public.table_tabs set status = 'released', released_at = now() where table_id = t.id and status = 'closed';
  update public.table_sessions set ended_at = now() where table_id = t.id and ended_at is null;
  update public.restaurant_tables
    set occupied_since = null, occupied_guests = null, occupied_name = '', occupied_reservation_id = null,
        cleaning_since = null, updated_at = now()
    where id = t.id
    returning * into t;
  return t;
end;
$$;
revoke all on function public.fooddf_table_release(uuid) from public, anon;
grant execute on function public.fooddf_table_release(uuid) to authenticated;
-- table_tabs só tem SELECT para authenticated: a atualização acima roda como invoker, então
-- precisa de uma política de UPDATE restrita ao dono para fechar a conta "Em limpeza".
grant update (status, released_at) on public.table_tabs to authenticated;
drop policy if exists table_tabs_owner_release on public.table_tabs;
create policy table_tabs_owner_release on public.table_tabs for update to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)) and status = 'closed')
  with check ((select fooddf_private.can_manage(restaurant_id)) and status = 'released');

-- 8. RPCs do dono -------------------------------------------------------------------------------
create or replace function public.fooddf_waiter_save(
  rid text,
  p_id uuid,
  p_name text,
  p_phone text,
  p_kind text,
  p_active boolean,
  p_on_duty boolean,
  p_code text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.waiters;
  c fooddf_private.staff_codes;
  v_code text;
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  if not public.fooddf_has_unlimited_plan(rid) then raise exception 'Recurso do plano Ilimitado.'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 60 then raise exception 'Informe o nome do garçom (2 a 60 letras).'; end if;
  if p_kind not in ('fixed', 'temporary') then raise exception 'Escolha se o garçom é fixo ou temporário.'; end if;

  if p_id is null then
    if (select count(*) from public.waiters where restaurant_id = rid and deleted_at is null) >= 200 then
      raise exception 'Limite de 200 garçons cadastrados.';
    end if;
    insert into public.waiters (restaurant_id, name, phone, kind, active, on_duty_date)
    values (rid, trim(p_name), left(trim(coalesce(p_phone, '')), 20), p_kind, coalesce(p_active, true),
            case when coalesce(p_on_duty, false) then fooddf_private.service_day() end)
    returning * into w;
    v_code := fooddf_private.pick_staff_code(rid, p_code, null);
    insert into fooddf_private.staff_codes (restaurant_id, role, waiter_id, code) values (rid, 'waiter', w.id, v_code);
  else
    select * into w from public.waiters where id = p_id and restaurant_id = rid and deleted_at is null for update;
    if not found then raise exception 'Garçom não encontrado.'; end if;
    update public.waiters
      set name = trim(p_name), phone = left(trim(coalesce(p_phone, '')), 20), kind = p_kind, active = coalesce(p_active, true),
          on_duty_date = case when coalesce(p_on_duty, false) then fooddf_private.service_day()
                              when on_duty_date = fooddf_private.service_day() then null
                              else on_duty_date end,
          updated_at = now()
      where id = w.id
      returning * into w;
    select * into c from fooddf_private.staff_codes where waiter_id = w.id;
    if coalesce(trim(p_code), '') <> '' then
      v_code := fooddf_private.pick_staff_code(rid, p_code, c.id);
      if v_code is distinct from c.code then
        update fooddf_private.staff_codes set code = v_code, created_at = now() where id = c.id;
        update fooddf_private.staff_sessions set revoked_at = now() where waiter_id = w.id and revoked_at is null;
      end if;
    else
      v_code := c.code;
    end if;
    if not w.active then
      update fooddf_private.staff_sessions set revoked_at = now() where waiter_id = w.id and revoked_at is null;
    end if;
  end if;
  return jsonb_build_object('waiter', to_jsonb(w), 'code', v_code);
end;
$$;
revoke all on function public.fooddf_waiter_save(text, uuid, text, text, text, boolean, boolean, text) from public, anon;
grant execute on function public.fooddf_waiter_save(text, uuid, text, text, text, boolean, boolean, text) to authenticated;

-- Escala do dia (liga/desliga "trabalha hoje").
create or replace function public.fooddf_waiter_set_duty(rid text, p_waiter uuid, p_on boolean)
returns public.waiters
language plpgsql
security definer
set search_path = ''
as $$
declare w public.waiters;
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update public.waiters
    set on_duty_date = case when p_on then fooddf_private.service_day() else null end, updated_at = now()
    where id = p_waiter and restaurant_id = rid and deleted_at is null
    returning * into w;
  if not found then raise exception 'Garçom não encontrado.'; end if;
  if not p_on and w.kind = 'temporary' then
    update fooddf_private.staff_sessions set revoked_at = now() where waiter_id = w.id and revoked_at is null;
  end if;
  return w;
end;
$$;
revoke all on function public.fooddf_waiter_set_duty(text, uuid, boolean) from public, anon;
grant execute on function public.fooddf_waiter_set_duty(text, uuid, boolean) to authenticated;

create or replace function public.fooddf_waiter_new_code(rid text, p_waiter uuid, p_code text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare c fooddf_private.staff_codes; v text;
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  select * into c from fooddf_private.staff_codes where waiter_id = p_waiter and restaurant_id = rid;
  if not found then raise exception 'Garçom não encontrado.'; end if;
  v := fooddf_private.pick_staff_code(rid, p_code, c.id);
  update fooddf_private.staff_codes set code = v, created_at = now() where id = c.id;
  update fooddf_private.staff_sessions set revoked_at = now() where waiter_id = p_waiter and revoked_at is null;
  return v;
end;
$$;
revoke all on function public.fooddf_waiter_new_code(text, uuid, text) from public, anon;
grant execute on function public.fooddf_waiter_new_code(text, uuid, text) to authenticated;

create or replace function public.fooddf_waiter_delete(rid text, p_waiter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  if exists (select 1 from public.table_tabs where waiter_id = p_waiter and status = 'open') then
    raise exception 'Este garçom tem mesa aberta. Transfira ou feche a mesa antes de excluir.';
  end if;
  update public.waiters set deleted_at = now(), active = false, on_duty_date = null, updated_at = now()
    where id = p_waiter and restaurant_id = rid and deleted_at is null;
  if not found then raise exception 'Garçom não encontrado.'; end if;
  delete from fooddf_private.staff_codes where waiter_id = p_waiter;
  update fooddf_private.staff_sessions set revoked_at = now() where waiter_id = p_waiter and revoked_at is null;
end;
$$;
revoke all on function public.fooddf_waiter_delete(text, uuid) from public, anon;
grant execute on function public.fooddf_waiter_delete(text, uuid) to authenticated;

-- "Limpar valores": os painéis passam a contar a partir de agora. O histórico fica no banco.
create or replace function public.fooddf_waiter_reset_stats(rid text, p_waiter uuid)
returns public.waiters
language plpgsql
security definer
set search_path = ''
as $$
declare w public.waiters;
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update public.waiters set stats_reset_at = now(), updated_at = now()
    where id = p_waiter and restaurant_id = rid and deleted_at is null
    returning * into w;
  if not found then raise exception 'Garçom não encontrado.'; end if;
  return w;
end;
$$;
revoke all on function public.fooddf_waiter_reset_stats(text, uuid) from public, anon;
grant execute on function public.fooddf_waiter_reset_stats(text, uuid) to authenticated;

create or replace function public.fooddf_waiter_revoke(rid text, p_waiter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update fooddf_private.staff_sessions set revoked_at = now()
    where restaurant_id = rid and waiter_id = p_waiter and revoked_at is null;
end;
$$;
revoke all on function public.fooddf_waiter_revoke(text, uuid) from public, anon;
grant execute on function public.fooddf_waiter_revoke(text, uuid) to authenticated;

-- Códigos e quem está conectado agora (só para o dono).
create or replace function public.fooddf_staff_access(rid text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  return jsonb_build_object(
    'codes', coalesce((select jsonb_object_agg(c.waiter_id::text, c.code) from fooddf_private.staff_codes c where c.restaurant_id = rid and c.role = 'waiter'), '{}'::jsonb),
    'kitchen_code', (select c.code from fooddf_private.staff_codes c where c.restaurant_id = rid and c.role = 'kitchen'),
    'online', coalesce((
      select jsonb_object_agg(x.waiter_id::text, x.seen)
      from (
        select s.waiter_id, max(s.last_seen_at) as seen
        from fooddf_private.staff_sessions s
        where s.restaurant_id = rid and s.role = 'waiter' and s.revoked_at is null and s.expires_at > now()
          and s.last_seen_at > now() - interval '10 minutes'
        group by s.waiter_id
      ) x
    ), '{}'::jsonb),
    'kitchen_online', exists (
      select 1 from fooddf_private.staff_sessions s
      where s.restaurant_id = rid and s.role = 'kitchen' and s.revoked_at is null and s.expires_at > now()
        and s.last_seen_at > now() - interval '10 minutes'
    )
  );
end;
$$;
revoke all on function public.fooddf_staff_access(text) from public, anon;
grant execute on function public.fooddf_staff_access(text) to authenticated;

-- Código do monitor da cozinha: p_enabled=false apaga o código e desconecta o monitor.
create or replace function public.fooddf_kitchen_code(rid text, p_enabled boolean, p_code text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare c fooddf_private.staff_codes; v text;
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  if not public.fooddf_has_unlimited_plan(rid) then raise exception 'Recurso do plano Ilimitado.'; end if;
  update fooddf_private.staff_sessions set revoked_at = now() where restaurant_id = rid and role = 'kitchen' and revoked_at is null;
  if not coalesce(p_enabled, false) then
    delete from fooddf_private.staff_codes where restaurant_id = rid and role = 'kitchen';
    return null;
  end if;
  select * into c from fooddf_private.staff_codes where restaurant_id = rid and role = 'kitchen';
  v := fooddf_private.pick_staff_code(rid, p_code, c.id);
  if c.id is not null then
    update fooddf_private.staff_codes set code = v, created_at = now() where id = c.id;
  else
    insert into fooddf_private.staff_codes (restaurant_id, role, code) values (rid, 'kitchen', v);
  end if;
  return v;
end;
$$;
revoke all on function public.fooddf_kitchen_code(text, boolean, text) from public, anon;
grant execute on function public.fooddf_kitchen_code(text, boolean, text) to authenticated;

-- Transferir a mesa (conta aberta) para outro garçom.
create or replace function public.fooddf_tab_transfer(rid text, p_tab uuid, p_waiter uuid)
returns public.table_tabs
language plpgsql
security definer
set search_path = ''
as $$
declare t public.table_tabs; w public.waiters;
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  select * into w from public.waiters where id = p_waiter and restaurant_id = rid and deleted_at is null and active;
  if not found then raise exception 'Escolha um garçom ativo.'; end if;
  update public.table_tabs set waiter_id = w.id, waiter_name = w.name
    where id = p_tab and restaurant_id = rid and status = 'open'
    returning * into t;
  if not found then raise exception 'Conta não encontrada ou já fechada.'; end if;
  update public.kitchen_tickets set waiter_id = w.id, waiter_name = w.name, updated_at = now()
    where tab_id = t.id and status in ('queued', 'preparing', 'ready');
  return t;
end;
$$;
revoke all on function public.fooddf_tab_transfer(text, uuid, uuid) from public, anon;
grant execute on function public.fooddf_tab_transfer(text, uuid, uuid) to authenticated;

-- 9. Login e sessão da equipe (somente o servidor) ---------------------------------------------
create or replace function public.fooddf_staff_login(p_slug text, p_code text, p_role text, p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rest public.restaurants;
  c fooddf_private.staff_codes;
  w public.waiters;
  g fooddf_private.staff_login_guard;
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_exp timestamptz;
begin
  if p_role not in ('waiter', 'kitchen') or coalesce(p_token_hash, '') !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('error', 'Acesso inválido.');
  end if;
  select * into rest from public.restaurants where slug = lower(trim(coalesce(p_slug, ''))) and active;
  if not found then return jsonb_build_object('error', 'Restaurante não encontrado.'); end if;
  if not fooddf_private.restaurant_usable(rest.id) then
    return jsonb_build_object('error', 'O acesso da equipe não está disponível para este restaurante.');
  end if;

  insert into fooddf_private.staff_login_guard (restaurant_id) values (rest.id) on conflict (restaurant_id) do nothing;
  select * into g from fooddf_private.staff_login_guard where restaurant_id = rest.id for update;
  if g.window_start < now() - interval '10 minutes' then
    update fooddf_private.staff_login_guard set window_start = now(), failures = 0 where restaurant_id = rest.id;
    g.failures := 0;
  end if;
  if g.failures >= 30 then
    return jsonb_build_object('error', 'Muitas tentativas erradas. Aguarde alguns minutos e tente de novo.');
  end if;

  select * into c from fooddf_private.staff_codes where restaurant_id = rest.id and code = v_code and role = p_role;
  if not found then
    update fooddf_private.staff_login_guard set failures = failures + 1 where restaurant_id = rest.id;
    return jsonb_build_object('error', 'Código inválido. Confira com o gerente.');
  end if;

  if p_role = 'waiter' then
    select * into w from public.waiters where id = c.waiter_id and deleted_at is null;
    if not found or not w.active then
      return jsonb_build_object('error', 'Seu acesso está desativado. Fale com o gerente.');
    end if;
    if w.kind = 'temporary' then
      if w.on_duty_date is distinct from fooddf_private.service_day() then
        return jsonb_build_object('error', 'Você não está escalado para hoje. Fale com o gerente.');
      end if;
      v_exp := ((fooddf_private.service_day() + 1)::timestamp + interval '6 hours') at time zone 'America/Sao_Paulo';
    else
      v_exp := now() + interval '16 hours';
    end if;
  else
    v_exp := now() + interval '30 days';
  end if;

  delete from fooddf_private.staff_sessions where expires_at < now() - interval '2 days';
  insert into fooddf_private.staff_sessions (token_hash, restaurant_id, role, waiter_id, expires_at)
  values (p_token_hash, rest.id, p_role, case when p_role = 'waiter' then w.id end, v_exp);
  return jsonb_build_object('ok', true, 'expires_at', v_exp);
end;
$$;
revoke all on function public.fooddf_staff_login(text, text, text, text) from public, anon, authenticated;
grant execute on function public.fooddf_staff_login(text, text, text, text) to service_role;

create or replace function public.fooddf_staff_logout(p_token_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  update fooddf_private.staff_sessions set revoked_at = now() where token_hash = p_token_hash and revoked_at is null;
$$;
revoke all on function public.fooddf_staff_logout(text) from public, anon, authenticated;
grant execute on function public.fooddf_staff_logout(text) to service_role;

create or replace function public.fooddf_staff_me(p_token_hash text, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions; st public.staff_settings;
begin
  s := fooddf_private.staff_session(p_token_hash, p_role);
  select * into st from public.staff_settings where restaurant_id = s.restaurant_id;
  return jsonb_build_object(
    'role', s.role,
    'expires_at', s.expires_at,
    'restaurant', (select jsonb_build_object('id', r.id, 'name', r.name, 'slug', r.slug, 'logo', r.logo_url) from public.restaurants r where r.id = s.restaurant_id),
    'waiter', (select jsonb_build_object('id', w.id, 'name', w.name, 'kind', w.kind) from public.waiters w where w.id = s.waiter_id),
    'settings', jsonb_build_object(
      'service_fee_percent', coalesce(st.service_fee_percent, 0),
      'kitchen_warn_minutes', coalesce(st.kitchen_warn_minutes, 10),
      'kitchen_late_minutes', coalesce(st.kitchen_late_minutes, 20)
    )
  );
end;
$$;
revoke all on function public.fooddf_staff_me(text, text) from public, anon, authenticated;
grant execute on function public.fooddf_staff_me(text, text) to service_role;

-- 10. Painel do garçom (somente o servidor) -----------------------------------------------------
create or replace function public.fooddf_waiter_board(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s fooddf_private.staff_sessions;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_now_time time := (now() at time zone 'America/Sao_Paulo')::time;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  return jsonb_build_object(
    'tables', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', t.id, 'label', t.label, 'seats', t.seats, 'area', t.area, 'shape', t.shape,
          'occupied_since', t.occupied_since, 'guests', t.occupied_guests, 'cleaning_since', t.cleaning_since,
          'tab', (
            select jsonb_build_object(
              'id', x.id, 'status', x.status, 'mine', x.waiter_id = s.waiter_id, 'waiter_name', x.waiter_name,
              'opened_at', x.opened_at, 'guests', x.guests,
              'total', case when x.waiter_id = s.waiter_id then fooddf_private.tab_subtotal(x.id) end,
              'pending', (select count(*) from public.kitchen_tickets k where k.tab_id = x.id and k.status in ('queued', 'preparing')),
              'ready', (select count(*) from public.kitchen_tickets k where k.tab_id = x.id and k.status = 'ready')
            )
            from public.table_tabs x where x.table_id = t.id and x.status in ('open', 'closed')
            order by x.opened_at desc limit 1
          ),
          'next_reservation', (
            select to_char(min(r.reserved_time), 'HH24:MI') from public.reservations r
            where r.table_id = t.id and r.reserved_date = v_today and r.status in ('pending', 'confirmed')
              and r.reserved_time >= v_now_time - interval '30 minutes'
          )
        ) order by t.sort, t.label)
      from public.restaurant_tables t
      where t.restaurant_id = s.restaurant_id and t.active
    ), '[]'::jsonb),
    'tickets', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', k.id, 'tab_id', k.tab_id, 'table_label', k.table_label, 'status', k.status, 'items', k.items,
          'notes', k.notes, 'created_at', k.created_at, 'started_at', k.started_at, 'ready_at', k.ready_at,
          'seen', k.waiter_seen_at is not null
        ) order by k.created_at)
      from public.kitchen_tickets k
      where k.restaurant_id = s.restaurant_id and k.waiter_id = s.waiter_id and k.source = 'table'
        and (k.status in ('queued', 'preparing', 'ready') or (k.status = 'done' and k.done_at > now() - interval '20 minutes'))
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.fooddf_waiter_board(text) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_board(text) to service_role;

-- Cardápio para o garçom lançar (produtos ativos do restaurante da sessão).
create or replace function public.fooddf_waiter_menu(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  return jsonb_build_object(
    'categories', coalesce((select jsonb_agg(c.name order by c.sort_order, c.name) from public.categories c where c.restaurant_id = s.restaurant_id), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', p.id, 'name', p.name, 'description', p.description, 'price', p.price, 'promo_price', p.promo_price,
          'category', p.category, 'image', p.image, 'image_url', p.image_url, 'extras', p.extras,
          'ingredients', p.ingredients, 'pizza', p.pizza
        ) order by p.sort_order, p.name)
      from public.products p where p.restaurant_id = s.restaurant_id and p.active
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.fooddf_waiter_menu(text) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_menu(text) to service_role;

-- Abrir a mesa (ou assumir uma mesa que o restaurante sentou sem garçom).
create or replace function public.fooddf_waiter_open_tab(p_token_hash text, p_table uuid, p_guests integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s fooddf_private.staff_sessions;
  w public.waiters;
  t public.restaurant_tables;
  x public.table_tabs;
  v_session uuid;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  select * into w from public.waiters where id = s.waiter_id;
  select * into t from public.restaurant_tables where id = p_table and restaurant_id = s.restaurant_id for update;
  if not found or not t.active then raise exception 'Mesa não encontrada.'; end if;
  if t.cleaning_since is not null then raise exception 'Esta mesa está em limpeza. Libere a mesa antes de abrir.'; end if;
  select * into x from public.table_tabs where table_id = t.id and status in ('open', 'closed') limit 1;
  if found then
    if x.waiter_id = w.id and x.status = 'open' then return to_jsonb(x); end if;
    raise exception 'Esta mesa já está aberta com o garçom %.', x.waiter_name;
  end if;
  if p_guests is null or p_guests not between 1 and 99 then raise exception 'Informe quantas pessoas estão na mesa.'; end if;
  if t.occupied_since is null then
    insert into public.table_sessions (restaurant_id, table_id, table_label, area, guests)
    values (t.restaurant_id, t.id, t.label, t.area, p_guests)
    returning id into v_session;
    update public.restaurant_tables
      set occupied_since = now(), occupied_guests = p_guests, occupied_name = '', updated_at = now()
      where id = t.id;
  end if;
  insert into public.table_tabs (restaurant_id, table_id, table_label, waiter_id, waiter_name, guests)
  values (t.restaurant_id, t.id, t.label, w.id, w.name, coalesce(t.occupied_guests, p_guests))
  returning * into x;
  return to_jsonb(x);
end;
$$;
revoke all on function public.fooddf_waiter_open_tab(text, uuid, integer) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_open_tab(text, uuid, integer) to service_role;

create or replace function public.fooddf_waiter_tab(p_token_hash text, p_tab uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions; x public.table_tabs;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  select * into x from public.table_tabs where id = p_tab and restaurant_id = s.restaurant_id and waiter_id = s.waiter_id;
  if not found then raise exception 'Conta não encontrada.'; end if;
  return to_jsonb(x) || jsonb_build_object(
    'subtotal_now', fooddf_private.tab_subtotal(x.id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', i.id, 'ticket_id', i.ticket_id, 'name', i.product_name, 'quantity', i.quantity, 'unit_price', i.unit_price,
          'total', i.total, 'details', i.details, 'notes', i.notes, 'created_at', i.created_at,
          'cancelled', i.cancelled_at is not null, 'cancel_reason', i.cancel_reason,
          'ticket_status', (select k.status from public.kitchen_tickets k where k.id = i.ticket_id)
        ) order by i.created_at, i.id)
      from public.tab_items i where i.tab_id = x.id
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.fooddf_waiter_tab(text, uuid) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_tab(text, uuid) to service_role;

-- Enviar para a cozinha. Os itens chegam com preço já calculado pelo servidor a partir do cardápio.
create or replace function public.fooddf_waiter_send(p_token_hash text, p_tab uuid, p_request uuid, p_items jsonb, p_notes text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s fooddf_private.staff_sessions;
  x public.table_tabs;
  k public.kitchen_tickets;
  it jsonb;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  if p_request is null then raise exception 'Envio inválido.'; end if;
  select * into k from public.kitchen_tickets where request_id = p_request;
  if found then
    if k.tab_id is distinct from p_tab or k.restaurant_id <> s.restaurant_id then raise exception 'Envio inválido.'; end if;
    return to_jsonb(k);
  end if;
  select * into x from public.table_tabs where id = p_tab and restaurant_id = s.restaurant_id and waiter_id = s.waiter_id for update;
  if not found then raise exception 'Conta não encontrada.'; end if;
  if x.status <> 'open' then raise exception 'Esta mesa já foi fechada.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 40 then
    raise exception 'Adicione de 1 a 40 itens.';
  end if;

  insert into public.kitchen_tickets (restaurant_id, source, tab_id, request_id, reference, table_label, waiter_id, waiter_name, notes)
  values (s.restaurant_id, 'table', x.id, p_request, x.table_label, x.table_label, x.waiter_id, x.waiter_name, left(trim(coalesce(p_notes, '')), 1000))
  returning * into k;

  for it in select * from jsonb_array_elements(p_items) loop
    if not exists (select 1 from public.products p where p.id = it->>'product_id' and p.restaurant_id = s.restaurant_id and p.active) then
      raise exception 'Um item não está mais disponível no cardápio. Atualize a tela.';
    end if;
    insert into public.tab_items (restaurant_id, tab_id, ticket_id, waiter_id, product_id, product_name, quantity, unit_price, total, details, notes)
    values (
      s.restaurant_id, x.id, k.id, x.waiter_id, it->>'product_id', left(it->>'name', 200),
      (it->>'quantity')::integer, (it->>'unit_price')::integer, (it->>'quantity')::integer * (it->>'unit_price')::integer,
      coalesce(it->'details', '{}'::jsonb), left(trim(coalesce(it->>'notes', '')), 300)
    );
  end loop;

  update public.kitchen_tickets set items = fooddf_private.ticket_items(k.id) where id = k.id returning * into k;
  return to_jsonb(k);
end;
$$;
revoke all on function public.fooddf_waiter_send(text, uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_send(text, uuid, uuid, jsonb, text) to service_role;

-- Cancelar um item já enviado (com motivo). Pedido pronto ou servido não é cancelado pelo garçom.
create or replace function public.fooddf_waiter_cancel_item(p_token_hash text, p_item uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions; i public.tab_items; x public.table_tabs; k public.kitchen_tickets;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Informe o motivo do cancelamento.'; end if;
  select * into i from public.tab_items where id = p_item and restaurant_id = s.restaurant_id for update;
  if not found then raise exception 'Item não encontrado.'; end if;
  select * into x from public.table_tabs where id = i.tab_id;
  if x.waiter_id is distinct from s.waiter_id or x.status <> 'open' then raise exception 'Item não encontrado.'; end if;
  if i.cancelled_at is not null then return to_jsonb(i); end if;
  select * into k from public.kitchen_tickets where id = i.ticket_id for update;
  if found and k.status in ('ready', 'done') then
    raise exception 'O pedido já ficou pronto. Peça ao gerente para cancelar.';
  end if;
  update public.tab_items set cancelled_at = now(), cancel_reason = left(trim(p_reason), 200), cancelled_by = x.waiter_name
    where id = i.id returning * into i;
  if k.id is not null then
    update public.kitchen_tickets
      set items = fooddf_private.ticket_items(k.id),
          status = case when not exists (select 1 from public.tab_items t where t.ticket_id = k.id and t.cancelled_at is null) then 'cancelled' else status end,
          done_at = case when not exists (select 1 from public.tab_items t where t.ticket_id = k.id and t.cancelled_at is null) then now() else done_at end,
          updated_at = now()
      where id = k.id;
  end if;
  return to_jsonb(i);
end;
$$;
revoke all on function public.fooddf_waiter_cancel_item(text, uuid, text) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_cancel_item(text, uuid, text) to service_role;

-- Garçom confirma que levou o pedido pronto à mesa / viu o alerta.
create or replace function public.fooddf_waiter_ticket(p_token_hash text, p_ticket uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  if p_action = 'served' then
    update public.kitchen_tickets set status = 'done', done_at = now(), waiter_seen_at = coalesce(waiter_seen_at, now()),
        owner_seen_at = coalesce(owner_seen_at, now()), updated_at = now()
      where id = p_ticket and waiter_id = s.waiter_id and status = 'ready';
  elsif p_action = 'seen' then
    update public.kitchen_tickets set waiter_seen_at = now()
      where id = p_ticket and waiter_id = s.waiter_id and waiter_seen_at is null;
  else
    raise exception 'Ação inválida.';
  end if;
end;
$$;
revoke all on function public.fooddf_waiter_ticket(text, uuid, text) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_ticket(text, uuid, text) to service_role;

-- FECHAR MESA: registra a forma de pagamento e deixa a mesa "Em limpeza".
-- Mesa sem consumo é liberada direto.
create or replace function public.fooddf_waiter_close_tab(p_token_hash text, p_tab uuid, p_payment text, p_service_fee boolean, p_split integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s fooddf_private.staff_sessions;
  x public.table_tabs;
  v_sub integer;
  v_fee integer := 0;
  v_pct numeric;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  select * into x from public.table_tabs where id = p_tab and restaurant_id = s.restaurant_id and waiter_id = s.waiter_id for update;
  if not found then raise exception 'Conta não encontrada.'; end if;
  if x.status <> 'open' then return to_jsonb(x); end if;
  v_sub := fooddf_private.tab_subtotal(x.id);
  if v_sub = 0 then
    update public.table_tabs set status = 'cancelled', closed_at = now(), released_at = now() where id = x.id returning * into x;
    update public.kitchen_tickets set status = 'cancelled', done_at = now(), updated_at = now()
      where tab_id = x.id and status in ('queued', 'preparing', 'ready');
    perform fooddf_private.free_table(x.table_id);
    return to_jsonb(x);
  end if;
  if p_payment not in ('card', 'cash', 'pix') then raise exception 'Escolha como o cliente vai pagar.'; end if;
  if coalesce(p_service_fee, false) then
    select service_fee_percent into v_pct from public.staff_settings where restaurant_id = s.restaurant_id;
    v_fee := round(v_sub * coalesce(v_pct, 0) / 100.0)::integer;
  end if;
  update public.table_tabs
    set status = 'closed', closed_at = now(), payment_method = p_payment, subtotal = v_sub, service_fee = v_fee,
        total = v_sub + v_fee, split_count = case when p_split between 2 and 50 then p_split end
    where id = x.id
    returning * into x;
  update public.restaurant_tables set cleaning_since = now(), updated_at = now() where id = x.table_id;
  return to_jsonb(x);
end;
$$;
revoke all on function public.fooddf_waiter_close_tab(text, uuid, text, boolean, integer) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_close_tab(text, uuid, text, boolean, integer) to service_role;

-- LIBERAR MESA: mesa limpa, volta a ficar Livre em todos os painéis.
create or replace function public.fooddf_waiter_release_tab(p_token_hash text, p_tab uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions; x public.table_tabs;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  select * into x from public.table_tabs where id = p_tab and restaurant_id = s.restaurant_id and waiter_id = s.waiter_id for update;
  if not found then raise exception 'Conta não encontrada.'; end if;
  if x.status = 'open' then raise exception 'Feche a mesa antes de liberar.'; end if;
  if x.status = 'closed' then
    update public.table_tabs set status = 'released', released_at = now() where id = x.id returning * into x;
    update public.kitchen_tickets set status = 'done', done_at = now(), updated_at = now()
      where tab_id = x.id and status in ('queued', 'preparing', 'ready');
    perform fooddf_private.free_table(x.table_id);
  end if;
  return to_jsonb(x);
end;
$$;
revoke all on function public.fooddf_waiter_release_tab(text, uuid) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_release_tab(text, uuid) to service_role;

-- Atendimentos do próprio garçom no período (respeita "Limpar valores").
create or replace function public.fooddf_waiter_stats(p_token_hash text, p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions; w public.waiters; v_from timestamptz;
begin
  s := fooddf_private.staff_session(p_token_hash, 'waiter');
  select * into w from public.waiters where id = s.waiter_id;
  v_from := greatest(p_from, coalesce(w.stats_reset_at, '-infinity'::timestamptz));
  return jsonb_build_object(
    'from', v_from,
    'count', (select count(*) from public.table_tabs x where x.waiter_id = w.id and x.status in ('closed', 'released') and x.closed_at >= v_from and x.closed_at < p_to),
    'total', (select coalesce(sum(x.total), 0) from public.table_tabs x where x.waiter_id = w.id and x.status in ('closed', 'released') and x.closed_at >= v_from and x.closed_at < p_to),
    'tabs', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', x.id, 'table_label', x.table_label, 'guests', x.guests, 'opened_at', x.opened_at, 'closed_at', x.closed_at,
          'payment_method', x.payment_method, 'total', x.total
        ) order by x.closed_at desc)
      from (select * from public.table_tabs x where x.waiter_id = w.id and x.status in ('closed', 'released')
              and x.closed_at >= v_from and x.closed_at < p_to order by x.closed_at desc limit 300) x
    ), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.product_name, 'quantity', p.qty, 'total', p.amount) order by p.amount desc)
      from (
        select i.product_name, sum(i.quantity)::integer as qty, sum(i.total)::integer as amount
        from public.tab_items i join public.table_tabs x on x.id = i.tab_id
        where x.waiter_id = w.id and x.status in ('closed', 'released') and x.closed_at >= v_from and x.closed_at < p_to
          and i.cancelled_at is null
        group by i.product_name
        order by amount desc
        limit 50
      ) p
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.fooddf_waiter_stats(text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.fooddf_waiter_stats(text, timestamptz, timestamptz) to service_role;

-- 11. Cozinha: dono (authenticated) ou monitor da cozinha (token, via servidor) ------------------
create or replace function fooddf_private.kitchen_auth(rid text, p_token_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions;
begin
  if p_token_hash is not null then
    s := fooddf_private.staff_session(p_token_hash, 'kitchen');
    if s.restaurant_id <> rid then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  elsif not fooddf_private.can_manage(rid) then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;
end;
$$;
revoke all on function fooddf_private.kitchen_auth(text, text) from public, anon, authenticated;

-- Fila: sem valores, telefones ou endereços.
create or replace function public.fooddf_kitchen_queue(rid text, p_token_hash text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform fooddf_private.kitchen_auth(rid, p_token_hash);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', k.id, 'source', k.source, 'reference', k.reference, 'table_label', k.table_label,
        'waiter_name', k.waiter_name, 'items', k.items, 'notes', k.notes, 'status', k.status,
        'created_at', k.created_at, 'started_at', k.started_at, 'ready_at', k.ready_at, 'done_at', k.done_at,
        'updated_at', k.updated_at
      ) order by k.created_at)
    from public.kitchen_tickets k
    where k.restaurant_id = rid
      and (k.status in ('queued', 'preparing', 'ready')
           or (k.status in ('done', 'cancelled') and k.updated_at > now() - interval '30 minutes'))
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.fooddf_kitchen_queue(text, text) from public, anon;
grant execute on function public.fooddf_kitchen_queue(text, text) to authenticated, service_role;

create or replace function public.fooddf_kitchen_set_status(rid text, p_ticket uuid, p_status text, p_token_hash text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare k public.kitchen_tickets; ok boolean;
begin
  perform fooddf_private.kitchen_auth(rid, p_token_hash);
  select * into k from public.kitchen_tickets where id = p_ticket and restaurant_id = rid for update;
  if not found then raise exception 'Pedido não encontrado na cozinha.'; end if;
  ok := (k.status = 'queued' and p_status in ('preparing', 'ready'))
     or (k.status = 'preparing' and p_status in ('ready', 'queued'))
     or (k.status = 'ready' and p_status in ('preparing', 'done'));
  if not ok then raise exception 'O pedido foi atualizado. A tela será recarregada.'; end if;

  update public.kitchen_tickets
    set status = p_status,
        started_at = case when p_status = 'queued' then null when p_status in ('preparing', 'ready') then coalesce(started_at, now()) else started_at end,
        ready_at = case when p_status = 'ready' then now() when p_status in ('preparing', 'queued') then null else ready_at end,
        done_at = case when p_status = 'done' then now() else null end,
        waiter_seen_at = case when p_status = 'ready' then null else waiter_seen_at end,
        owner_seen_at = case when p_status = 'ready' then null else owner_seen_at end,
        updated_at = now()
    where id = k.id
    returning * into k;

  if k.order_id is not null then
    if p_status = 'ready' then
      update public.orders set status = 'ready' where id = k.order_id and status = 'preparing';
    elsif p_status = 'preparing' then
      update public.orders set status = 'preparing' where id = k.order_id and status = 'ready';
    end if;
  end if;
  return to_jsonb(k);
end;
$$;
revoke all on function public.fooddf_kitchen_set_status(text, uuid, text, text) from public, anon;
grant execute on function public.fooddf_kitchen_set_status(text, uuid, text, text) to authenticated, service_role;

-- Avisos de "pronto" para o painel do dono: delivery/retirada na hora; mesa só se o garçom não
-- retirar em 5 minutos.
create or replace function public.fooddf_kitchen_alerts(rid text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', k.id, 'source', k.source, 'reference', k.reference, 'table_label', k.table_label,
        'waiter_name', k.waiter_name, 'ready_at', k.ready_at
      ) order by k.ready_at)
    from public.kitchen_tickets k
    where k.restaurant_id = rid and k.status = 'ready' and k.owner_seen_at is null
      and (k.source <> 'table' or k.ready_at < now() - interval '5 minutes')
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.fooddf_kitchen_alerts(text) from public, anon;
grant execute on function public.fooddf_kitchen_alerts(text) to authenticated;

create or replace function public.fooddf_kitchen_ack(rid text, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update public.kitchen_tickets set owner_seen_at = now()
    where restaurant_id = rid and id = any(p_ids) and owner_seen_at is null;
end;
$$;
revoke all on function public.fooddf_kitchen_ack(text, uuid[]) from public, anon;
grant execute on function public.fooddf_kitchen_ack(text, uuid[]) to authenticated;

-- Monitor da cozinha: dados do restaurante e prazos.
create or replace function public.fooddf_kitchen_me(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s fooddf_private.staff_sessions;
begin
  s := fooddf_private.staff_session(p_token_hash, 'kitchen');
  return public.fooddf_staff_me(p_token_hash, 'kitchen');
end;
$$;
revoke all on function public.fooddf_kitchen_me(text) from public, anon, authenticated;
grant execute on function public.fooddf_kitchen_me(text) to service_role;
