-- Exclusão definitiva de contas de restaurante sem acesso há 6 meses (rotina diária via pg_cron).
-- Exceções: contas master e os e-mails em fooddf_private.purge_exemptions (gestão do restaurante fictício).
-- "Acesso" = maior valor entre criação da conta, último login e último uso do painel
-- (o painel registra o uso em fooddf_touch_activity, porque quem fica logado não faz login de novo).
-- Imagens no Storage não podem ser apagadas por SQL: vão para uma fila que a rota
-- /api/cron/storage-cleanup processa com a chave do servidor.

create table if not exists fooddf_private.account_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);
create table if not exists fooddf_private.purge_exemptions (
  email text primary key check (email = lower(email)),
  reason text not null default ''
);
create table if not exists fooddf_private.storage_cleanup_queue (
  id bigint generated always as identity primary key,
  bucket text not null,
  prefix text not null,
  created_at timestamptz not null default now()
);
create table if not exists fooddf_private.account_purge_log (
  id bigint generated always as identity primary key,
  user_hash text not null,
  restaurants integer not null default 0,
  last_activity timestamptz,
  purged_at timestamptz not null default now()
);
alter table fooddf_private.account_activity enable row level security;
alter table fooddf_private.purge_exemptions enable row level security;
alter table fooddf_private.storage_cleanup_queue enable row level security;
alter table fooddf_private.account_purge_log enable row level security;
revoke all on fooddf_private.account_activity, fooddf_private.purge_exemptions, fooddf_private.storage_cleanup_queue, fooddf_private.account_purge_log
  from public, anon, authenticated;

insert into fooddf_private.purge_exemptions (email, reason) values
  ('cesarideadigital@gmail.com', 'Gestão do restaurante fictício'),
  ('contatogeralpear@gmail.com', 'Gestão do restaurante fictício'),
  ('pubdaumabusca@gmail.com', 'Gestão do restaurante fictício')
on conflict (email) do nothing;

-- Registra o uso do painel (no máximo uma escrita por hora por conta).
create or replace function public.fooddf_touch_activity()
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_at timestamptz;
begin
  if v_uid is null then return null; end if;
  insert into fooddf_private.account_activity (user_id, last_seen_at) values (v_uid, now())
  on conflict (user_id) do update set last_seen_at = now()
   where fooddf_private.account_activity.last_seen_at < now() - interval '1 hour';
  select last_seen_at into v_at from fooddf_private.account_activity where user_id = v_uid;
  return v_at;
end;
$$;

create or replace function fooddf_private.inactive_accounts(p_months integer default 6)
returns table (user_id uuid, last_activity timestamptz) language sql stable security definer set search_path = '' as $$
  select u.id, greatest(u.created_at, coalesce(u.last_sign_in_at, u.created_at), coalesce(a.last_seen_at, u.created_at)) as last_activity
    from auth.users u
    left join fooddf_private.account_activity a on a.user_id = u.id
   where greatest(u.created_at, coalesce(u.last_sign_in_at, u.created_at), coalesce(a.last_seen_at, u.created_at)) < now() - make_interval(months => p_months)
     and lower(coalesce(u.email, '')) not in (select email from fooddf_private.purge_exemptions)
     and not exists (select 1 from fooddf_private.master_users m where m.user_id = u.id);
$$;

-- Apaga um restaurante e tudo ligado a ele (mesma ordem da exclusão definitiva do painel).
create or replace function fooddf_private.purge_restaurant(rid text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.product_reviews where restaurant_id = rid;
  delete from public.order_reviews where restaurant_id = rid;
  delete from public.orders where restaurant_id = rid;
  delete from fooddf_private.support_threads where restaurant_id = rid;
  delete from fooddf_private.plan_payments where restaurant_id = rid;
  delete from fooddf_private.billing_payments where restaurant_id = rid;
  delete from fooddf_private.billing_purchases where restaurant_id = rid;
  delete from fooddf_private.service_plan_orders where restaurant_id = rid;
  delete from fooddf_private.plan_assignments where restaurant_id = rid;
  delete from fooddf_private.restaurant_restrictions where restaurant_id = rid;
  delete from fooddf_private.restaurant_members where restaurant_id = rid;
  delete from public.catalog_events where restaurant_id = rid;
  delete from public.restaurant_plans where restaurant_id = rid;
  delete from public.categories where restaurant_id = rid;
  delete from public.products where restaurant_id = rid;
  delete from public.restaurants where id = rid;
  insert into fooddf_private.storage_cleanup_queue (bucket, prefix) values ('restaurant-images', rid);
end;
$$;

-- Exclui até p_limit contas inativas por execução. Restaurantes de contas isentas nunca são tocados.
create or replace function fooddf_private.purge_inactive_accounts(p_limit integer default 50, p_months integer default 6)
returns integer language plpgsql security definer set search_path = '' as $$
declare acc record; r record; v_count integer := 0; v_restaurants integer;
begin
  for acc in select * from fooddf_private.inactive_accounts(p_months) order by last_activity limit p_limit loop
    v_restaurants := 0;
    for r in select id from public.restaurants where owner_id = acc.user_id loop
      perform fooddf_private.purge_restaurant(r.id);
      v_restaurants := v_restaurants + 1;
    end loop;
    -- Referências sem cascata para a conta (mensagens de suporte de outros restaurantes, auditoria do master).
    delete from fooddf_private.support_messages where author_id = acc.user_id;
    update fooddf_private.plan_assignments set updated_by = null where updated_by = acc.user_id;
    update fooddf_private.plan_payments set created_by = null where created_by = acc.user_id;
    update public.site_vitrine_config set updated_by = null where updated_by = acc.user_id;
    delete from auth.users where id = acc.user_id;
    insert into fooddf_private.account_purge_log (user_hash, restaurants, last_activity)
    values (encode(extensions.digest(acc.user_id::text, 'sha256'), 'hex'), v_restaurants, acc.last_activity);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Fila de limpeza do Storage (lida pela rota do servidor).
create or replace function public.fooddf_storage_cleanup_next(p_limit integer default 20)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'bucket', bucket, 'prefix', prefix) order by id), '[]'::jsonb)
    from (select * from fooddf_private.storage_cleanup_queue order by id limit greatest(1, least(p_limit, 100))) q;
$$;
create or replace function public.fooddf_storage_cleanup_done(p_id bigint)
returns void language sql security definer set search_path = '' as $$
  delete from fooddf_private.storage_cleanup_queue where id = p_id;
$$;

-- Prévia para o master: quantas contas seriam excluídas hoje.
create or replace function public.fooddf_master_inactive_preview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  return jsonb_build_object(
    'inactive_now', (select count(*) from fooddf_private.inactive_accounts(6)),
    'inactive_in_30_days', (select count(*) from fooddf_private.inactive_accounts(5)),
    'purged_total', (select count(*) from fooddf_private.account_purge_log)
  );
end;
$$;

revoke execute on function public.fooddf_touch_activity() from public, anon;
grant execute on function public.fooddf_touch_activity() to authenticated;
revoke execute on function public.fooddf_storage_cleanup_next(integer) from public, anon, authenticated;
revoke execute on function public.fooddf_storage_cleanup_done(bigint) from public, anon, authenticated;
grant execute on function public.fooddf_storage_cleanup_next(integer) to service_role;
grant execute on function public.fooddf_storage_cleanup_done(bigint) to service_role;
revoke execute on function public.fooddf_master_inactive_preview() from public, anon;
grant execute on function public.fooddf_master_inactive_preview() to authenticated;

-- Funções internas: ninguém além do próprio banco/servidor executa.
revoke execute on function fooddf_private.inactive_accounts(integer) from public, anon, authenticated;
revoke execute on function fooddf_private.purge_restaurant(text) from public, anon, authenticated;
revoke execute on function fooddf_private.purge_inactive_accounts(integer, integer) from public, anon, authenticated;
