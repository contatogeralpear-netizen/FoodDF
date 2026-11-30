-- Endurecimento de segurança (auditoria de 30/11/2026), fase 1.
-- Compatível com o código já publicado: nenhuma assinatura de função muda.
--
-- C1: fooddf_place_order passa a recalcular itens, subtotal, taxa e total a partir do
--     cardápio salvo no banco. Os valores p_items (preços), p_subtotal, p_delivery_fee e
--     p_total enviados por quem chama são ignorados; de p_items só valem productId,
--     quantity e os ids dos adicionais.
-- A1: order_reviews deixa de expor customer_name e customer_phone para anon/authenticated.
-- A2: fooddf_submit_review exige o WhatsApp do pedido, limita tentativas por pedido no
--     próprio banco e só aceita notas de refeições que estão no pedido.
--
-- A fase 2 (supabase/pending/) tira o EXECUTE de anon/authenticated dessas duas funções,
-- depois que SUPABASE_SECRET_KEY estiver na Vercel e o código novo estiver publicado.

create or replace function public.fooddf_place_order(
  p_bucket_key text,
  p_request_id uuid,
  p_access_token_hash text,
  p_request_hash text,
  p_restaurant_id text,
  p_customer_name text,
  p_customer_phone text,
  p_fulfillment text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_change_for integer,
  p_items jsonb,
  p_subtotal integer,
  p_delivery_fee integer,
  p_total integer
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  prev record;
  rest public.restaurants;
  prod record;
  created_row record;
  req jsonb;
  v_qty integer;
  v_extra_ids jsonb;
  v_extra_id text;
  v_extra jsonb;
  v_extras jsonb;
  v_unit bigint;
  v_key text;
  v_seen text[] := '{}';
  v_items jsonb := '[]'::jsonb;
  v_subtotal bigint := 0;
  v_fee integer;
  v_total bigint;
  v_name text := trim(coalesce(p_customer_name, ''));
  v_phone text := regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g');
  v_address text := trim(coalesce(p_address, ''));
  v_notes text := trim(coalesce(p_notes, ''));
begin
  -- Reenvio idempotente do mesmo pedido.
  select id, reference, subtotal, delivery_fee, total, status, payment_status, access_token_hash, request_hash
    into prev
    from public.orders
   where request_id = p_request_id;

  if found then
    if prev.access_token_hash <> p_access_token_hash or prev.request_hash <> p_request_hash then
      return jsonb_build_object('error', 'Este pedido já foi registrado com outros dados. Revise e inicie um novo envio.', 'status_code', 409);
    end if;
    return jsonb_build_object(
      'id', prev.id,
      'reference', prev.reference,
      'subtotal', prev.subtotal,
      'delivery_fee', prev.delivery_fee,
      'total', prev.total,
      'status', prev.status,
      'payment_status', prev.payment_status
    );
  end if;

  if not public.fooddf_allow_request(p_bucket_key, 20) then
    return jsonb_build_object('error', 'Muitas tentativas. Aguarde um minuto e tente novamente.', 'status_code', 429);
  end if;

  if p_fulfillment is null or p_fulfillment not in ('delivery', 'pickup')
     or p_payment_method is null or p_payment_method not in ('pix', 'cash', 'card') then
    return jsonb_build_object('error', 'Forma de pagamento ou entrega inválida.', 'status_code', 400);
  end if;
  if char_length(v_name) not between 2 and 100 then
    return jsonb_build_object('error', 'Informe seu nome.', 'status_code', 400);
  end if;
  if v_phone !~ '^(55)?[1-9]{2}[0-9]{8,9}$' then
    return jsonb_build_object('error', 'Informe um WhatsApp válido com DDD.', 'status_code', 400);
  end if;
  if p_fulfillment = 'delivery' and char_length(v_address) not between 10 and 500 then
    return jsonb_build_object('error', 'Informe o endereço completo para entrega.', 'status_code', 400);
  end if;
  if char_length(v_notes) > 1000 then
    return jsonb_build_object('error', 'As observações devem ter até 1000 caracteres.', 'status_code', 400);
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    return jsonb_build_object('error', 'Confira os itens do pedido.', 'status_code', 400);
  end if;

  select * into rest
    from public.restaurants
   where id = p_restaurant_id
     and active = true
     and status = 'published';

  if not found or rest.whatsapp is null then
    return jsonb_build_object('error', 'O restaurante ainda não está recebendo pedidos.', 'status_code', 409);
  end if;

  if not (p_payment_method = any(rest.payment_methods))
     or (p_fulfillment = 'delivery' and not rest.delivery_enabled)
     or (p_fulfillment = 'pickup' and not rest.pickup_enabled) then
    return jsonb_build_object('error', 'Forma de pagamento ou entrega indisponível.', 'status_code', 409);
  end if;

  if p_payment_method = 'pix' and not rest.is_demo
     and (coalesce(rest.pix_key, '') = '' or coalesce(rest.pix_name, '') = '') then
    return jsonb_build_object('error', 'Pix indisponível. Escolha outra forma de pagamento.', 'status_code', 409);
  end if;

  -- Preço sempre vem do cardápio salvo no banco.
  for req in select e.value from jsonb_array_elements(p_items) as e(value)
  loop
    if jsonb_typeof(req) is distinct from 'object'
       or jsonb_typeof(req->'quantity') is distinct from 'number'
       or (req->>'quantity')::numeric <> trunc((req->>'quantity')::numeric)
       or (req->>'quantity')::numeric not between 1 and 20 then
      return jsonb_build_object('error', 'Confira a quantidade dos itens do pedido.', 'status_code', 400);
    end if;
    v_qty := (req->>'quantity')::integer;

    select p.id, p.name, p.price, p.promo_price, p.extras
      into prod
      from public.products p
     where p.id = req->>'productId'
       and p.restaurant_id = rest.id
       and p.active = true;

    if not found or prod.price is null or prod.price < 0 then
      return jsonb_build_object('error', 'Um item do pedido não está disponível. Atualize o cardápio.', 'status_code', 409);
    end if;

    -- Aceita tanto {extraIds: [...]} quanto {extras: [{id, ...}]}; só o id é usado.
    v_extra_ids := case
      when jsonb_typeof(req->'extraIds') = 'array' then req->'extraIds'
      when jsonb_typeof(req->'extras') = 'array' then
        coalesce((select jsonb_agg(x.value->'id') from jsonb_array_elements(req->'extras') as x(value)), '[]'::jsonb)
      else '[]'::jsonb
    end;

    if jsonb_array_length(v_extra_ids) > 20
       or exists (select 1 from jsonb_array_elements(v_extra_ids) as x(value) where jsonb_typeof(x.value) is distinct from 'string') then
      return jsonb_build_object('error', 'Adicional indisponível. Atualize o cardápio.', 'status_code', 409);
    end if;

    if (select count(*) <> count(distinct x.value) from jsonb_array_elements_text(v_extra_ids) as x(value)) then
      return jsonb_build_object('error', 'Adicional duplicado.', 'status_code', 409);
    end if;

    v_unit := coalesce(prod.promo_price, prod.price);
    v_extras := '[]'::jsonb;

    for v_extra_id in select x.value from jsonb_array_elements_text(v_extra_ids) as x(value)
    loop
      select x.value into v_extra
        from jsonb_array_elements(coalesce(prod.extras, '[]'::jsonb)) as x(value)
       where x.value->>'id' = v_extra_id
       limit 1;

      if not found
         or jsonb_typeof(v_extra->'price') is distinct from 'number'
         or (v_extra->>'price')::numeric < 0
         or (v_extra->>'price')::numeric <> trunc((v_extra->>'price')::numeric) then
        return jsonb_build_object('error', 'Adicional indisponível. Atualize o cardápio.', 'status_code', 409);
      end if;

      v_unit := v_unit + (v_extra->>'price')::bigint;
      v_extras := v_extras || jsonb_build_array(jsonb_build_object(
        'id', v_extra->>'id',
        'name', coalesce(v_extra->>'name', ''),
        'price', (v_extra->>'price')::bigint
      ));
    end loop;

    v_key := prod.id || '::' || coalesce((select string_agg(x.value, '::' order by x.value) from jsonb_array_elements_text(v_extra_ids) as x(value)), '');
    if v_key = any(v_seen) then
      return jsonb_build_object('error', 'Agrupe as quantidades do mesmo produto.', 'status_code', 400);
    end if;
    v_seen := array_append(v_seen, v_key);

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'productId', prod.id,
      'name', prod.name,
      'quantity', v_qty,
      'extras', v_extras,
      'unitPrice', v_unit,
      'total', v_unit * v_qty
    ));
    v_subtotal := v_subtotal + v_unit * v_qty;
  end loop;

  v_fee := case when p_fulfillment = 'delivery' then coalesce(rest.delivery_fee, 0) else 0 end;
  v_total := v_subtotal + v_fee;

  if v_subtotal < 1 or v_fee < 0 or v_total > 1000000 then
    return jsonb_build_object('error', 'Valor do pedido inválido.', 'status_code', 409);
  end if;

  if v_subtotal < rest.min_order then
    return jsonb_build_object('error', 'O pedido não atingiu o valor mínimo do restaurante.', 'status_code', 409);
  end if;

  if p_change_for is not null
     and (p_payment_method <> 'cash' or p_change_for < v_total or p_change_for > 100000) then
    return jsonb_build_object('error', 'O valor para troco precisa ser igual ou maior que o total.', 'status_code', 409);
  end if;

  insert into public.orders (
    request_id, access_token_hash, request_hash,
    restaurant_id, customer_name, customer_phone,
    fulfillment, address, notes, payment_method, change_for,
    items, subtotal, delivery_fee, total
  ) values (
    p_request_id, p_access_token_hash, p_request_hash,
    rest.id, v_name, v_phone,
    p_fulfillment, case when p_fulfillment = 'delivery' then v_address else null end,
    v_notes, p_payment_method, p_change_for,
    v_items, v_subtotal::integer, v_fee, v_total::integer
  )
  returning id, reference, subtotal, delivery_fee, total, status, payment_status
  into created_row;

  return jsonb_build_object(
    'id', created_row.id,
    'reference', created_row.reference,
    'subtotal', created_row.subtotal,
    'delivery_fee', created_row.delivery_fee,
    'total', created_row.total,
    'status', created_row.status,
    'payment_status', created_row.payment_status
  );
exception
  when unique_violation then
    return jsonb_build_object('error', 'Pedido em processamento. Tente novamente com os mesmos dados.', 'status_code', 409);
end;
$$;

create or replace function public.fooddf_submit_review(
  p_bucket_key text,
  p_order_reference text,
  p_phone text,
  p_service_rating integer,
  p_comment text,
  p_meal_ratings jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_ref text := upper(trim(coalesce(p_order_reference, '')));
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  order_digits text;
  ord public.orders;
  rev_row public.order_reviews;
  meal jsonb;
  m_pid text;
  m_name text;
  m_rating integer;
  normalized_meals jsonb := '[]'::jsonb;
begin
  if clean_ref !~ '^FD[0-9]{1,15}$' then
    return jsonb_build_object('error', 'Número do pedido inválido.', 'status_code', 400);
  end if;

  if p_service_rating is null or p_service_rating < 1 or p_service_rating > 5 then
    return jsonb_build_object('error', 'Selecione de 1 a 5 estrelas para avaliar o atendimento.', 'status_code', 400);
  end if;

  if length(digits) > 11 and left(digits, 2) = '55' then
    digits := substring(digits from 3);
  end if;

  -- O WhatsApp do pedido é obrigatório: sem ele qualquer pessoa avaliaria qualquer pedido.
  if length(digits) not between 10 and 11 then
    return jsonb_build_object('error', 'Informe o WhatsApp usado no pedido para avaliar.', 'status_code', 400);
  end if;

  if not public.fooddf_allow_request(p_bucket_key, 15) then
    return jsonb_build_object('error', 'Muitas tentativas. Aguarde um minuto e tente novamente.', 'status_code', 429);
  end if;

  -- Limite por pedido calculado no banco, independente do bucket enviado por quem chama.
  if not public.fooddf_allow_request(encode(extensions.digest('order-review:' || clean_ref, 'sha256'), 'hex'), 10) then
    return jsonb_build_object('error', 'Muitas tentativas. Aguarde um minuto e tente novamente.', 'status_code', 429);
  end if;

  select * into ord
    from public.orders o
   where o.reference = substring(clean_ref from 3)::bigint
     and o.deleted_at is null;

  if not found then
    return jsonb_build_object('error', 'Pedido não encontrado para avaliação.', 'status_code', 404);
  end if;

  order_digits := case
    when length(ord.customer_phone) > 11 and left(ord.customer_phone, 2) = '55' then substring(ord.customer_phone from 3)
    else ord.customer_phone
  end;

  if order_digits is distinct from digits then
    return jsonb_build_object('error', 'O WhatsApp informado não corresponde a este pedido.', 'status_code', 403);
  end if;

  if exists (
    select 1 from public.order_reviews r
     where r.order_reference = clean_ref or r.order_id = ord.id
  ) then
    return jsonb_build_object('error', 'Este pedido já foi avaliado. É permitida somente 1 avaliação por pedido gerado.', 'status_code', 409);
  end if;

  -- Só entram notas de refeições que fazem parte do pedido; o nome vem do próprio pedido.
  if jsonb_typeof(p_meal_ratings) = 'array' then
    for meal in select x.value from jsonb_array_elements(p_meal_ratings) as x(value)
    loop
      m_pid := left(trim(coalesce(meal->>'productId', '')), 120);
      m_rating := case
        when jsonb_typeof(meal->'rating') = 'number'
             and (meal->>'rating')::numeric = trunc((meal->>'rating')::numeric)
          then (meal->>'rating')::integer
        else 0
      end;
      select left(coalesce(i.value->>'name', ''), 120) into m_name
        from jsonb_array_elements(ord.items) as i(value)
       where i.value->>'productId' = m_pid
       limit 1;
      if m_pid <> '' and found and m_rating between 1 and 5
         and not exists (select 1 from jsonb_array_elements(normalized_meals) as n(value) where n.value->>'productId' = m_pid) then
        normalized_meals := normalized_meals || jsonb_build_array(
          jsonb_build_object('productId', m_pid, 'productName', m_name, 'rating', m_rating)
        );
      end if;
    end loop;
  end if;

  insert into public.order_reviews (
    order_reference,
    order_id,
    restaurant_id,
    rating,
    comment,
    customer_name,
    customer_phone,
    meal_ratings
  ) values (
    clean_ref,
    ord.id,
    ord.restaurant_id,
    p_service_rating,
    nullif(left(trim(coalesce(p_comment, '')), 500), ''),
    ord.customer_name,
    ord.customer_phone,
    normalized_meals
  )
  returning * into rev_row;

  for meal in select x.value from jsonb_array_elements(normalized_meals) as x(value)
  loop
    insert into public.product_reviews (
      order_review_id,
      order_reference,
      restaurant_id,
      product_id,
      product_name,
      rating
    ) values (
      rev_row.id,
      clean_ref,
      ord.restaurant_id,
      meal->>'productId',
      coalesce(meal->>'productName', ''),
      (meal->>'rating')::integer
    )
    on conflict (order_reference, product_id) do nothing;
  end loop;

  return jsonb_build_object(
    'id', rev_row.id,
    'orderReference', rev_row.order_reference,
    'restaurantId', rev_row.restaurant_id,
    'rating', rev_row.rating,
    'comment', rev_row.comment,
    'customerName', rev_row.customer_name,
    'mealRatings', rev_row.meal_ratings,
    'createdAt', rev_row.created_at
  );
exception
  when unique_violation then
    return jsonb_build_object('error', 'Este pedido já foi avaliado. É permitida somente 1 avaliação por pedido gerado.', 'status_code', 409);
end;
$$;

-- A1: avaliações públicas sem dados pessoais do cliente.
revoke all on table public.order_reviews from anon, authenticated;
grant select (id, order_reference, restaurant_id, rating, comment, meal_ratings, created_at)
  on public.order_reviews to anon, authenticated;

-- Escrita nas tabelas de avaliação só pelas funções do servidor.
revoke insert, update, delete, truncate, references, trigger on table public.product_reviews from anon, authenticated;
