-- Atualiza apenas os produtos de demonstração e preserva fotos personalizadas.
update public.products p
set image_url = case
  when (p.image_url is null and p.image = '/images/pizzas/' || case when p.id = 'pizza-frango-catupiry' then 'frango-com-catupiry' else replace(p.id, 'pizza-', '') end || '.svg')
    or p.image_url = '/images/pizzas/' || replace(p.id, 'pizza-', '') || '.svg'
    or (p.id = 'pizza-frango-catupiry' and p.image_url = '/images/pizzas/frango-com-catupiry.svg')
  then '/images/pizzas/fotos/' || case when p.id = 'pizza-frango-catupiry' then 'frango-com-catupiry' else replace(p.id, 'pizza-', '') end || '.webp'
  else p.image_url end,
  ingredients = coalesce((
    select jsonb_agg(
      case when coalesce(item->>'image_url', '') = '' and item->>'id' in
        ('massa','molho','mussarela','tomate','azeitona','oregano','calabresa','cebola','frango','catupiry','milho','carne-seca','cebola-roxa','manjericao','parmesao','palmito','requeijao')
      then jsonb_set(item, '{image_url}', to_jsonb('/images/ingredientes/pizza/' || (item->>'id') || '.webp'::text))
      else item end order by ord)
    from jsonb_array_elements(p.ingredients) with ordinality as entries(item, ord)
  ), p.ingredients)
where p.restaurant_id = 'brasa-burger'
  and p.id in ('pizza-mussarela','pizza-calabresa','pizza-frango-catupiry','pizza-frango','pizza-carne-seca','pizza-marguerita','pizza-palmito-milho-requeijao')
  and jsonb_typeof(p.ingredients) = 'array';
