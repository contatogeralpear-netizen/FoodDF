-- Regressão da auditoria de 30/11/2026 (C1, A1, A2). Roda numa transação revertida:
-- nada do que é criado aqui (pedidos, avaliações, limites) persiste.
-- Usa o restaurante modelo "brasa-burger" (Brasa Bacon = R$ 34,90; taxa de entrega R$ 5,00).
begin;
set local role anon;
do $$
declare
  r jsonb;
  ref text;
  phone text := '61999990000';
  items_ok constant jsonb := '[{"productId":"brasa-bacon","name":"Falso","quantity":2,"extras":[],"unitPrice":1,"total":2}]';
  function_bucket text;
begin
  function_bucket := md5(random()::text) || md5(random()::text);

  -- C1: preço, subtotal, taxa e total enviados por quem chama são ignorados.
  r := public.fooddf_place_order(function_bucket, gen_random_uuid(), repeat('a', 64), repeat('b', 64),
    'brasa-burger', 'Teste Seguranca', phone, 'delivery', 'Endereco de teste, Brasilia DF', '', 'cash', null,
    items_ok, 1, 0, 1);
  if r ? 'error' then raise exception 'C1: pedido válido recusado: %', r; end if;
  if (r->>'subtotal')::int <> 6980 or (r->>'delivery_fee')::int <> 500 or (r->>'total')::int <> 7480 then
    raise exception 'C1: total não foi recalculado pelo banco: %', r;
  end if;
  ref := 'FD' || (r->>'reference');

  r := public.fooddf_place_order(function_bucket, gen_random_uuid(), repeat('a', 64), repeat('b', 64),
    'brasa-burger', 'Teste Seguranca', phone, 'pickup', '', '', 'cash', null,
    '[{"productId":"brasa-bacon","quantity":1}]', 1, 999, 1);
  if r ? 'error' or (r->>'delivery_fee')::int <> 0 or (r->>'total')::int <> 3490 then
    raise exception 'C1: retirada calculada errado: %', r;
  end if;

  r := public.fooddf_place_order(function_bucket, gen_random_uuid(), repeat('a', 64), repeat('b', 64),
    'brasa-burger', 'Teste Seguranca', phone, 'pickup', '', '', 'cash', null,
    '[{"productId":"produto-que-nao-existe","quantity":1}]', 1, 0, 1);
  if (r->>'status_code')::int is distinct from 409 then raise exception 'C1: produto inexistente aceito: %', r; end if;

  r := public.fooddf_place_order(function_bucket, gen_random_uuid(), repeat('a', 64), repeat('b', 64),
    'brasa-burger', 'Teste Seguranca', phone, 'pickup', '', '', 'cash', null,
    '[{"productId":"brasa-bacon","quantity":1,"extraIds":["adicional-falso"]}]', 1, 0, 1);
  if (r->>'status_code')::int is distinct from 409 then raise exception 'C1: adicional falso aceito: %', r; end if;

  r := public.fooddf_place_order(function_bucket, gen_random_uuid(), repeat('a', 64), repeat('b', 64),
    'brasa-burger', 'Teste Seguranca', phone, 'pickup', '', '', 'cash', null,
    '[{"productId":"brasa-bacon","quantity":1.5}]', 1, 0, 1);
  if (r->>'status_code')::int is distinct from 400 then raise exception 'C1: quantidade fracionada aceita: %', r; end if;

  r := public.fooddf_place_order(function_bucket, gen_random_uuid(), repeat('a', 64), repeat('b', 64),
    'brasa-burger', 'Teste Seguranca', phone, 'pickup', '', '', 'cash', null,
    '[{"productId":"brasa-bacon","quantity":1},{"productId":"brasa-bacon","quantity":1}]', 1, 0, 1);
  if (r->>'status_code')::int is distinct from 400 then raise exception 'C1: item duplicado aceito: %', r; end if;

  r := public.fooddf_place_order(function_bucket, gen_random_uuid(), repeat('a', 64), repeat('b', 64),
    'brasa-burger', 'Teste Seguranca', phone, 'pickup', '', '', 'cash', 100,
    '[{"productId":"brasa-bacon","quantity":1}]', 1, 0, 1);
  if (r->>'status_code')::int is distinct from 409 then raise exception 'C1: troco menor que o total aceito: %', r; end if;

  -- A2: avaliar exige o WhatsApp do pedido.
  r := public.fooddf_submit_review(function_bucket, ref, '', 1, 'sem telefone', '[]');
  if (r->>'status_code')::int is distinct from 400 then raise exception 'A2: avaliação sem telefone aceita: %', r; end if;

  r := public.fooddf_submit_review(function_bucket, ref, '61988887777', 1, 'telefone errado', '[]');
  if (r->>'status_code')::int is distinct from 403 then raise exception 'A2: avaliação com telefone errado aceita: %', r; end if;

  r := public.fooddf_submit_review(function_bucket, ref, '(61) 99999-0000', 5, 'ok',
    '[{"productId":"brasa-bacon","rating":4},{"productId":"combo-brasa","rating":1}]');
  if r ? 'error' then raise exception 'A2: avaliação legítima recusada: %', r; end if;
  if jsonb_array_length(r->'mealRatings') <> 1 or r->'mealRatings'->0->>'productId' <> 'brasa-bacon' then
    raise exception 'A2: nota de refeição fora do pedido aceita: %', r;
  end if;

  r := public.fooddf_submit_review(function_bucket, ref, phone, 5, 'de novo', '[]');
  if (r->>'status_code')::int is distinct from 409 then raise exception 'A2: segunda avaliação aceita: %', r; end if;

  -- A1: nome e telefone do cliente não são legíveis com a chave pública.
  begin perform customer_phone from public.order_reviews limit 1; raise exception 'A1: customer_phone legível por anon'; exception when insufficient_privilege then null; end;
  begin perform customer_name from public.order_reviews limit 1; raise exception 'A1: customer_name legível por anon'; exception when insufficient_privilege then null; end;
  if not exists (select 1 from public.order_reviews where order_reference = ref and rating = 5) then
    raise exception 'A1: avaliação pública deixou de ser legível';
  end if;
end $$;
rollback;
select 'PASS: C1 total recalculado no banco (entrega, retirada, produto/adicional falso, quantidade, duplicidade, troco); A2 avaliação exige WhatsApp do pedido e só aceita refeições do pedido, 1 por pedido; A1 nome/telefone ocultos para anon' as result;
