'use client';

import { useEffect, useMemo, useState } from 'react';
import { Lock, Minus, Plus, X } from 'lucide-react';
import { money, type Product } from '@/lib/domain';
import { ingredientKeyParts, ingredientMin, type IngredientChoice, type ProductIngredient } from '@/lib/ingredients';
import { FoodImage } from './food-image';

/** Popup "Adicionar Ingredientes": − tira, + coloca mais; o que passa do que já vem soma no valor. */
export function IngredientsModal({
  product,
  onClose,
  onAdd,
}: {
  product: Product;
  onClose: () => void;
  onAdd: (cartKey: string) => void;
}) {
  const ingredients = useMemo(() => product.ingredients || [], [product]);
  const [qty, setQty] = useState<Record<string, number>>(() =>
    Object.fromEntries(ingredients.map(i => [i.id, i.included]))
  );
  const [extras, setExtras] = useState<string[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const choices: IngredientChoice[] = ingredients
    .filter(i => (qty[i.id] ?? i.included) !== i.included)
    .map(i => ({ id: i.id, quantity: qty[i.id] }));
  const ingredientsExtra = ingredients.reduce(
    (sum, i) => sum + Math.max(0, (qty[i.id] ?? i.included) - i.included) * i.price,
    0
  );
  const extrasTotal = (product.extras || []).filter(e => extras.includes(e.id)).reduce((s, e) => s + e.price, 0);
  const unit = product.price + extrasTotal + ingredientsExtra;

  const change = (id: string, delta: number) =>
    setQty(old => {
      const ing = ingredients.find(i => i.id === id);
      if (!ing) return old;
      const current = old[id] ?? ing.included;
      const next = Math.min(ing.max, Math.max(ingredientMin(ing), current + delta));
      return { ...old, [id]: next };
    });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="modal ingredients-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ingredients-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <button className="modal-close icon-button" autoFocus aria-label="Fechar ingredientes" onClick={onClose}>
          <X />
        </button>
        <div className="ingredients-modal-head">
          <FoodImage kind={product.image} label={product.name} />
          <div>
            <h2 id="ingredients-modal-title">{product.name}</h2>
            <p>Use − para tirar e + para colocar mais. O valor extra aparece ao lado.</p>
          </div>
        </div>

        <h3>Ingredientes</h3>
        <IngredientRows ingredients={ingredients} qty={qty} onChange={change} />

        {(product.extras || []).length > 0 && (
          <>
            <h3>Adicionais</h3>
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
            {ingredientsExtra > 0 ? (
              <>
                {money(product.price + extrasTotal)} <b>+ {money(ingredientsExtra)}</b> em ingredientes
              </>
            ) : (
              'Sem custo extra'
            )}
          </span>
        </div>
        <button
          className="button primary wide"
          onClick={() => onAdd([product.id, ...extras.slice().sort(), ...ingredientKeyParts(choices)].join('::'))}
        >
          Adicionar ao pedido · {money(unit)}
        </button>
      </section>
    </div>
  );
}

/** Lista de ingredientes com − e + (usada também na montagem da pizza). */
export function IngredientRows({
  ingredients,
  qty,
  onChange,
}: {
  ingredients: ProductIngredient[];
  qty: Record<string, number>;
  onChange: (id: string, delta: number) => void;
}) {
  return (
    <ul className="ingredient-rows">
      {ingredients.map(ing => {
        const q = qty[ing.id] ?? ing.included;
        const min = ingredientMin(ing);
        const extraUnits = Math.max(0, q - ing.included);
        return (
          <li key={ing.id} className={`ingredient-row ${q === 0 && ing.included > 0 ? 'is-removed' : ''}`}>
            <span className="ingredient-thumb">
              {ing.image_url ? <img src={ing.image_url} alt="" loading="lazy" /> : <span aria-hidden="true">{ing.name.slice(0, 1).toUpperCase()}</span>}
            </span>
            <span className="ingredient-info">
              <strong>{ing.name}</strong>
              <small>
                {ing.required && (
                  <span className="ingredient-required">
                    <Lock size={11} /> Obrigatório ·{' '}
                  </span>
                )}
                {ing.included > 0 ? `Já vem ${ing.included}` : 'Opcional'}
                {ing.price > 0 ? ` · ${money(ing.price)} cada extra` : ' · extra sem custo'}
              </small>
            </span>
            <span className="ingredient-price" aria-live="polite">
              {extraUnits > 0 ? (
                <b>+ {money(extraUnits * ing.price)}</b>
              ) : q === 0 && ing.included > 0 ? (
                <em>Sem</em>
              ) : q < ing.included ? (
                <em>Menos</em>
              ) : null}
            </span>
            <span className="quantity compact ingredient-qty">
              <button
                type="button"
                disabled={q <= min}
                aria-label={`Tirar ${ing.name}`}
                title={ing.required && q <= min ? 'Ingrediente obrigatório' : `Tirar ${ing.name}`}
                onClick={() => onChange(ing.id, -1)}
              >
                <Minus size={15} />
              </button>
              <span aria-label={`${q} ${ing.name}`}>{q}</span>
              <button
                type="button"
                disabled={q >= ing.max}
                aria-label={`Colocar mais ${ing.name}`}
                onClick={() => onChange(ing.id, 1)}
              >
                <Plus size={15} />
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
