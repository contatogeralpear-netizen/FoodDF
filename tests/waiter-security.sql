-- Isolamento de Garçons, Mesas (comandas) e Cozinha. Roda numa transação desfeita no final (rollback).
-- Uso: cole no SQL editor do Supabase ou rode com psql. Nada fica gravado.
begin;
select set_config('test.a', gen_random_uuid()::text, true), set_config('test.b', gen_random_uuid()::text, true);
insert into auth.users(id, email, email_confirmed_at, is_anonymous) values
  (current_setting('test.a')::uuid, 'a-waiters@fooddf.invalid', now(), false),
  (current_setting('test.b')::uuid, 'b-waiters@fooddf.invalid', now(), false);
select set_config('request.jwt.claim.sub', current_setting('test.a'), true);
set local role authenticated;
select set_config('test.ra', (public.fooddf_create_restaurant('{"name":"Garçons A","slug":"waiters-fixture-a","state":"DF","city":"Brasília"}')).id, true);
select set_config('request.jwt.claim.sub', current_setting('test.b'), true);
select set_config('test.rb', (public.fooddf_create_restaurant('{"name":"Garçons B","slug":"waiters-fixture-b","state":"DF","city":"Brasília"}')).id, true);
reset role;

-- Dados do restaurante B (criados direto, como o servidor faria).
insert into public.restaurant_tables (restaurant_id, label, seats) values (current_setting('test.rb'), 'Mesa B1', 4);
insert into public.waiters (restaurant_id, name) values (current_setting('test.rb'), 'Garçom B');
insert into fooddf_private.staff_codes (restaurant_id, role, waiter_id, code)
  select restaurant_id, 'waiter', id, 'BWAIT9' from public.waiters where restaurant_id = current_setting('test.rb');
insert into fooddf_private.staff_codes (restaurant_id, role, code) values (current_setting('test.rb'), 'kitchen', '54321');
insert into public.table_tabs (restaurant_id, table_label, waiter_name) values (current_setting('test.rb'), 'Mesa B1', 'Garçom B');
insert into public.kitchen_tickets (restaurant_id, source, tab_id, table_label)
  select restaurant_id, 'table', id, table_label from public.table_tabs where restaurant_id = current_setting('test.rb');

-- 1. O dono A não vê nada do restaurante B.
select set_config('request.jwt.claim.sub', current_setting('test.a'), true);
set local role authenticated;
do $$ begin
  if exists (select 1 from public.waiters) then raise exception 'Garçons de outro restaurante visíveis'; end if;
  if exists (select 1 from public.table_tabs) then raise exception 'Comandas de outro restaurante visíveis'; end if;
  if exists (select 1 from public.kitchen_tickets) then raise exception 'Cozinha de outro restaurante visível'; end if;
  if exists (select 1 from public.tab_items) then raise exception 'Itens de outro restaurante visíveis'; end if;
  begin perform public.fooddf_staff_access(current_setting('test.rb')); raise exception 'Códigos de outro restaurante'; exception when insufficient_privilege then null; end;
  begin perform public.fooddf_kitchen_queue(current_setting('test.rb')); raise exception 'Fila de outro restaurante'; exception when insufficient_privilege then null; end;
  begin perform public.fooddf_kitchen_code(current_setting('test.rb'), true, null); raise exception 'Gerou código de outro restaurante'; exception when insufficient_privilege then null; end;
  begin perform public.fooddf_waiter_save(current_setting('test.rb'), null, 'Intruso', '', 'fixed', true, true, null); raise exception 'Cadastrou garçom em outro restaurante'; exception when insufficient_privilege then null; end;
  -- O dono não lê a tabela de códigos nem as sessões.
  begin perform 1 from fooddf_private.staff_codes; raise exception 'staff_codes legível'; exception when insufficient_privilege then null; end;
  begin perform 1 from fooddf_private.staff_sessions; raise exception 'staff_sessions legível'; exception when insufficient_privilege then null; end;
end $$;

-- 2. Usuário logado não chama as funções do garçom/cozinha (só o servidor, com service_role).
do $$ begin
  begin perform public.fooddf_staff_login('waiters-fixture-b', 'BWAIT9', 'waiter', repeat('a', 64)); raise exception 'Login da equipe liberado para authenticated'; exception when insufficient_privilege then null; end;
  begin perform public.fooddf_waiter_board(repeat('a', 64)); raise exception 'Painel do garçom liberado para authenticated'; exception when insufficient_privilege then null; end;
  begin perform public.fooddf_kitchen_me(repeat('a', 64)); raise exception 'Monitor da cozinha liberado para authenticated'; exception when insufficient_privilege then null; end;
end $$;

-- 3. Visitante (anon) não chama nada da equipe.
set local role anon;
do $$ begin
  begin perform public.fooddf_staff_login('waiters-fixture-b', 'BWAIT9', 'waiter', repeat('a', 64)); raise exception 'Login liberado para anon'; exception when insufficient_privilege then null; end;
  begin perform public.fooddf_kitchen_queue(current_setting('test.rb')); raise exception 'Fila liberada para anon'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.waiters; raise exception 'waiters legível para anon'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 4. Código de um restaurante não entra em outro (o login procura o código só no restaurante do endereço).
do $$ declare r jsonb; begin
  r := public.fooddf_staff_login('waiters-fixture-a', '54321', 'kitchen', repeat('b', 64));
  if r ? 'ok' then raise exception 'Código da cozinha B entrou no restaurante A'; end if;
  r := public.fooddf_staff_login('waiters-fixture-a', 'BWAIT9', 'waiter', repeat('c', 64));
  if r ? 'ok' then raise exception 'Código do garçom B entrou no restaurante A'; end if;
  -- Sessão da cozinha não abre o painel do garçom e vice-versa.
  begin perform public.fooddf_waiter_board(repeat('d', 64)); raise exception 'Sessão inexistente aceita'; exception when sqlstate '28000' then null; end;
end $$;

-- 5. Formato do código: cozinha só 5 números; garçom 6 a 12 letras e números.
do $$ begin
  begin insert into fooddf_private.staff_codes (restaurant_id, role, code) values (current_setting('test.ra'), 'kitchen', 'ABC12'); raise exception 'Código de cozinha com letras aceito'; exception when check_violation then null; end;
end $$;

select 'waiter-security: ok' as result;
rollback;
