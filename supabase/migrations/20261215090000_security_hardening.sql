-- Correções da auditoria de segurança de 14/12/2026.

-- 1. Campos administrativos do restaurante: o lojista não pode alterá-los direto pela API.
--    (is_demo burlava a regra de 1 restaurante por conta; owner_id/id/created_at são da administração.)
--    O painel reenvia os mesmos valores ao salvar, então só a MUDANÇA é bloqueada.
--    Funções SECURITY DEFINER (current_user = dono) e contas master seguem livres.
--    Exceção: restaurante antigo sem dono pode ser assumido pelo próprio gestor logado.
create or replace function fooddf_private.guard_restaurant_admin_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') or fooddf_private.master_allowed() then
    return new;
  end if;
  if new.id is distinct from old.id
     or new.is_demo is distinct from old.is_demo
     or new.created_at is distinct from old.created_at
     or (new.owner_id is distinct from old.owner_id
         and not (old.owner_id is null and new.owner_id = (select auth.uid()))) then
    raise exception 'Este dado só pode ser alterado pela administração do Food DF.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists tr_guard_restaurant_admin_fields on public.restaurants;
create trigger tr_guard_restaurant_admin_fields
  before update on public.restaurants
  for each row execute function fooddf_private.guard_restaurant_admin_fields();

-- 2. Pedidos de plano: o painel só lê esta tabela; gravações passam pelas funções do servidor.
revoke insert, update, delete, truncate on public.restaurant_plans from authenticated;

-- 3. Controle de Mesas exige o plano Ilimitado também no banco, como os custos.
drop policy if exists restaurant_tables_manage on public.restaurant_tables;
create policy restaurant_tables_manage on public.restaurant_tables for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)) and (select public.fooddf_has_unlimited_plan(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)) and (select public.fooddf_has_unlimited_plan(restaurant_id)));

drop policy if exists table_sessions_manage on public.table_sessions;
create policy table_sessions_manage on public.table_sessions for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)) and (select public.fooddf_has_unlimited_plan(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)) and (select public.fooddf_has_unlimited_plan(restaurant_id)));

-- 4. Permissões que sobravam: visitante anônimo não grava em nenhuma tabela,
--    e ninguém da API pode usar TRUNCATE (o RLS não vale para TRUNCATE).
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke truncate on all tables in schema public from authenticated;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon;
alter default privileges in schema public revoke truncate on tables from authenticated;
