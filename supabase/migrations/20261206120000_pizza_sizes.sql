-- Pizzas: tamanhos P, M, G e GG com pedaços e preço por pedaço; meio a meio no mesmo tamanho.
-- Mudança só de acréscimo: produtos sem "pizza" (null) e pedidos antigos seguem iguais.
alter table public.products
  add column if not exists pizza jsonb;

alter table public.products
  drop constraint if exists products_pizza_is_object;
alter table public.products
  add constraint products_pizza_is_object
  check (pizza is null or (jsonb_typeof(pizza) = 'object' and jsonb_typeof(pizza->'sizes') = 'array' and jsonb_array_length(pizza->'sizes') between 1 and 4));

-- O cardápio fictício (Brasa Burger) não tem limite de itens.
create or replace function fooddf_private.restaurant_item_limit(rid text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_tier text;
  v_limit integer;
begin
  if rid = 'brasa-burger' then
    return null;
  end if;

  select plan, plan_tier, item_limit
    into v_plan, v_tier, v_limit
    from fooddf_private.plan_assignments
   where restaurant_id = rid;

  if v_tier = 'plano-ilimitado' or v_plan = 'pro' then
    return null;
  end if;

  if v_tier = 'plano-50-itens' then
    return 50;
  end if;

  if v_tier = 'plano-20-itens' then
    return 20;
  end if;

  if v_limit is not null then
    return v_limit;
  end if;

  return 10;
end;
$$;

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
  v_ing_choices jsonb;
  v_choice jsonb;
  v_ing jsonb;
  v_ings jsonb;
  v_ing_keys text[];
  v_ing_ids text[];
  v_ing_qty integer;
  v_ing_inc integer;
  v_ing_max integer;
  v_ing_min integer;
  v_ing_price bigint;
  v_ing_cost bigint;
  v_unit bigint;
  v_pizza_req jsonb;
  v_pizza_info jsonb;
  v_size text;
  v_size_label text;
  v_size_row jsonb;
  v_other record;
  v_other_size jsonb;
  v_half_with text;
  v_slices integer;
  v_item_name text;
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

    select p.id, p.name, p.price, p.promo_price, p.extras, p.ingredients, p.pizza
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

    -- Pizza: valor pelo tamanho (pedaços × preço do pedaço). Meio a meio: metade dos pedaços
    -- pelo preço de cada sabor, no mesmo tamanho, e sem alteração de ingredientes.
    v_pizza_req := req->'pizza';
    v_pizza_info := null;
    v_size := null;
    v_half_with := null;
    v_item_name := prod.name;
    if jsonb_typeof(prod.pizza) = 'object' then
      if jsonb_typeof(v_pizza_req) is distinct from 'object'
         or jsonb_typeof(v_pizza_req->'size') is distinct from 'string'
         or (v_pizza_req->>'size') not in ('P', 'M', 'G', 'GG') then
        return jsonb_build_object('error', 'Escolha o tamanho da pizza ' || prod.name || '.', 'status_code', 409);
      end if;
      v_size := v_pizza_req->>'size';
      v_size_label := case v_size when 'P' then 'Pequena' when 'M' then 'Média' when 'G' then 'Grande' else 'Gigante' end;

      select x.value into v_size_row
        from jsonb_array_elements(case when jsonb_typeof(prod.pizza->'sizes') = 'array' then prod.pizza->'sizes' else '[]'::jsonb end) as x(value)
       where x.value->>'id' = v_size
       limit 1;
      if not found
         or jsonb_typeof(v_size_row->'slices') is distinct from 'number'
         or jsonb_typeof(v_size_row->'slicePrice') is distinct from 'number'
         or (v_size_row->>'slices')::numeric <> trunc((v_size_row->>'slices')::numeric)
         or (v_size_row->>'slices')::numeric not between 2 and 16
         or mod((v_size_row->>'slices')::numeric, 2) <> 0
         or (v_size_row->>'slicePrice')::numeric <> trunc((v_size_row->>'slicePrice')::numeric)
         or (v_size_row->>'slicePrice')::numeric not between 1 and 50000 then
        return jsonb_build_object('error', 'Tamanho indisponível para ' || prod.name || '. Atualize o cardápio.', 'status_code', 409);
      end if;
      v_slices := (v_size_row->>'slices')::integer;

      if jsonb_typeof(v_pizza_req->'halfWith') = 'string' then
        v_half_with := v_pizza_req->>'halfWith';
        if v_half_with = prod.id
           or coalesce(prod.pizza->>'allowHalf', 'false') <> 'true'
           or (jsonb_typeof(req->'ingredients') = 'array' and jsonb_array_length(req->'ingredients') > 0) then
          return jsonb_build_object('error', 'Meio a meio indisponível para estes sabores. Atualize o cardápio.', 'status_code', 409);
        end if;

        select p.id, p.name, p.pizza into v_other
          from public.products p
         where p.id = v_half_with
           and p.restaurant_id = rest.id
           and p.active = true;
        if not found or jsonb_typeof(v_other.pizza) is distinct from 'object'
           or coalesce(v_other.pizza->>'allowHalf', 'false') <> 'true' then
          return jsonb_build_object('error', 'Meio a meio indisponível para estes sabores. Atualize o cardápio.', 'status_code', 409);
        end if;

        select x.value into v_other_size
          from jsonb_array_elements(case when jsonb_typeof(v_other.pizza->'sizes') = 'array' then v_other.pizza->'sizes' else '[]'::jsonb end) as x(value)
         where x.value->>'id' = v_size
         limit 1;
        if not found
           or jsonb_typeof(v_other_size->'slicePrice') is distinct from 'number'
           or (v_other_size->>'slicePrice')::numeric <> trunc((v_other_size->>'slicePrice')::numeric)
           or (v_other_size->>'slicePrice')::numeric not between 1 and 50000 then
          return jsonb_build_object('error', 'Meio a meio indisponível para estes sabores. Atualize o cardápio.', 'status_code', 409);
        end if;

        v_unit := (v_slices / 2) * (v_size_row->>'slicePrice')::bigint + (v_slices / 2) * (v_other_size->>'slicePrice')::bigint;
        v_item_name := 'Pizza meio a meio (' || v_size_label || ', ' || v_slices || ' pedaços): ½ ' || prod.name || ' + ½ ' || v_other.name;
        v_pizza_info := jsonb_build_object('size', v_size, 'halfWith', v_half_with);
      elsif v_pizza_req ? 'halfWith' and jsonb_typeof(v_pizza_req->'halfWith') <> 'null' then
        return jsonb_build_object('error', 'Meio a meio indisponível para estes sabores. Atualize o cardápio.', 'status_code', 409);
      else
        v_unit := v_slices * (v_size_row->>'slicePrice')::bigint;
        v_item_name := prod.name || ' (' || v_size_label || ', ' || v_slices || ' pedaços)';
        v_pizza_info := jsonb_build_object('size', v_size);
      end if;
    elsif jsonb_typeof(v_pizza_req) is not null and jsonb_typeof(v_pizza_req) <> 'null' then
      return jsonb_build_object('error', 'Um item do pedido não está disponível. Atualize o cardápio.', 'status_code', 409);
    else
      v_unit := coalesce(prod.promo_price, prod.price);
    end if;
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

    -- Ingredientes: só as quantidades diferentes da que já vem no produto.
    -- Cada unidade acima da inclusa soma o valor do ingrediente; obrigatório não pode ficar abaixo da inclusa.
    v_ing_choices := case when jsonb_typeof(req->'ingredients') = 'array' then req->'ingredients' else '[]'::jsonb end;
    if jsonb_array_length(v_ing_choices) > 30 then
      return jsonb_build_object('error', 'Ingrediente indisponível. Atualize o cardápio.', 'status_code', 409);
    end if;
    v_ings := '[]'::jsonb;
    v_ing_keys := '{}';
    v_ing_ids := '{}';
    for v_choice in select x.value from jsonb_array_elements(v_ing_choices) as x(value)
    loop
      if jsonb_typeof(v_choice) is distinct from 'object'
         or jsonb_typeof(v_choice->'id') is distinct from 'string'
         or jsonb_typeof(v_choice->'quantity') is distinct from 'number'
         or (v_choice->>'quantity')::numeric <> trunc((v_choice->>'quantity')::numeric)
         or (v_choice->>'quantity')::numeric not between 0 and 10
         or (v_choice->>'id') = any(v_ing_ids) then
        return jsonb_build_object('error', 'Ingrediente indisponível. Atualize o cardápio.', 'status_code', 409);
      end if;
      v_ing_ids := array_append(v_ing_ids, v_choice->>'id');
      v_ing_qty := (v_choice->>'quantity')::integer;

      select x.value into v_ing
        from jsonb_array_elements(case when jsonb_typeof(prod.ingredients) = 'array' then prod.ingredients else '[]'::jsonb end) as x(value)
       where x.value->>'id' = v_choice->>'id'
       limit 1;

      if not found
         or jsonb_typeof(v_ing->'price') is distinct from 'number'
         or (v_ing->>'price')::numeric < 0
         or (v_ing->>'price')::numeric <> trunc((v_ing->>'price')::numeric)
         or coalesce(jsonb_typeof(v_ing->'included'), 'number') <> 'number'
         or jsonb_typeof(v_ing->'max') is distinct from 'number' then
        return jsonb_build_object('error', 'Ingrediente indisponível. Atualize o cardápio.', 'status_code', 409);
      end if;

      v_ing_inc := coalesce((v_ing->>'included')::numeric, 1)::integer;
      v_ing_max := (v_ing->>'max')::numeric::integer;
      v_ing_price := (v_ing->>'price')::bigint;

      -- Obrigatório: não pode ficar abaixo do que já vem. (Variável separada: o IF do PL/pgSQL
      -- termina no primeiro THEN, então um CASE dentro da condição quebraria a função.)
      v_ing_min := case when coalesce((v_ing->>'required')::boolean, false) then v_ing_inc else 0 end;
      if v_ing_qty > v_ing_max or v_ing_qty < v_ing_min then
        return jsonb_build_object('error', 'Quantidade de ' || coalesce(v_ing->>'name', 'ingrediente') || ' indisponível.', 'status_code', 409);
      end if;

      if v_ing_qty <> v_ing_inc then
        v_ing_cost := greatest(0, v_ing_qty - v_ing_inc) * v_ing_price;
        v_unit := v_unit + v_ing_cost;
        v_ings := v_ings || jsonb_build_array(jsonb_build_object(
          'id', v_ing->>'id',
          'name', coalesce(v_ing->>'name', ''),
          'quantity', v_ing_qty,
          'included', v_ing_inc,
          'price', v_ing_price,
          'extraCost', v_ing_cost
        ));
        v_ing_keys := array_append(v_ing_keys, 'i:' || (v_ing->>'id') || '=' || v_ing_qty);
      end if;
    end loop;

    v_key := prod.id || '::' || coalesce((select string_agg(x.value, '::' order by x.value) from jsonb_array_elements_text(v_extra_ids) as x(value)), '')
      || '::' || coalesce((select string_agg(k, '::' order by k) from unnest(v_ing_keys) as k), '')
      || case when v_size is not null then '::p:' || v_size else '' end
      || case when v_half_with is not null then '::h:' || v_half_with else '' end;
    if v_key = any(v_seen) then
      return jsonb_build_object('error', 'Agrupe as quantidades do mesmo produto.', 'status_code', 400);
    end if;
    v_seen := array_append(v_seen, v_key);

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'productId', prod.id,
      'name', v_item_name,
      'quantity', v_qty,
      'extras', v_extras,
      'ingredients', v_ings,
      'unitPrice', v_unit,
      'total', v_unit * v_qty
    ) || case when v_pizza_info is null then '{}'::jsonb else jsonb_build_object('pizza', v_pizza_info) end);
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

revoke execute on function public.fooddf_place_order(text, uuid, text, text, text, text, text, text, text, text, text, integer, jsonb, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.fooddf_place_order(text, uuid, text, text, text, text, text, text, text, text, text, integer, jsonb, integer, integer, integer)
  to service_role;
