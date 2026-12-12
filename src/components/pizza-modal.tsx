'use client';

import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { money, type Product } from '@/lib/domain';
import { ingredientKeyParts, ingredientMin, type IngredientChoice } from '@/lib/ingredients';
import { pizzaKeyParts, pricePizza, sizeLabel, wholePrice, type PizzaSizeId } from '@/lib/pizza';
import { FoodImage } from './food-image';
import { IngredientRows } from './ingredients-modal';

/** Monta a pizza: tamanho, inteira ou meio a meio (mesmo tamanho) e, na inteira, os ingredientes. */
export function PizzaModal({
  product,
  products,
  onClose,
  onAdd,
}: {
  product: Product;
  products: Product[];
  onClose: () => void;
  onAdd: (cartKey: string) => void;
}) {
  const pizza = product.pizza!;
  const [size, setSize] = useState<PizzaSizeId>(pizza.sizes[Math.min(pizza.sizes.length - 1, 1)]?.id ?? pizza.sizes[0].id);
  const [half, setHalf] = useState(false);
  const [otherId, setOtherId] = useState('');
  const ingredients = useMemo(() => product.ingredients || [], [product]);
  const [qty, setQty] = useState<Record<string, number>>(() => Object.fromEntries(ingredients.map(i => [i.id, i.included])));
  const [extras, setExtras] = useState<string[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Sabores que podem ser a outra metade: pizzas com meio a meio e com o mesmo tamanho.
  const flavors = pizza.allowHalf
    ? products.filter(p => p.id !== product.id && p.pizza?.allowHalf && p.pizza.sizes.some(s => s.id === size))
    : [];
  const other = half ? flavors.find(p => p.id === otherId) || null : null;
  const priced = (() => {
    try {
      return pricePizza(product, { size, ...(other ? { halfWith: other.id } : {}) }, other);
    } catch {
      return null;
    }
  })();

  const choices: IngredientChoice[] = half
    ? []
    : ingredients.filter(i => (qty[i.id] ?? i.included) !== i.included).map(i => ({ id: i.id, quantity: qty[i.id] }));
  const ingredientsExtra = half ? 0 : ingredients.reduce((s, i) => s + Math.max(0, (qty[i.id] ?? i.included) - i.included) * i.price, 0);
  const extrasTotal = (product.extras || []).filter(e => extras.includes(e.id)).reduce((s, e) => s + e.price, 0);
  const total = (priced?.price ?? 0) + extrasTotal + ingredientsExtra;
  const ready = Boolean(priced) && (!half || Boolean(other));

  const change = (id: string, delta: number) =>
    setQty(old => {
      const ing = ingredients.find(i => i.id === id);
      if (!ing) return old;
      const next = Math.min(ing.max, Math.max(ingredientMin(ing), (old[id] ?? ing.included) + delta));
      return { ...old, [id]: next };
    });

  const add = () => {
    if (!ready) return;
    onAdd(
      [product.id, ...pizzaKeyParts({ size, ...(other ? { halfWith: other.id } : {}) }), ...extras.slice().sort(), ...ingredientKeyParts(choices)].join('::')
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal ingredients-modal pizza-modal" role="dialog" aria-modal="true" aria-labelledby="pizza-modal-title" onClick={e => e.stopPropagation()}>
        <button className="modal-close icon-button" autoFocus aria-label="Fechar montagem da pizza" onClick={onClose}>
          <X />
        </button>
        <div className="ingredients-modal-head">
          <FoodImage kind={product.image} label={product.name} />
          <div>
            <h2 id="pizza-modal-title">Pizza {product.name}</h2>
            <p>Escolha o tamanho e se quer a pizza inteira ou meio a meio.</p>
          </div>
        </div>

        <h3>Tamanho</h3>
        <div className="pizza-sizes" role="radiogroup" aria-label="Tamanho da pizza">
          {pizza.sizes.map(s => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={size === s.id}
              className={`pizza-size ${size === s.id ? 'selected' : ''}`}
              onClick={() => setSize(s.id)}
            >
              <b>{s.id}</b>
              <span>{sizeLabel(s.id)}</span>
              <small>{s.slices} pedaços</small>
              <strong>{money(wholePrice(s))}</strong>
              {s.gift && <small>Brinde: {s.gift}</small>}
            </button>
          ))}
        </div>

        {pizza.allowHalf && (
          <>
            <h3>Como você quer?</h3>
            <div className="pizza-mode" role="radiogroup" aria-label="Pizza inteira ou meio a meio">
              <button type="button" role="radio" aria-checked={!half} className={!half ? 'selected' : ''} onClick={() => setHalf(false)}>
                <span className="pizza-mode-icon is-whole" aria-hidden="true" />
                Pizza inteira
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={half}
                className={half ? 'selected' : ''}
                disabled={!flavors.length}
                onClick={() => setHalf(true)}
              >
                <span className="pizza-mode-icon is-half" aria-hidden="true" />
                Meio a meio
              </button>
            </div>
          </>
        )}

        {half && (
          <>
            <h3>Outra metade ({sizeLabel(size)})</h3>
            <ul className="pizza-flavors">
              {flavors.map(f => {
                let price = 0;
                try {
                  price = pricePizza(product, { size, halfWith: f.id }, f).price;
                } catch {
                  /* sabor sem o tamanho */
                }
                return (
                  <li key={f.id}>
                    <label className={`pizza-flavor ${otherId === f.id ? 'selected' : ''}`}>
                      <input type="radio" name="pizza-half" checked={otherId === f.id} onChange={() => setOtherId(f.id)} />
                      <span>
                        <strong>½ {f.name}</strong>
                        <small>{f.description}</small>
                      </span>
                      <b>{money(price)}</b>
                    </label>
                  </li>
                );
              })}
            </ul>
            <p className="pizza-note">Metade dos pedaços de cada sabor. O valor soma o preço do pedaço de cada metade.</p>
          </>
        )}

        {!half && ingredients.length > 0 && (
          <>
            <h3>Ingredientes</h3>
            <IngredientRows ingredients={ingredients} qty={qty} onChange={change} />
          </>
        )}

        {(product.extras || []).length > 0 && (
          <>
            <h3>Bordas recheadas</h3>
            {product.extras!.map(extra => (
              <label className="extra-choice" key={extra.id}>
                <input
                  type="checkbox"
                  checked={extras.includes(extra.id)}
                  onChange={e => setExtras(old => (e.target.checked ? [...old, extra.id] : old.filter(id => id !== extra.id)))}
                />
                <span>{extra.name}</span>
                <strong>+ {money(extra.price)}</strong>
              </label>
            ))}
          </>
        )}

        <div className="ingredients-modal-total">
          <span>
            {priced ? (
              <>
                {half && other ? `½ ${product.name} + ½ ${other.name}` : `Pizza inteira ${product.name}`} · {sizeLabel(size)}, {pizza.sizes.find(s => s.id === size)?.slices} pedaços
                {ingredientsExtra > 0 && <b> + {money(ingredientsExtra)} em ingredientes</b>}
              </>
            ) : (
              'Escolha o tamanho'
            )}
          </span>
        </div>
        <button className="button primary wide" disabled={!ready} onClick={add}>
          {half && !other ? 'Escolha a outra metade' : `Adicionar ao pedido · ${money(total)}`}
        </button>
      </section>
    </div>
  );
}
