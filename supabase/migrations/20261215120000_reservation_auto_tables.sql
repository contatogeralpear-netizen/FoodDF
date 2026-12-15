-- Reservas: vagas automáticas pelas mesas.
-- Com "reservation_auto_tables" ligado e mesas ativas cadastradas, cada reserva ocupa uma mesa
-- que comporte o grupo durante "reservation_duration" minutos. Um horário só aceita a reserva se
-- ainda existir uma combinação de mesas para todas as reservas que se sobrepõem a ele.
-- Sem mesas ativas, vale o limite manual por horário (reservation_slot_limit), como antes.

alter table public.restaurants
  add column if not exists reservation_auto_tables boolean not null default true,
  add column if not exists reservation_duration integer not null default 120;

alter table public.restaurants drop constraint if exists restaurants_reservation_duration;
alter table public.restaurants add constraint restaurants_reservation_duration check (reservation_duration between 30 and 360);

grant select (reservation_auto_tables, reservation_duration) on public.restaurants to anon, authenticated;
grant insert, update (reservation_auto_tables, reservation_duration) on public.restaurants to authenticated;

-- Cabe mais uma reserva de p_party pessoas em p_date/p_time, considerando as mesas ativas?
-- Cada reserva precisa de uma mesa com lugares >= pessoas. Como "mesas que servem" formam conjuntos
-- encaixados, basta conferir, para cada tamanho s, se as reservas com >= s pessoas não passam das
-- mesas com >= s lugares. Grupos maiores que a maior mesa (reservas antigas) contam como a maior mesa.
create or replace function fooddf_private.reservation_fits(
  p_restaurant text,
  p_date date,
  p_time time,
  p_party integer,
  p_duration integer
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with tbl as (
    select seats from public.restaurant_tables where restaurant_id = p_restaurant and active
  ),
  maxs as (select coalesce(max(seats), 0) as m from tbl),
  booked as (
    select least(r.party_size, (select m from maxs)) as size
    from public.reservations r
    where r.restaurant_id = p_restaurant
      and r.reserved_date = p_date
      and r.status in ('pending', 'confirmed', 'seated')
      and abs(extract(epoch from (r.reserved_time - p_time))) < p_duration * 60
    union all
    select p_party
  )
  select p_party <= (select m from maxs)
    and not exists (
      select 1
      from (select distinct size from booked) s
      where (select count(*) from booked b where b.size >= s.size)
          > (select count(*) from tbl t where t.seats >= s.size)
    );
$$;
revoke all on function fooddf_private.reservation_fits(text, date, time, integer, integer) from public, anon, authenticated;

-- Disponibilidade para o popup do cardápio: agora também manda os lugares das mesas ativas,
-- o tempo de cada reserva e os tamanhos dos grupos já reservados por horário (sem dados de clientes).
create or replace function public.fooddf_reservation_availability(rid text, p_from date, p_days integer default 31)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  rest public.restaurants;
  v_days integer := least(greatest(coalesce(p_days, 31), 1), 92);
  v_taken jsonb;
  v_tables jsonb;
  v_bookings jsonb;
begin
  select * into rest from public.restaurants where id = rid and active and status = 'published';
  if not found or not public.fooddf_has_unlimited_plan(rest.id) then
    return jsonb_build_object('enabled', false);
  end if;

  select coalesce(jsonb_object_agg(d.reserved_date::text, jsonb_build_object('total', d.total, 'slots', d.slots)), '{}'::jsonb)
  into v_taken
  from (
    select s.reserved_date, sum(s.n)::integer as total, jsonb_object_agg(to_char(s.reserved_time, 'HH24:MI'), s.n) as slots
    from (
      select reserved_date, reserved_time, count(*)::integer as n
      from public.reservations
      where restaurant_id = rest.id
        and status <> 'cancelled'
        and reserved_date between p_from and p_from + v_days
      group by reserved_date, reserved_time
    ) s
    group by s.reserved_date
  ) d;

  v_tables := '[]'::jsonb;
  v_bookings := '{}'::jsonb;
  if rest.reservation_auto_tables then
    select coalesce(jsonb_agg(seats order by seats desc), '[]'::jsonb) into v_tables
    from public.restaurant_tables where restaurant_id = rest.id and active;

    if jsonb_array_length(v_tables) > 0 then
      select coalesce(jsonb_object_agg(d.reserved_date::text, d.slots), '{}'::jsonb)
      into v_bookings
      from (
        select s.reserved_date, jsonb_object_agg(s.hhmi, s.sizes) as slots
        from (
          select reserved_date, to_char(reserved_time, 'HH24:MI') as hhmi, jsonb_agg(party_size) as sizes
          from public.reservations
          where restaurant_id = rest.id
            and status in ('pending', 'confirmed', 'seated')
            and reserved_date between p_from and p_from + v_days
          group by reserved_date, reserved_time
        ) s
        group by s.reserved_date
      ) d;
    end if;
  end if;

  return jsonb_build_object(
    'enabled', rest.reservations_enabled,
    'paused', rest.reservations_paused,
    'dailyLimit', rest.reservation_daily_limit,
    'slotLimit', rest.reservation_slot_limit,
    'taken', v_taken,
    'tables', v_tables,
    'duration', rest.reservation_duration,
    'bookings', v_bookings
  );
end;
$$;
revoke all on function public.fooddf_reservation_availability(text, date, integer) from public;
grant execute on function public.fooddf_reservation_availability(text, date, integer) to anon, authenticated, service_role;

-- Nova reserva: confere a trava, o limite por dia e as vagas (pelas mesas ou pelo limite por horário).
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
  v_count integer;
  v_max_seats integer := 0;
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
  if rest.reservations_paused then
    return jsonb_build_object('error', 'No momento as reservas estão indisponíveis.', 'status_code', 409, 'code', 'paused');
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

  if rest.reservation_auto_tables then
    select coalesce(max(seats), 0) into v_max_seats from public.restaurant_tables where restaurant_id = rest.id and active;
  end if;

  if rest.reservation_daily_limit > 0 or rest.reservation_slot_limit > 0 or v_max_seats > 0 then
    -- Uma reserva por vez neste dia, para duas pessoas não ficarem com a última vaga.
    perform pg_advisory_xact_lock(hashtextextended(rest.id || '|' || p_date::text, 0));
    if rest.reservation_daily_limit > 0 then
      select count(*) into v_count from public.reservations
      where restaurant_id = rest.id and reserved_date = p_date and status <> 'cancelled';
      if v_count >= rest.reservation_daily_limit then
        return jsonb_build_object('error', 'Não temos vagas disponíveis neste dia. Volte mais tarde ou escolha outro dia ou outro horário.', 'status_code', 409, 'code', 'full');
      end if;
    end if;
    if v_max_seats > 0 then
      if p_party_size > v_max_seats then
        return jsonb_build_object('error', format('Nossas mesas são para até %s pessoas. Para grupos maiores, fale com o restaurante.', v_max_seats), 'status_code', 409, 'code', 'too_big', 'maxSeats', v_max_seats);
      end if;
      if not fooddf_private.reservation_fits(rest.id, p_date, p_time, p_party_size, rest.reservation_duration) then
        return jsonb_build_object('error', 'Não temos vagas disponíveis neste horário. Volte mais tarde ou escolha outro dia ou outro horário.', 'status_code', 409, 'code', 'full');
      end if;
    elsif rest.reservation_slot_limit > 0 then
      select count(*) into v_count from public.reservations
      where restaurant_id = rest.id and reserved_date = p_date and reserved_time = p_time and status <> 'cancelled';
      if v_count >= rest.reservation_slot_limit then
        return jsonb_build_object('error', 'Não temos vagas disponíveis neste horário. Volte mais tarde ou escolha outro dia ou outro horário.', 'status_code', 409, 'code', 'full');
      end if;
    end if;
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
