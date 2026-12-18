-- Código do monitor da cozinha: 5 dígitos numéricos, gerado na aba Pedidos → Cozinha.
-- O código só vale junto com o endereço do próprio restaurante (/{slug}/cozinha): o login procura o
-- código apenas dentro do restaurante daquele endereço, então outro restaurante não consegue usá-lo.
-- Códigos de garçom continuam com 6 a 12 letras e números (nunca colidem com os numéricos).

-- Códigos antigos da cozinha (alfanuméricos) deixam de valer: o dono gera um novo na aba Cozinha.
delete from fooddf_private.staff_codes where role = 'kitchen' and code !~ '^[0-9]{5}$';
update fooddf_private.staff_sessions set revoked_at = now() where role = 'kitchen' and revoked_at is null
  and not exists (select 1 from fooddf_private.staff_codes c where c.restaurant_id = staff_sessions.restaurant_id and c.role = 'kitchen');

alter table fooddf_private.staff_codes drop constraint if exists staff_codes_code_check;
alter table fooddf_private.staff_codes drop constraint if exists staff_codes_format;
alter table fooddf_private.staff_codes add constraint staff_codes_format check (
  (role = 'waiter' and code ~ '^[A-Z0-9]{6,12}$') or (role = 'kitchen' and code ~ '^[0-9]{5}$')
);

-- 5 dígitos aleatórios (10000 a 99999, sem zero à esquerda para não confundir).
create or replace function fooddf_private.random_kitchen_code(p_restaurant text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v text;
  tries integer := 0;
begin
  loop
    v := (10000 + ((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint & 2147483647) % 90000))::text;
    exit when not exists (
      select 1 from fooddf_private.staff_codes c where c.restaurant_id = p_restaurant and c.role = 'kitchen' and c.code = v
    );
    tries := tries + 1;
    if tries > 20 then raise exception 'Não foi possível gerar um código. Tente novamente.'; end if;
  end loop;
  return v;
end;
$$;
revoke all on function fooddf_private.random_kitchen_code(text) from public, anon, authenticated;

-- p_enabled=false apaga o código e desconecta o monitor. p_code vazio = gerar.
create or replace function public.fooddf_kitchen_code(rid text, p_enabled boolean, p_code text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare c fooddf_private.staff_codes; v text := regexp_replace(coalesce(p_code, ''), '[^0-9]', '', 'g');
begin
  if not fooddf_private.can_manage(rid) then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  if not public.fooddf_has_unlimited_plan(rid) then raise exception 'Recurso do plano Ilimitado.'; end if;
  update fooddf_private.staff_sessions set revoked_at = now() where restaurant_id = rid and role = 'kitchen' and revoked_at is null;
  if not coalesce(p_enabled, false) then
    delete from fooddf_private.staff_codes where restaurant_id = rid and role = 'kitchen';
    return null;
  end if;
  if v = '' then
    v := fooddf_private.random_kitchen_code(rid);
  elsif v !~ '^[0-9]{5}$' then
    raise exception 'O código da cozinha tem 5 números.';
  end if;
  select * into c from fooddf_private.staff_codes where restaurant_id = rid and role = 'kitchen';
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
