-- Fotos e composição dos cinco produtos do cardápio demonstrativo.
-- Completa listas vazias. Em listas editadas, preenche apenas fotos ausentes.
with recipe(product_id, position, id, name, photo, price, required, included, maximum) as (
  values
    ('brasa-bacon', 1, 'ing-pao', 'Pão brioche', 'pao-brioche', 0, true, 1, 1),
    ('brasa-bacon', 2, 'ing-carne', 'Carne 180 g', 'carne-180g', 900, true, 1, 3),
    ('brasa-bacon', 3, 'ing-cheddar', 'Cheddar', 'cheddar', 300, false, 1, 3),
    ('brasa-bacon', 4, 'ing-bacon', 'Bacon', 'bacon', 400, false, 1, 4),
    ('brasa-bacon', 5, 'ing-cebola', 'Cebola caramelizada', 'cebola-caramelizada', 250, false, 1, 2),
    ('brasa-bacon', 6, 'ing-ovo', 'Ovo', 'ovo', 300, false, 0, 2),
    ('prato-da-casa', 1, 'ing-bife', 'Bife na brasa', 'bife', 0, true, 1, 1),
    ('prato-da-casa', 2, 'ing-arroz', 'Arroz branco', 'arroz', 0, true, 1, 1),
    ('prato-da-casa', 3, 'ing-feijao', 'Feijão', 'feijao', 0, true, 1, 1),
    ('prato-da-casa', 4, 'ing-salada', 'Salada', 'salada', 0, true, 1, 1),
    ('batata-crocante', 1, 'ing-batata', 'Batata frita', 'batata', 0, true, 1, 1),
    ('combo-brasa', 1, 'ing-burger', 'Brasa Bacon', 'brasa-bacon', 0, true, 1, 1),
    ('combo-brasa', 2, 'ing-batata', 'Batata frita', 'batata', 0, true, 1, 1),
    ('combo-brasa', 3, 'ing-refri', 'Refrigerante em lata', 'refrigerante', 0, true, 1, 1),
    ('refrigerante-lata', 1, 'ing-refri', 'Refrigerante em lata', 'refrigerante', 0, true, 1, 1)
), photos as (
  select *, '/images/ingredientes/' || photo || '.webp' as url from recipe
)
update public.products p
set ingredients = case when p.ingredients = '[]'::jsonb then (
  select jsonb_agg(jsonb_build_object(
    'id', id, 'name', name, 'image_url', url, 'price', price,
    'required', required, 'included', included, 'max', maximum
  ) order by position)
  from photos where product_id = p.id
) else (
  select jsonb_agg(case
    when f.url is not null and coalesce(i.value->>'image_url', '') = ''
      then i.value || jsonb_build_object('image_url', f.url)
    else i.value end order by i.pos)
  from jsonb_array_elements(p.ingredients) with ordinality as i(value, pos)
  left join photos f on f.product_id = p.id and f.id = i.value->>'id'
    and lower(f.name) = lower(i.value->>'name')
) end
where p.restaurant_id = 'brasa-burger'
  and p.id in (select product_id from photos);
