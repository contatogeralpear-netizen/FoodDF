-- Exclusão permanente de restaurante e de todos os seus dados vinculados.
create or replace function public.fooddf_delete_restaurant(rid text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta para excluir o restaurante.' using errcode = '42501';
  end if;

  if rid is null or trim(rid) = '' then
    raise exception 'Restaurante inválido.';
  end if;

  if not fooddf_private.can_manage(rid) then
    raise exception 'Você não tem permissão para excluir este restaurante.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.restaurants where id = rid) then
    raise exception 'Restaurante não encontrado.';
  end if;

  -- Remove avaliações (product_reviews -> order_reviews -> orders)
  if to_regclass('public.product_reviews') is not null then
    delete from public.product_reviews where restaurant_id = rid;
  end if;

  if to_regclass('public.order_reviews') is not null then
    delete from public.order_reviews where restaurant_id = rid;
  end if;

  -- Remove pedidos e histórico de status (order_status_events possui cascade)
  delete from public.orders where restaurant_id = rid;

  -- Remove mensagens de suporte e threads (mensagens possuem cascade)
  if to_regclass('fooddf_private.support_threads') is not null then
    delete from fooddf_private.support_threads where restaurant_id = rid;
  end if;

  -- Remove registros financeiros, solicitações e vínculos privados
  if to_regclass('fooddf_private.plan_payments') is not null then
    delete from fooddf_private.plan_payments where restaurant_id = rid;
  end if;

  if to_regclass('fooddf_private.service_plan_orders') is not null then
    delete from fooddf_private.service_plan_orders where restaurant_id = rid;
  end if;

  if to_regclass('fooddf_private.plan_assignments') is not null then
    delete from fooddf_private.plan_assignments where restaurant_id = rid;
  end if;

  if to_regclass('fooddf_private.restaurant_restrictions') is not null then
    delete from fooddf_private.restaurant_restrictions where restaurant_id = rid;
  end if;

  if to_regclass('fooddf_private.restaurant_members') is not null then
    delete from fooddf_private.restaurant_members where restaurant_id = rid;
  end if;

  -- Remove eventos, planos, categorias e produtos (também possuem cascade)
  delete from public.catalog_events where restaurant_id = rid;
  delete from public.restaurant_plans where restaurant_id = rid;
  delete from public.categories where restaurant_id = rid;
  delete from public.products where restaurant_id = rid;

  -- Remove definitivamente o restaurante do banco de dados
  delete from public.restaurants where id = rid;

  return true;
end;
$$;

revoke all on function public.fooddf_delete_restaurant(text) from public, anon;
grant execute on function public.fooddf_delete_restaurant(text) to authenticated;
