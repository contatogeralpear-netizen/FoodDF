-- Exclusão definitiva da própria conta pelo painel do restaurante.
-- Mesma limpeza da rotina de contas inativas (fooddf_private.purge_inactive_accounts):
-- apaga o(s) restaurante(s) da conta com tudo ligado a eles, os vínculos e, por fim, o usuário em auth.users.
-- As imagens do Storage entram na fila que /api/cron/storage-cleanup processa.
-- Contas master e as contas que gerenciam o restaurante fictício (purge_exemptions) não podem ser excluídas por aqui.
-- O restaurante fictício (is_demo) nunca é apagado.

create or replace function public.fooddf_delete_my_account()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  r record;
  v_restaurants integer := 0;
begin
  if v_uid is null then
    raise exception 'Entre na sua conta para excluí-la.' using errcode = '42501';
  end if;

  select lower(coalesce(u.email, '')) into v_email from auth.users u where u.id = v_uid;
  if not found then
    raise exception 'Conta não encontrada.';
  end if;

  if exists (select 1 from fooddf_private.master_users m where m.user_id = v_uid)
     or exists (select 1 from fooddf_private.purge_exemptions e where e.email = v_email) then
    raise exception 'Esta conta é protegida e não pode ser excluída pelo painel.' using errcode = '42501';
  end if;

  -- Restaurantes da conta: os que ela criou e os que só ela administra (nunca o fictício).
  for r in
    select x.id
      from public.restaurants x
     where not x.is_demo
       and (
         x.owner_id = v_uid
         or (
           (x.owner_id is null or x.owner_id = v_uid)
           and exists (select 1 from fooddf_private.restaurant_members m where m.restaurant_id = x.id and m.email = v_email)
           and not exists (select 1 from fooddf_private.restaurant_members m where m.restaurant_id = x.id and m.email <> v_email)
         )
       )
  loop
    perform fooddf_private.purge_restaurant(r.id);
    v_restaurants := v_restaurants + 1;
  end loop;

  -- Vínculos restantes e referências sem cascata para a conta.
  if v_email <> '' then
    delete from fooddf_private.restaurant_members where email = v_email;
  end if;
  delete from fooddf_private.support_messages where author_id = v_uid;
  update fooddf_private.plan_assignments set updated_by = null where updated_by = v_uid;
  update fooddf_private.plan_payments set created_by = null where created_by = v_uid;
  update public.site_vitrine_config set updated_by = null where updated_by = v_uid;

  -- Apaga o usuário (sessões, identidades e tabelas com cascata saem juntas).
  delete from auth.users where id = v_uid;

  insert into fooddf_private.account_purge_log (user_hash, restaurants, last_activity)
  values (encode(extensions.digest(v_uid::text, 'sha256'), 'hex'), v_restaurants, now());

  return v_restaurants;
end;
$$;

revoke all on function public.fooddf_delete_my_account() from public, anon;
grant execute on function public.fooddf_delete_my_account() to authenticated;
