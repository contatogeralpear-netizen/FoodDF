-- Endurecimento de segurança (auditoria de 30/11/2026), itens B1, B3 e M5.

-- B1: funções SECURITY DEFINER que exigem login deixam de ser executáveis por anon/PUBLIC.
-- (Elas já recusavam anon internamente; isto é defesa em profundidade.)
revoke execute on function public.fooddf_master_list_banners() from public, anon;
revoke execute on function public.fooddf_master_list_service_plan_orders() from public, anon;
revoke execute on function public.fooddf_master_remove_service_plan_order(uuid) from public, anon;
revoke execute on function public.fooddf_master_save_service_plan_order(uuid, text, text, text, text, text, text, date, date, text) from public, anon;
revoke execute on function public.fooddf_master_save_vitrine(text, jsonb) from public, anon;
revoke execute on function public.fooddf_master_set_services_plans(text, text, text) from public, anon;
revoke execute on function public.fooddf_remove_order(text, uuid) from public, anon;
revoke execute on function public.fooddf_set_order_status(text, uuid, text, text) from public, anon;
revoke execute on function public.fooddf_update_order(text, uuid, text, text, text, text, text, text, text, text, jsonb, integer, integer, integer) from public, anon;
grant execute on function public.fooddf_master_list_banners() to authenticated, service_role;
grant execute on function public.fooddf_master_list_service_plan_orders() to authenticated, service_role;
grant execute on function public.fooddf_master_remove_service_plan_order(uuid) to authenticated, service_role;
grant execute on function public.fooddf_master_save_service_plan_order(uuid, text, text, text, text, text, text, date, date, text) to authenticated, service_role;
grant execute on function public.fooddf_master_save_vitrine(text, jsonb) to authenticated, service_role;
grant execute on function public.fooddf_master_set_services_plans(text, text, text) to authenticated, service_role;
grant execute on function public.fooddf_remove_order(text, uuid) to authenticated, service_role;
grant execute on function public.fooddf_set_order_status(text, uuid, text, text) to authenticated, service_role;
grant execute on function public.fooddf_update_order(text, uuid, text, text, text, text, text, text, text, text, jsonb, integer, integer, integer) to authenticated, service_role;

-- M5: o rastreio público também limita tentativas por telefone (não só por número do pedido),
-- impedindo percorrer as referências sequenciais de um telefone conhecido.
create or replace function public.fooddf_track_order(order_number text, phone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ref text := upper(trim(coalesce(order_number, '')));
  digits text := regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g');
  ord public.orders;
  result jsonb;
  bucket text;
begin
  if ref !~ '^FD[0-9]{1,15}$' or length(digits) not between 10 and 13 then return null; end if;
  if length(digits) > 11 and left(digits, 2) = '55' then digits := substring(digits from 3); end if;
  bucket := encode(extensions.digest('order-tracking:' || ref, 'sha256'), 'hex');
  if not public.fooddf_allow_request(bucket, 60) then
    raise exception 'Muitas tentativas. Tente novamente em um minuto.';
  end if;
  bucket := encode(extensions.digest('order-tracking-phone:' || digits, 'sha256'), 'hex');
  if not public.fooddf_allow_request(bucket, 20) then
    raise exception 'Muitas tentativas. Tente novamente em um minuto.';
  end if;
  select * into ord
    from public.orders o
   where o.reference = substring(ref from 3)::bigint
     and o.deleted_at is null
     and (case when length(o.customer_phone) > 11 and left(o.customer_phone, 2) = '55' then substring(o.customer_phone from 3) else o.customer_phone end) = digits;
  if not found then return null; end if;
  select jsonb_build_object(
    'reference', 'FD' || ord.reference,
    'restaurant', r.name,
    'restaurant_id', ord.restaurant_id,
    'restaurant_slug', r.slug,
    'status', ord.status,
    'fulfillment', ord.fulfillment,
    'created_at', ord.created_at,
    'items', ord.items,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.created_at) order by e.created_at)
      from fooddf_private.order_status_events e
      where e.order_id = ord.id
    ), '[]'::jsonb),
    'review', (
      select jsonb_build_object(
        'rating', rv.rating,
        'comment', rv.comment,
        'mealRatings', rv.meal_ratings,
        'createdAt', rv.created_at
      )
      from public.order_reviews rv
      where rv.order_reference = 'FD' || ord.reference
         or rv.order_id = ord.id
      limit 1
    )
  ) into result
  from public.restaurants r
  where r.id = ord.restaurant_id;
  return result;
end;
$$;

-- B3: links e imagens só com https, caminho do próprio site ou âncora (#). Bloqueia javascript:, data:,
-- http: e URLs "//host" usadas em phishing; a rota de OG só busca logos do Storage do projeto.
alter table public.restaurants
  add constraint restaurants_banner_link_safe check (banner_link = '' or banner_link ~ '^(https://|#|/([^/]|$))'),
  add constraint restaurants_logo_url_safe check (logo_url is null or logo_url = '' or logo_url ~ '^(https://|/([^/]|$))'),
  add constraint restaurants_cover_url_safe check (cover_url is null or cover_url = '' or cover_url ~ '^(https://|/([^/]|$))'),
  add constraint restaurants_banner_image_url_safe check (banner_image_url is null or banner_image_url = '' or banner_image_url ~ '^(https://|/([^/]|$))');
alter table public.platform_banners
  add constraint platform_banners_link_url_safe check (link_url = '' or link_url ~ '^(https://|#|/([^/]|$))'),
  add constraint platform_banners_image_url_safe check (image_url = '' or image_url ~ '^(https://|/([^/]|$))');
alter table public.products
  add constraint products_image_url_safe check (image_url is null or image_url = '' or image_url ~ '^(https://|/([^/]|$))');
