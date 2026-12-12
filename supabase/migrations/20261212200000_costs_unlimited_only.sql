-- Custos e margem de lucro (e o Financeiro que depende deles) são exclusivos do plano "Cadastro ilimitado".
-- Restaurantes sem o plano não leem nem gravam custos, mesmo chamando a API direto.
drop policy if exists product_costs_manage on public.product_costs;
create policy product_costs_manage on public.product_costs for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)) and (select public.fooddf_has_unlimited_plan(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)) and (select public.fooddf_has_unlimited_plan(restaurant_id)));

drop policy if exists ingredient_costs_manage on public.ingredient_costs;
create policy ingredient_costs_manage on public.ingredient_costs for all to authenticated
  using ((select fooddf_private.can_manage(restaurant_id)) and (select public.fooddf_has_unlimited_plan(restaurant_id)))
  with check ((select fooddf_private.can_manage(restaurant_id)) and (select public.fooddf_has_unlimited_plan(restaurant_id)));
