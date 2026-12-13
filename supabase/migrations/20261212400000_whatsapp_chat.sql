-- Bate-papo "WhatsApp" entre cliente e restaurante (somente texto). Recurso do plano Ilimitado.
-- O cliente não tem login: ao iniciar a conversa recebe um código secreto guardado no navegador.
-- O banco guarda só o hash desse código. Todas as funções do cliente são chamadas pelo servidor.

alter table public.restaurants
  add column if not exists chat_enabled boolean not null default true,
  add column if not exists chat_quick_replies text[] not null default '{}';

alter table public.restaurants drop constraint if exists restaurants_chat_quick_replies_size;
alter table public.restaurants add constraint restaurants_chat_quick_replies_size check (
  cardinality(chat_quick_replies) <= 10 and char_length(array_to_string(chat_quick_replies, '')) <= 3000
);

grant select (chat_enabled) on public.restaurants to anon, authenticated;
grant select (chat_quick_replies) on public.restaurants to authenticated;
grant insert, update (chat_enabled, chat_quick_replies) on public.restaurants to authenticated;

create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  customer_phone text not null check (customer_phone ~ '^(55)?[1-9]{2}[0-9]{8,9}$'),
  last_message text not null default '',
  last_sender text not null default 'customer' check (last_sender in ('customer', 'restaurant')),
  last_message_at timestamptz not null default now(),
  restaurant_unread integer not null default 0,
  customer_unread integer not null default 0,
  restaurant_read_at timestamptz,
  customer_read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists chat_threads_restaurant_recent on public.chat_threads (restaurant_id, last_message_at desc);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  sender text not null check (sender in ('customer', 'restaurant')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_thread on public.chat_messages (thread_id, id);

alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_threads from anon, authenticated;
revoke all on public.chat_messages from anon, authenticated;
grant select, delete on public.chat_threads to authenticated;
grant select on public.chat_messages to authenticated;

drop policy if exists chat_threads_manage_select on public.chat_threads;
create policy chat_threads_manage_select on public.chat_threads for select to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));
drop policy if exists chat_threads_manage_delete on public.chat_threads;
create policy chat_threads_manage_delete on public.chat_threads for delete to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));
drop policy if exists chat_messages_manage_select on public.chat_messages;
create policy chat_messages_manage_select on public.chat_messages for select to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)));

-- Restaurante pode receber conversas? (publicado, ativo, chat ligado e plano Ilimitado)
create or replace function fooddf_private.chat_available(rid text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurants r
    where r.id = rid and r.active and r.status = 'published' and r.chat_enabled
  ) and public.fooddf_has_unlimited_plan(rid);
$$;
revoke all on function fooddf_private.chat_available(text) from public, anon, authenticated;

-- Cliente inicia a conversa (ou retoma a mesma, se o código já existir).
create or replace function public.fooddf_chat_start(p_bucket_key text, p_restaurant_id text, p_name text, p_phone text, p_token_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  select id into v_id from public.chat_threads where token_hash = p_token_hash and restaurant_id = p_restaurant_id;
  if found then
    return jsonb_build_object('id', v_id);
  end if;
  if not public.fooddf_allow_request(p_bucket_key, 5) then
    return jsonb_build_object('error', 'Muitas tentativas. Aguarde um minuto e tente novamente.', 'status_code', 429);
  end if;
  if not fooddf_private.chat_available(p_restaurant_id) then
    return jsonb_build_object('error', 'Este restaurante não está recebendo mensagens no momento.', 'status_code', 409, 'code', 'unavailable');
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 100 then
    return jsonb_build_object('error', 'Informe seu nome.', 'status_code', 400);
  end if;
  if v_phone !~ '^(55)?[1-9]{2}[0-9]{8,9}$' then
    return jsonb_build_object('error', 'Informe um WhatsApp válido com DDD.', 'status_code', 400);
  end if;
  if coalesce(p_token_hash, '') !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('error', 'Conversa inválida.', 'status_code', 400);
  end if;
  insert into public.chat_threads (restaurant_id, token_hash, customer_name, customer_phone)
  values (p_restaurant_id, p_token_hash, trim(p_name), v_phone)
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;
revoke all on function public.fooddf_chat_start(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.fooddf_chat_start(text, text, text, text, text) to service_role;

-- Cliente envia uma mensagem.
create or replace function public.fooddf_chat_send(p_bucket_key text, p_token_hash text, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t public.chat_threads;
  v_body text := trim(coalesce(p_body, ''));
  m public.chat_messages;
begin
  select * into t from public.chat_threads where token_hash = p_token_hash;
  if not found then
    return jsonb_build_object('error', 'Esta conversa foi encerrada pelo restaurante.', 'status_code', 404, 'code', 'gone');
  end if;
  if not public.fooddf_allow_request(p_bucket_key, 20) then
    return jsonb_build_object('error', 'Você enviou muitas mensagens seguidas. Aguarde um minuto.', 'status_code', 429);
  end if;
  if not fooddf_private.chat_available(t.restaurant_id) then
    return jsonb_build_object('error', 'Este restaurante não está recebendo mensagens no momento.', 'status_code', 409, 'code', 'unavailable');
  end if;
  if char_length(v_body) not between 1 and 1000 then
    return jsonb_build_object('error', 'Escreva uma mensagem de até 1000 caracteres.', 'status_code', 400);
  end if;
  insert into public.chat_messages (thread_id, restaurant_id, sender, body)
  values (t.id, t.restaurant_id, 'customer', v_body) returning * into m;
  update public.chat_threads set last_message = left(v_body, 140), last_sender = 'customer', last_message_at = m.created_at,
    restaurant_unread = restaurant_unread + 1, customer_unread = 0, customer_read_at = m.created_at
  where id = t.id;
  return jsonb_build_object('message', jsonb_build_object('id', m.id, 'sender', m.sender, 'body', m.body, 'createdAt', m.created_at));
end;
$$;
revoke all on function public.fooddf_chat_send(text, text, text) from public, anon, authenticated;
grant execute on function public.fooddf_chat_send(text, text, text) to service_role;

-- Cliente busca mensagens novas (p_after = último id que já tem).
create or replace function public.fooddf_chat_fetch(p_bucket_key text, p_token_hash text, p_after bigint, p_mark_read boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t public.chat_threads;
  v_messages jsonb;
begin
  if not public.fooddf_allow_request(p_bucket_key, 60) then
    return jsonb_build_object('error', 'Aguarde um instante.', 'status_code', 429);
  end if;
  select * into t from public.chat_threads where token_hash = p_token_hash;
  if not found then
    return jsonb_build_object('error', 'Esta conversa foi encerrada pelo restaurante.', 'status_code', 404, 'code', 'gone');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'sender', x.sender, 'body', x.body, 'createdAt', x.created_at) order by x.id), '[]'::jsonb)
  into v_messages
  from (
    select * from public.chat_messages
    where thread_id = t.id and id > coalesce(p_after, 0)
    order by id desc limit 200
  ) x;
  if p_mark_read and t.customer_unread > 0 then
    update public.chat_threads set customer_unread = 0, customer_read_at = now() where id = t.id;
    t.customer_unread := 0;
  end if;
  return jsonb_build_object(
    'messages', v_messages,
    'unread', t.customer_unread,
    'restaurantReadAt', t.restaurant_read_at,
    'available', fooddf_private.chat_available(t.restaurant_id)
  );
end;
$$;
revoke all on function public.fooddf_chat_fetch(text, text, bigint, boolean) from public, anon, authenticated;
grant execute on function public.fooddf_chat_fetch(text, text, bigint, boolean) to service_role;

-- Restaurante responde pelo painel.
create or replace function public.fooddf_chat_reply(p_thread uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t public.chat_threads;
  v_body text := trim(coalesce(p_body, ''));
  m public.chat_messages;
begin
  select * into t from public.chat_threads where id = p_thread;
  if not found or not fooddf_private.can_manage(t.restaurant_id) then
    raise exception 'Conversa não encontrada.' using errcode = '42501';
  end if;
  if not public.fooddf_has_unlimited_plan(t.restaurant_id) then
    raise exception 'O WhatsApp do FOODDF é exclusivo do plano Ilimitado.' using errcode = '42501';
  end if;
  if char_length(v_body) not between 1 and 1000 then
    raise exception 'Escreva uma mensagem de até 1000 caracteres.' using errcode = '23514';
  end if;
  insert into public.chat_messages (thread_id, restaurant_id, sender, body)
  values (t.id, t.restaurant_id, 'restaurant', v_body) returning * into m;
  update public.chat_threads set last_message = left(v_body, 140), last_sender = 'restaurant', last_message_at = m.created_at,
    customer_unread = customer_unread + 1, restaurant_unread = 0, restaurant_read_at = m.created_at
  where id = t.id;
  return jsonb_build_object('id', m.id, 'sender', m.sender, 'body', m.body, 'created_at', m.created_at);
end;
$$;
revoke all on function public.fooddf_chat_reply(uuid, text) from public, anon;
grant execute on function public.fooddf_chat_reply(uuid, text) to authenticated;

-- Restaurante abriu a conversa: zera as não lidas e marca a leitura (os ✓✓ do cliente).
create or replace function public.fooddf_chat_mark_read(p_thread uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_threads set restaurant_unread = 0, restaurant_read_at = now()
  where id = p_thread and fooddf_private.can_manage(restaurant_id) and restaurant_unread > 0;
end;
$$;
revoke all on function public.fooddf_chat_mark_read(uuid) from public, anon;
grant execute on function public.fooddf_chat_mark_read(uuid) to authenticated;
