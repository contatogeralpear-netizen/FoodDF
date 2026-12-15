-- Controle de Mesas (menu Reservas): cadastro de mesas, planta do salão,
-- mesa ligada à reserva, novos status da reserva e histórico de ocupação.

-- 1. Mesas do restaurante
create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  label text not null check (char_length(trim(label)) between 1 and 30),
  seats integer not null check (seats between 1 and 50),
  area text not null default 'Salão' check (char_length(trim(area)) between 1 and 40),
  shape text not null default 'square' check (shape in ('square', 'round', 'rect')),
  active boolean not null default true,
  sort integer not null default 0,
  -- Posição na planta do salão, em % da largura e da altura (null = ainda não posicionada).
  pos_x real check (pos_x between 0 and 100),
  pos_y real check (pos_y between 0 and 100),
  -- Ocupação atual
  occupied_since timestamptz,
  occupied_guests integer check (occupied_guests between 1 and 99),
  occupied_name text not null default '' check (char_length(occupied_name) <= 100),
  occupied_reservation_id uuid references public.reservations(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists restaurant_tables_label on public.restaurant_tables (restaurant_id, lower(trim(label)));
create index if not exists restaurant_tables_restaurant on public.restaurant_tables (restaurant_id, sort);

alter table public.restaurant_tables enable row level security;
revoke all on public.restaurant_tables from anon;
grant select, insert, update, delete on public.restaurant_tables to authenticated;

drop policy if exists restaurant_tables_manage on public.restaurant_tables;
create policy restaurant_tables_manage on public.restaurant_tables for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)));

-- 2. Histórico de ocupação: uma linha cada vez que uma mesa é ocupada.
create table if not exists public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  table_id uuid references public.restaurant_tables(id) on delete set null,
  table_label text not null default '',
  area text not null default '',
  guests integer not null default 1 check (guests between 1 and 99),
  reservation_id uuid references public.reservations(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  check (ended_at is null or ended_at >= started_at)
);
create index if not exists table_sessions_restaurant on public.table_sessions (restaurant_id, started_at desc);
create unique index if not exists table_sessions_open on public.table_sessions (table_id) where ended_at is null;

alter table public.table_sessions enable row level security;
revoke all on public.table_sessions from anon;
grant select, insert, update, delete on public.table_sessions to authenticated;

drop policy if exists table_sessions_manage on public.table_sessions;
create policy table_sessions_manage on public.table_sessions for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)));

-- 3. Reserva ligada à mesa e novos status: "Chegou" (seated) e "Não compareceu" (no_show).
alter table public.reservations add column if not exists table_id uuid references public.restaurant_tables(id) on delete set null;
create index if not exists reservations_table on public.reservations (table_id, reserved_date) where table_id is not null;

alter table public.reservations drop constraint if exists reservations_status_check;
alter table public.reservations add constraint reservations_status_check
  check (status in ('pending', 'confirmed', 'seated', 'no_show', 'cancelled'));

-- 4. Sentar cliente: ocupa a mesa, abre o histórico e marca a reserva como "Chegou", tudo junto.
create or replace function public.fooddf_table_seat(
  p_table uuid,
  p_guests integer,
  p_name text default '',
  p_reservation uuid default null
) returns public.restaurant_tables
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t public.restaurant_tables;
begin
  select * into t from public.restaurant_tables where id = p_table for update;
  if not found or not (select fooddf_private.can_manage(t.restaurant_id)) then
    raise exception 'Mesa não encontrada.';
  end if;
  if not t.active then
    raise exception 'Esta mesa está desativada.';
  end if;
  if t.occupied_since is not null then
    raise exception 'Esta mesa já está ocupada.';
  end if;
  if p_guests is null or p_guests not between 1 and 99 then
    raise exception 'Informe quantas pessoas vão sentar.';
  end if;
  if p_reservation is not null then
    update public.reservations
      set status = 'seated', table_id = t.id, updated_at = now()
      where id = p_reservation and restaurant_id = t.restaurant_id;
  end if;

  insert into public.table_sessions (restaurant_id, table_id, table_label, area, guests, reservation_id)
  values (t.restaurant_id, t.id, t.label, t.area, p_guests, p_reservation);

  update public.restaurant_tables
    set occupied_since = now(), occupied_guests = p_guests, occupied_name = left(trim(coalesce(p_name, '')), 100),
        occupied_reservation_id = p_reservation, updated_at = now()
    where id = t.id
    returning * into t;
  return t;
end;
$$;
revoke all on function public.fooddf_table_seat(uuid, integer, text, uuid) from public, anon;
grant execute on function public.fooddf_table_seat(uuid, integer, text, uuid) to authenticated;

-- 5. Liberar mesa: fecha o histórico e deixa a mesa livre.
create or replace function public.fooddf_table_release(p_table uuid)
returns public.restaurant_tables
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t public.restaurant_tables;
begin
  select * into t from public.restaurant_tables where id = p_table for update;
  if not found or not (select fooddf_private.can_manage(t.restaurant_id)) then
    raise exception 'Mesa não encontrada.';
  end if;
  update public.table_sessions set ended_at = now() where table_id = t.id and ended_at is null;
  update public.restaurant_tables
    set occupied_since = null, occupied_guests = null, occupied_name = '', occupied_reservation_id = null, updated_at = now()
    where id = t.id
    returning * into t;
  return t;
end;
$$;
revoke all on function public.fooddf_table_release(uuid) from public, anon;
grant execute on function public.fooddf_table_release(uuid) to authenticated;
