'use client';
import Image from 'next/image';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock3,
  Copy,
  ArrowRight,
  Crown,
  CreditCard,
  Eye,
  EyeOff,
  Flame,
  Info,
  Lock,
  Link2,
  LoaderCircle,
  MapPin,
  Menu,
  MessageCircle,
  Plus,
  QrCode,
  Share2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Sun,
  Trash2,
  UserX,
  Truck,
  X,
  Pizza,
  Calculator,
} from 'lucide-react';
import { formatContactPhone, type AdminProduct, type AdminRestaurant, type Category, type Hours } from '@/lib/admin';
import { hasEnabledHours, isOpenNowByHours, money, RESTAURANT_CATEGORIES, restaurantBannerKind, restaurantCoverKind, restaurantLogoKind, states } from '@/lib/domain';
import { getCitiesForState } from '@/lib/locations';
import { FoodImage } from '../food-image';
import { FacebookIcon, InstagramIcon, TikTokIcon } from '../social-card';
import { COSTS_LOCK, PremiumLock, SOCIAL_LOCK } from './premium-lock';
import { socialUrl } from '@/lib/reservations';
import {
  clampMoney,
  COST_LIMITS,
  emptyCosting,
  ingredientCost,
  pct,
  productCost,
  realMargin,
  suggestedPrice,
  type IngredientCosts,
  type ProductCosting,
} from '@/lib/costing';
import { PromoHeroBanner } from '../promo-banner';
import { Field, ImageUpload, IngredientImageUpload, MoneyField, Toggle } from './controls';
import { INGREDIENT_LIMITS, newIngredient, type ProductIngredient } from '@/lib/ingredients';
import { ingredientCatalog, ingredientNameKey } from '@/lib/ingredient-catalog';
import { newPizza, PIZZA_GIFTS, PIZZA_LIMITS, PIZZA_SIZES, pizzaGift, pizzaFromPrice, wholePrice, type PizzaConfig, type PizzaSize, type PizzaSizeId } from '@/lib/pizza';

export function BannerEditor({
  value: r,
  products,
  onChange,
  save,
  busy,
  isNew = false,
}: {
  value: AdminRestaurant;
  products: AdminProduct[];
  onChange: React.Dispatch<React.SetStateAction<AdminRestaurant | null>>;
  save: () => void;
  busy: boolean;
  isNew?: boolean;
}) {
  const [selectedMealId, setSelectedMealId] = useState('');
  const [copied, setCopied] = useState(false);

  const update = (key: keyof AdminRestaurant, value: unknown) =>
    onChange(current => (current?.id === r.id ? { ...current, [key]: value } : current));

  function handleSelectMealForBanner(productId: string) {
    setSelectedMealId(productId);
    const meal = products.find(p => p.id === productId);
    if (!meal) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fooddf.vercel.app';
    const mealUrl = `${origin}/restaurantes/${encodeURIComponent(r.slug || 'restaurante')}#refeicao-${meal.id}`;
    onChange(current =>
      current?.id === r.id
        ? {
            ...current,
            banner_enabled: true,
            banner_title: meal.name.slice(0, 80),
            banner_info: (meal.description || '').slice(0, 45),
            banner_price_from: meal.promo_price ? meal.price : current.banner_price_from ?? meal.price,
            banner_price_to: meal.promo_price ?? meal.price,
            banner_image_url: current.banner_image_url || meal.image_url || null,
            banner_link: mealUrl,
          }
        : current
    );
  }

  const infoLen = (r.banner_info || '').length;

  return (
    <form
      id="banner-form"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
      className="admin-banner-editor-stack"
    >
      <section className="admin-card">
        <div className="admin-toggle-title bordered">
          <Sparkles size={23} color="#ff5900" />
          <div>
            <h3>Exibir Banner Promocional no topo do cardápio</h3>
            <small className="admin-muted">
              Destaque um prato ou oferta especial no topo da página do seu restaurante igual ao layout oficial.
            </small>
          </div>
          <Toggle
            label="Ativar banner promocional"
            checked={Boolean(r.banner_enabled)}
            onChange={v => update('banner_enabled', v)}
          />
        </div>

        {/* INSTRUÇÕES TÉCNICAS DO BANNER EM WEBP E HD */}
        <div className="admin-banner-specs-box">
          <h4>Especificações recomendadas para melhor visualização</h4>
          <ul>
            <li>
              <strong>Tamanho recomendado:</strong> <code>1600 × 520 px</code> (ou <code>1920 × 624 px</code> em Full HD)
            </li>
            <li>
              <strong>Escala / Proporção:</strong> <code>25:8</code> panorâmica horizontal (aprox. <code>3:1</code> — posicione a refeição no lado direito da foto para harmonizar com a curva de texto à esquerda)
            </li>
            <li>
              <strong>Formato recomendado:</strong> <strong>WebP (<code>.webp</code>)</strong> para carregamento ultrarrápido (arquivos PNG/JPG enviados aqui são convertidos automaticamente para WebP em HD)
            </li>
            <li>
              <strong>Qualidade de imagem:</strong> <strong>HD (Alta Definição)</strong> bem iluminada e nítida, até 5 MB
            </li>
          </ul>
        </div>

        <fieldset disabled={isNew} style={{ border: 0, padding: 0, margin: '16px 0' }}>
          <ImageUpload
            value={r.banner_image_url || null}
            onChange={v => update('banner_image_url', v)}
            label="Enviar imagem do banner (WebP HD)"
            kind="banner"
            restaurantId={r.id}
          />
        </fieldset>
        {isNew && <p className="admin-tip">Salve o cadastro inicial da loja primeiro para enviar a imagem do banner.</p>}

        {products.length > 0 && (
          <Field
            label="Preencher a partir de uma refeição cadastrada (opcional)"
            hint="Selecionar uma refeição preenche automaticamente Título, Informações, valores e o Link direto da refeição."
          >
            <select value={selectedMealId} onChange={e => handleSelectMealForBanner(e.target.value)}>
              <option value="">Escolher refeição do cardápio…</option>
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} — {money(p.promo_price ?? p.price)}
                </option>
              ))}
            </select>
          </Field>
        )}

        <div className="admin-fields two">
          <Field label="Título">
            <input
              maxLength={80}
              placeholder="Ex.: Prato da casa"
              value={r.banner_title || ''}
              onChange={e => update('banner_title', e.target.value)}
            />
          </Field>

          <Field
            label={`Informações (${infoLen}/45 caracteres)`}
            hint="Resumo curto dos ingredientes ou acompanhamento (máximo de 45 caracteres)."
          >
            <input
              maxLength={45}
              placeholder="Ex.: Bife na brasa, arroz, feijão e salada."
              value={r.banner_info || ''}
              onChange={e => update('banner_info', e.target.value.slice(0, 45))}
            />
          </Field>
        </div>

        <div className="admin-fields two">
          <MoneyField
            label="De (R$)"
            optional
            value={r.banner_price_from ?? null}
            onChange={v => update('banner_price_from', v)}
          />
          <MoneyField
            label="Por (R$)"
            optional
            value={r.banner_price_to ?? null}
            onChange={v => update('banner_price_to', v)}
          />
        </div>

        <Field
          label="Link da refeição"
          hint="Ao clicar no banner, o cliente será levado diretamente para esta refeição no cardápio."
        >
          <div className="admin-banner-link-row">
            <input
              type="text"
              maxLength={500}
              placeholder={`https://fooddf.vercel.app/restaurantes/${r.slug || 'seu-restaurante'}#refeicao-id`}
              value={r.banner_link || ''}
              onChange={e => update('banner_link', e.target.value)}
            />
            {r.banner_link && (
              <button
                type="button"
                className="button outline small"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(r.banner_link || '');
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  } catch {}
                }}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            )}
          </div>
        </Field>

        <button disabled={busy} className="button primary admin-mobile-save" type="submit">
          {busy ? 'Salvando…' : 'Salvar banner promocional'}
        </button>
      </section>

      {/* PRÉVIA EM TEMPO REAL EXATAMENTE IGUAL AO LAYOUT DA PÁGINA DO RESTAURANTE */}
      <section className="admin-card">
        <div className="admin-section-title">
          <h2>
            <Smartphone size={20} /> Prévia ao vivo do Banner no Cardápio
          </h2>
          <span className="admin-tag">{r.banner_enabled ? 'Visível no cardápio' : 'Desativado'}</span>
        </div>
        <PromoHeroBanner
          title={r.banner_title || 'Prato da casa'}
          info={r.banner_info || 'Bife na brasa, arroz, feijão e salada.'}
          priceFrom={r.banner_price_from ?? 2990}
          priceTo={r.banner_price_to ?? 2490}
          image={r.banner_image_url}
          fallbackCover={r.cover_url}
          restaurantId={r.id}
          link={r.banner_link}
          preview
        />
        <p className="admin-tip" style={{ marginTop: '14px' }}>
          <Info size={17} /> Após preencher Título, Informações, De e Por, clique em <strong>Salvar</strong> para exibir exatamente assim na página pública do restaurante.
        </p>
      </section>
    </form>
  );
}

export function RestaurantEditor({
  value: r,
  products = [],
  onChange,
  save,
  busy,
  isNew,
  onDelete,
  deleting = false,
  onDeleteAccount,
  accountEmail = '',
  unlimited = false,
  onUpgrade = () => {},
}: {
  value: AdminRestaurant;
  products?: AdminProduct[];
  onChange: React.Dispatch<React.SetStateAction<AdminRestaurant | null>>;
  save: () => void;
  busy: boolean;
  isNew: boolean;
  onDelete?: () => Promise<void> | void;
  deleting?: boolean;
  onDeleteAccount?: () => Promise<boolean> | boolean;
  accountEmail?: string;
  unlimited?: boolean;
  onUpgrade?: () => void;
}) {
  const [tab, setTab] = useState('Dados da loja');
  const [cepBusy, setCepBusy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmDeleteChecked, setConfirmDeleteChecked] = useState(false);
  const [accountDeleteOpen, setAccountDeleteOpen] = useState(false);
  const [accountDeleteChecked, setAccountDeleteChecked] = useState(false);
  const [accountDeleteWord, setAccountDeleteWord] = useState('');
  const accountDeleteReady = accountDeleteChecked && accountDeleteWord.trim().toUpperCase() === 'EXCLUIR';
  const update = (key: keyof AdminRestaurant, value: unknown) =>
    onChange(current => (current?.id === r.id ? { ...current, [key]: value } : current));
  const editorCities = getCitiesForState(r.state);
  const scheduleEnabled = hasEnabledHours(r.opening_hours);
  const previewIsOpen = isOpenNowByHours(r.opening_hours, r.is_open);

  function updateOpeningHours(nextHours: Hours[]) {
    const autoOpen = isOpenNowByHours(nextHours, r.is_open);
    onChange(current =>
      current?.id === r.id ? { ...current, opening_hours: nextHours, is_open: autoOpen } : current
    );
  }

  async function handleEditorCep(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    const formatted = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    update('postal_code', formatted);
    if (digits.length === 8) {
      setCepBusy(true);
      try {
        const res = await fetch(`/api/cep?cep=${digits}`);
        if (!res.ok) return;
        const data = await res.json();
        const streetAndNeighborhood = [data.street, data.neighborhood].filter(Boolean).join(', ');
        onChange(current =>
          current?.id === r.id
            ? {
                ...current,
                postal_code: formatted,
                state: data.uf || current.state,
                city: data.city || current.city,
                neighborhood: '',
                address: streetAndNeighborhood || current.address,
                complement: current.complement || data.complement || '',
              }
            : current
        );
      } catch {
      } finally {
        setCepBusy(false);
      }
    }
  }

  return (
    <>
      <div className="admin-tabs">
        {['Dados da loja', 'Banner promocional', 'Endereço', 'Horários', 'Redes sociais'].map(t => (
          <button key={t} type="button" className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>
            {t}
            {t === 'Redes sociais' && !unlimited && <Crown size={13} className="admin-tab-crown" aria-label="Plano Ilimitado" />}
          </button>
        ))}
      </div>

      {tab === 'Redes sociais' ? (
        unlimited ? (
          <SocialEditor value={r} onChange={onChange} save={save} busy={busy} isNew={isNew} />
        ) : (
          <PremiumLock {...SOCIAL_LOCK} onUpgrade={onUpgrade} />
        )
      ) : tab === 'Banner promocional' ? (
        <BannerEditor
          value={r}
          products={products}
          onChange={onChange}
          save={save}
          busy={busy}
          isNew={isNew}
        />
      ) : (
        <form
          id="restaurant-form"
          onSubmit={e => {
            e.preventDefault();
            save();
          }}
          className="admin-editor-grid"
        >
          <section className="admin-card">
            <h2>
              {tab === 'Dados da loja'
                ? 'Informações da loja'
                : tab === 'Endereço'
                  ? 'Onde seu restaurante fica?'
                  : 'Horários de funcionamento'}
            </h2>
            {tab === 'Dados da loja' ? (
              <>
                <fieldset disabled={isNew} className="admin-brand-uploads" style={{ border: 0, padding: 0 }}>
                  <ImageUpload
                    value={r.logo_url}
                    onChange={v => update('logo_url', v)}
                    label="Alterar logo"
                    kind="logo"
                    restaurantId={r.id}
                  />
                  <ImageUpload
                    value={r.cover_url}
                    onChange={v => update('cover_url', v)}
                    label="Alterar capa"
                    kind="hero"
                    restaurantId={r.id}
                  />
                </fieldset>
                {isNew && <p className="admin-tip">Salve o cadastro para enviar logo e capa.</p>}
                <div className="admin-fields two">
                  <Field label="Nome do restaurante">
                    <input
                      required
                      minLength={2}
                      maxLength={120}
                      value={r.name}
                      onChange={e => update('name', e.target.value)}
                      placeholder="Ex.: Brasa Burger"
                    />
                  </Field>
                  <Field label="Categoria">
                    <select value={r.cuisine} onChange={e => update('cuisine', e.target.value)}>
                      {(r.cuisine && !RESTAURANT_CATEGORIES.includes(r.cuisine as (typeof RESTAURANT_CATEGORIES)[number])
                        ? [r.cuisine, ...RESTAURANT_CATEGORIES]
                        : [...RESTAURANT_CATEGORIES]
                      ).map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="WhatsApp para pedidos">
                    <input
                      required
                      type="tel"
                      placeholder="(61) 99999-0000"
                      value={formatContactPhone(r.whatsapp || '')}
                      onChange={e => update('whatsapp', formatContactPhone(e.target.value))}
                    />
                  </Field>
                  <Field label="Telefone de contato">
                    <input
                      type="tel"
                      value={formatContactPhone(r.contact_phone)}
                      onChange={e => update('contact_phone', formatContactPhone(e.target.value))}
                    />
                  </Field>
                </div>
                <Field label="Descrição do restaurante">
                  <textarea
                    maxLength={1000}
                    rows={3}
                    value={r.description}
                    onChange={e => update('description', e.target.value)}
                    placeholder="Conte o que torna seu restaurante especial."
                  />
                </Field>
                <Field
                  label="Endereço do seu cardápio"
                  hint="Use letras minúsculas, números e hífens. Compartilhe o link após publicar."
                >
                  <div className="admin-slug">
                    <span>fooddf.vercel.app/restaurantes/</span>
                    <input
                      required
                      pattern="[a-z0-9-]+"
                      value={r.slug}
                      onChange={e => update('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    />
                  </div>
                </Field>
                <div className="admin-fields two">
                  <Field label="Visibilidade">
                    <select value={r.status} onChange={e => update('status', e.target.value)}>
                      <option value="draft">Rascunho — apenas no painel</option>
                      <option value="published">Publicado no FOODDF</option>
                    </select>
                  </Field>
                  <Field label="Tipo de estabelecimento">
                    <select
                      value={r.is_demo ? 'demo' : 'real'}
                      onChange={e => update('is_demo', e.target.value === 'demo')}
                    >
                      <option value="demo">Demonstração (pedido fictício)</option>
                      <option value="real">Restaurante real</option>
                    </select>
                  </Field>
                </div>
                <p className="admin-tip">
                  <Info size={16} />
                  Novos restaurantes começam como rascunho. Para publicar, complete também endereço e WhatsApp.
                </p>
              </>
            ) : tab === 'Endereço' ? (
              <>
                <div className="admin-fields three">
                  <Field label="CEP">
                    <div className="auth-cep-box">
                      <input
                        value={r.postal_code}
                        maxLength={9}
                        inputMode="numeric"
                        placeholder="70300-000"
                        onChange={e => void handleEditorCep(e.target.value)}
                      />
                      {cepBusy && (
                        <LoaderCircle
                          size={15}
                          className="admin-spin auth-cep-spinner"
                          aria-label="Consultando CEP"
                        />
                      )}
                    </div>
                  </Field>
                  <Field label="Estado">
                    <select
                      value={r.state}
                      onChange={e => {
                        const uf = e.target.value;
                        const list = getCitiesForState(uf);
                        onChange(current =>
                          current?.id === r.id
                            ? { ...current, state: uf, city: uf === 'DF' ? 'Brasília' : list[0] || '' }
                            : current
                        );
                      }}
                    >
                      {states.map(([uf, n]) => (
                        <option key={uf} value={uf}>
                          {n} ({uf})
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Cidade">
                    <select
                      required
                      value={editorCities.includes(r.city) ? r.city : r.city || editorCities[0] || ''}
                      onChange={e => update('city', e.target.value)}
                    >
                      {r.city && !editorCities.includes(r.city) && <option value={r.city}>{r.city}</option>}
                      {editorCities.map(c => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Endereço completo">
                  <input
                    value={r.address}
                    maxLength={300}
                    placeholder="Rua, quadra, bloco e número"
                    onChange={e => update('address', e.target.value)}
                  />
                </Field>
                <Field label="Complemento">
                  <input
                    maxLength={100}
                    value={r.complement}
                    placeholder="Loja, sala ou referência"
                    onChange={e => update('complement', e.target.value)}
                  />
                </Field>
                <div className="admin-tip">
                  <MapPin size={20} />
                  Ao digitar o CEP, o estado, a cidade e o logradouro são preenchidos automaticamente.
                </div>
              </>
            ) : (
              <>
                <p className="admin-muted">
                  Quando um ou mais dias estão habilitados abaixo, o perfil do restaurante muda automaticamente entre{' '}
                  <strong>Aberto</strong> e <strong>Fechado</strong> de acordo com o horário atual.
                </p>
                {scheduleEnabled && (
                  <div className={`admin-schedule-live-pill ${previewIsOpen ? 'is-open' : 'is-closed'}`}>
                    <Clock3 size={17} />
                    <span>
                      Status automático pelo horário atual:{' '}
                      <strong>{previewIsOpen ? 'Aberto agora' : 'Fechado no momento'}</strong>
                    </span>
                  </div>
                )}
                <div className="admin-hours">
                  {r.opening_hours.map((h, i) => (
                    <div key={h.day}>
                      <Toggle
                        label={`Abre ${h.day}`}
                        checked={h.enabled}
                        onChange={v =>
                          updateOpeningHours(
                            r.opening_hours.map((day, j) => (j === i ? { ...day, enabled: v } : day))
                          )
                        }
                      />
                      <strong>{h.day}</strong>
                      <input
                        aria-label={`Abertura ${h.day}`}
                        type="time"
                        disabled={!h.enabled}
                        value={h.open}
                        onChange={e =>
                          updateOpeningHours(
                            r.opening_hours.map((day, j) => (j === i ? { ...day, open: e.target.value } : day))
                          )
                        }
                      />
                      <span>até</span>
                      <input
                        aria-label={`Fechamento ${h.day}`}
                        type="time"
                        disabled={!h.enabled}
                        value={h.close}
                        onChange={e =>
                          updateOpeningHours(
                            r.opening_hours.map((day, j) => (j === i ? { ...day, close: e.target.value } : day))
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="admin-tip">
                  <Info size={18} />
                  Quando o fechamento for antes da abertura, o período termina no dia seguinte.
                </div>
              </>
            )}
            <button disabled={busy} className="button primary admin-mobile-save" type="submit">
              {busy ? 'Salvando…' : 'Salvar alterações'}
            </button>
          </section>
          <div className="admin-editor-side">
            <aside className="admin-card admin-preview">
              <div className="admin-preview-head">
                <h2>
                  <Smartphone size={21} />
                  Prévia no aplicativo
                </h2>
                <span className="admin-preview-ratio-badge">9:16</span>
              </div>
              <div className="admin-phone">
                <div className="admin-phone-bezel-top" aria-hidden="true">
                  <span>20:45</span>
                  <i className="admin-phone-island" />
                  <b>5G</b>
                </div>
                <header className="admin-phone-appbar" aria-hidden="true">
                  <Image
                    src="/images/home/fooddf-logo-hd.webp"
                    alt="FOODDF"
                    width={78}
                    height={21}
                    quality={75}
                    className="admin-phone-brand-img"
                  />
                  <div className="admin-phone-appbar-actions">
                    <span className="admin-phone-circle-btn">
                      <Sun size={10} />
                    </span>
                    <span className="admin-phone-bag-icon">
                      <ShoppingBag size={11} />
                    </span>
                    <span className="admin-phone-menu-pill">
                      <Menu size={10} />
                      Menu
                    </span>
                  </div>
                </header>
                <div className="admin-phone-regionbar" aria-hidden="true">
                  <span>
                    <MapPin size={9} />
                    Região: <strong>{`${r.city || 'Brasília'} · ${r.state || 'DF'}`}</strong>
                  </span>
                  <em>Alterar ⌄</em>
                </div>
                <div className="admin-phone-screen-body">
                  <div className="admin-phone-store-top">
                    <div className="admin-phone-logo-box">
                      <FoodImage kind={restaurantLogoKind(r.logo_url, r.id)} label="Logo do restaurante" />
                    </div>
                    <div className="admin-phone-store-info">
                      <h3>{r.name || 'Seu restaurante'}</h3>
                      <div className="admin-phone-top-meta">
                        <span className="admin-phone-kind-pill">
                          {r.is_demo ? 'Cardápio demonstrativo' : r.cuisine || 'Cardápio digital'}
                        </span>
                        <span className={`admin-status ${previewIsOpen ? 'green' : 'is-closed'}`}>
                          <i />
                          {previewIsOpen ? 'Aberto' : 'Fechado'}
                        </span>
                      </div>
                      <div className="admin-phone-city">
                        <MapPin size={10} />
                        <span>{`${r.city || 'Brasília'} · ${r.state || 'DF'}`}</span>
                      </div>
                      <div className="admin-phone-cta-stack">
                        <span className="admin-phone-share-pill">
                          <Share2 size={9} />
                          Compartilhar
                        </span>
                        <span className="admin-phone-fav-pill">
                          <Star size={9} fill="currentColor" />
                          Favoritar {r.name || 'Restaurante'}
                        </span>
                      </div>
                      <p className="admin-phone-fav-hint">
                        <Sparkles size={9} />
                        <span>
                          Gostou do cardápio? Clique em <strong>Favoritar</strong> para encontrar{' '}
                          <strong>{r.name || 'seu restaurante'}</strong> primeiro no Google!
                        </span>
                      </p>
                    </div>
                  </div>

                  {r.banner_enabled && r.banner_title ? (
                    <div className="admin-phone-promo">
                      <div className="admin-phone-promo-photo">
                        <FoodImage
                          kind={restaurantBannerKind(r.banner_image_url, r.cover_url, r.id)}
                          label={r.banner_title}
                        />
                      </div>
                      <div className="admin-phone-promo-copy">
                        <div className="admin-phone-promo-kicker">
                          <em>Promoção</em>
                          <svg width="13" height="12" viewBox="0 0 28 26" fill="none" aria-hidden="true">
                            <line x1="5" y1="14" x2="9" y2="3" stroke="#ff6b1a" strokeWidth="3.2" strokeLinecap="round" />
                            <line x1="12" y1="18" x2="21" y2="9" stroke="#ff6b1a" strokeWidth="3.2" strokeLinecap="round" />
                            <line x1="15" y1="23" x2="25" y2="20" stroke="#ff6b1a" strokeWidth="3.2" strokeLinecap="round" />
                          </svg>
                        </div>
                        <h4>{r.banner_title}</h4>
                        {r.banner_info && <p>{r.banner_info.slice(0, 45)}</p>}
                        {(typeof r.banner_price_from === 'number' || typeof r.banner_price_to === 'number') && (
                          <div className="admin-phone-promo-prices">
                            {typeof r.banner_price_from === 'number' && r.banner_price_from > 0 && (
                              <del>De {money(r.banner_price_from)}</del>
                            )}
                            {typeof r.banner_price_to === 'number' && r.banner_price_to > 0 && (
                              <strong>Por {money(r.banner_price_to)}</strong>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="admin-phone-hero">
                      <div className="admin-phone-hero-photo">
                        <FoodImage kind={restaurantCoverKind(r.cover_url, r.id)} label="Capa do restaurante" />
                      </div>
                      <div className="admin-phone-hero-copy">
                        <span>FOME DE COISA BOA?</span>
                        <h4>{r.is_demo ? 'Feito na brasa. Do seu jeito.' : 'Seu próximo favorito.'}</h4>
                        <p>{r.description || 'Sua descrição aparecerá aqui.'}</p>
                      </div>
                    </div>
                  )}

                  <a
                    className="admin-phone-bottom-bar"
                    href={isNew ? '#' : `/restaurantes/${encodeURIComponent(r.slug)}`}
                    target={isNew ? undefined : '_blank'}
                    onClick={e => {
                      if (isNew) e.preventDefault();
                    }}
                    rel="noreferrer"
                  >
                    <span className="admin-phone-bottom-left">
                      <ShoppingBag size={13} />
                      <span>Ver cardápio</span>
                    </span>
                    <strong>
                      <Store size={12} />
                      Abrir
                    </strong>
                  </a>
                </div>
              </div>
              <p className="admin-tip">
                <Info size={17} />
                As alterações aparecem para os clientes depois de salvar.
              </p>
            </aside>

            {!isNew && onDelete && (
              <section className="admin-card admin-danger-zone" aria-labelledby="delete-restaurant-heading">
                <div className="admin-danger-head">
                  <span className="admin-danger-icon" aria-hidden="true">
                    <AlertTriangle size={19} />
                  </span>
                  <div>
                    <h3 id="delete-restaurant-heading">Excluir restaurante</h3>
                    <p>Apaga definitivamente este restaurante do banco de dados.</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="admin-danger-btn"
                  disabled={busy || deleting}
                  onClick={() => {
                    setConfirmDeleteChecked(false);
                    setConfirmDeleteOpen(true);
                  }}
                >
                  <Trash2 size={16} />
                  Excluir restaurante permanentemente
                </button>
              </section>
            )}

            {onDeleteAccount && (
              <section className="admin-card admin-danger-zone admin-account-delete" aria-labelledby="delete-account-heading">
                <div className="admin-danger-head">
                  <span className="admin-danger-icon" aria-hidden="true">
                    <UserX size={19} />
                  </span>
                  <div>
                    <h3 id="delete-account-heading">Excluir minha conta</h3>
                    <p>
                      Apaga definitivamente a sua conta{accountEmail ? <> (<strong>{accountEmail}</strong>)</> : null}
                      {isNew ? '' : ', o seu restaurante e todos os dados dele'} do banco de dados. Depois disso, você volta para a tela de login.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="admin-danger-btn"
                  disabled={busy || deleting}
                  onClick={() => {
                    setAccountDeleteChecked(false);
                    setAccountDeleteWord('');
                    setAccountDeleteOpen(true);
                  }}
                >
                  <UserX size={16} />
                  Excluir minha conta permanentemente
                </button>
              </section>
            )}
          </div>
        </form>
      )}
      {confirmDeleteOpen && (
        <div
          className="admin-modal-backdrop"
          onClick={() => {
            if (!busy && !deleting) setConfirmDeleteOpen(false);
          }}
        >
          <section
            className="admin-modal admin-danger-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              className="admin-modal-close"
              aria-label="Fechar janela"
              disabled={busy || deleting}
              onClick={() => setConfirmDeleteOpen(false)}
            >
              <X size={21} />
            </button>
            <div className="admin-danger-modal-badge" aria-hidden="true">
              <AlertTriangle size={30} />
            </div>
            <h2 id="confirm-delete-title">Excluir restaurante permanentemente?</h2>
            <div className="admin-danger-warning" role="alert">
              <strong>Atenção: tudo será apagado permanentemente e será impossível recuperar.</strong>
              <p>
                Ao confirmar a exclusão de <strong>{r.name || 'este restaurante'}</strong>, serão removidos de forma
                definitiva do banco de dados: dados do estabelecimento, logotipo, capa, banner, categorias, produtos do
                cardápio, pedidos, avaliações, imagens e mensagens de suporte.
              </p>
            </div>
            <label className="admin-danger-check">
              <input
                type="checkbox"
                checked={confirmDeleteChecked}
                disabled={busy || deleting}
                onChange={e => setConfirmDeleteChecked(e.target.checked)}
              />
              <span>Confirmo que entendo que tudo será apagado e que é impossível recuperar.</span>
            </label>
            <div className="admin-danger-modal-actions">
              <button
                type="button"
                className="button outline"
                disabled={busy || deleting}
                onClick={() => setConfirmDeleteOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="admin-danger-btn"
                disabled={!confirmDeleteChecked || busy || deleting}
                onClick={async () => {
                  if (!onDelete) return;
                  await onDelete();
                  setConfirmDeleteOpen(false);
                }}
              >
                <Trash2 size={16} />
                {deleting ? 'Excluindo…' : 'Sim, excluir permanentemente'}
              </button>
            </div>
          </section>
        </div>
      )}
      {accountDeleteOpen && (
        <div
          className="admin-modal-backdrop"
          onClick={() => {
            if (!busy && !deleting) setAccountDeleteOpen(false);
          }}
        >
          <section
            className="admin-modal admin-danger-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-account-delete-title"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              className="admin-modal-close"
              aria-label="Fechar janela"
              disabled={busy || deleting}
              onClick={() => setAccountDeleteOpen(false)}
            >
              <X size={21} />
            </button>
            <div className="admin-danger-modal-badge" aria-hidden="true">
              <UserX size={30} />
            </div>
            <h2 id="confirm-account-delete-title">Excluir sua conta permanentemente?</h2>
            <div className="admin-danger-warning" role="alert">
              <strong>Atenção: a conta será apagada permanentemente e será impossível recuperar.</strong>
              <p>
                Serão removidos de forma definitiva do banco de dados: o seu login
                {accountEmail ? <> (<strong>{accountEmail}</strong>)</> : null}
                {isNew
                  ? '.'
                  : <>, o restaurante <strong>{r.name || 'cadastrado'}</strong> e tudo ligado a ele: cardápio, pedidos, reservas, avaliações, conversas do WhatsApp, imagens e mensagens de suporte.</>}
                {' '}Para usar o FOODDF de novo, será preciso criar uma conta nova.
              </p>
            </div>
            <label className="admin-danger-check">
              <input
                type="checkbox"
                checked={accountDeleteChecked}
                disabled={busy || deleting}
                onChange={e => setAccountDeleteChecked(e.target.checked)}
              />
              <span>Confirmo que entendo que a conta e todos os dados serão apagados e que é impossível recuperar.</span>
            </label>
            <label className="field admin-account-delete-word">
              <span>
                Digite <strong>EXCLUIR</strong> para confirmar
              </span>
              <input
                value={accountDeleteWord}
                disabled={busy || deleting}
                autoComplete="off"
                spellCheck={false}
                placeholder="EXCLUIR"
                onChange={e => setAccountDeleteWord(e.target.value)}
              />
            </label>
            <div className="admin-danger-modal-actions">
              <button
                type="button"
                className="button outline"
                disabled={busy || deleting}
                onClick={() => setAccountDeleteOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="admin-danger-btn"
                disabled={!accountDeleteReady || busy || deleting}
                onClick={async () => {
                  if (!onDeleteAccount || !accountDeleteReady) return;
                  const ok = await onDeleteAccount();
                  if (!ok) setAccountDeleteOpen(false);
                }}
              >
                <UserX size={16} />
                {deleting ? 'Excluindo…' : 'Sim, excluir minha conta'}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export function ProductEditor({
  value: p,
  products,
  restaurantSlug = '',
  onChange,
  categories,
  save,
  busy,
  costing = emptyCosting(),
  onCostingChange = () => {},
  ingCosts = {},
  onIngCostChange = () => {},
  unlimited = false,
  onUpgrade = () => {},
}: {
  value: AdminProduct;
  products: AdminProduct[];
  restaurantSlug?: string;
  onChange: React.Dispatch<React.SetStateAction<AdminProduct | null>>;
  categories: Category[];
  save: () => void;
  busy: boolean;
  costing?: ProductCosting;
  onCostingChange?: (c: ProductCosting) => void;
  ingCosts?: IngredientCosts;
  onIngCostChange?: (nameKey: string, cost: number) => void;
  unlimited?: boolean;
  onUpgrade?: () => void;
}) {
  const [linkCopied, setLinkCopied] = useState(false);
  const update = (key: keyof AdminProduct, value: unknown) =>
    onChange(current => (current?.id === p.id ? { ...current, [key]: value } : current));

  const mealDirectLink =
    restaurantSlug && p.id
      ? `${typeof window !== 'undefined' ? window.location.origin : 'https://fooddf.vercel.app'}/restaurantes/${encodeURIComponent(restaurantSlug)}#refeicao-${p.id}`
      : '';

  const ingredients = p.ingredients || [];
  const catalog = useMemo(() => ingredientCatalog(products, p.restaurant_id), [products, p.restaurant_id]);
  const selectedNames = new Set(ingredients.map(item => ingredientNameKey(item.name)));
  const availableIngredients = catalog.filter(item => !selectedNames.has(ingredientNameKey(item.name)));
  const setIngredient = (index: number, patch: Partial<ProductIngredient>) =>
    update(
      'ingredients',
      ingredients.map((item, j) => {
        if (j !== index) return item;
        const next = { ...item, ...patch };
        // O máximo nunca fica abaixo do que já vem no produto.
        if (next.max < Math.max(1, next.included)) next.max = Math.max(1, next.included);
        return next;
      })
    );

  // Pizza: o preço do produto passa a ser o menor valor inteiro ("a partir de"), calculado pelos tamanhos.
  const pizza = p.pizza || null;
  const setPizza = (next: PizzaConfig | null) =>
    onChange(current => {
      if (current?.id !== p.id) return current;
      const valid = next?.sizes.filter(s => s.slicePrice > 0) || [];
      return {
        ...current,
        pizza: next,
        ...(next ? { promo_price: null, price: valid.length ? pizzaFromPrice({ ...next, sizes: valid }) : 0 } : {}),
      };
    });
  const setPizzaSize = (id: PizzaSizeId, patch: Partial<Omit<PizzaSize, 'id'>> | null) => {
    if (!pizza) return;
    const def = PIZZA_SIZES.find(s => s.id === id)!;
    const current = pizza.sizes.find(s => s.id === id);
    const others = pizza.sizes.filter(s => s.id !== id);
    const sizes =
      patch === null
        ? others
        : [...others, { id, slices: def.slices, slicePrice: 0, ...current, ...patch }];
    setPizza({ ...pizza, sizes: PIZZA_SIZES.flatMap(d => sizes.filter(s => s.id === d.id)) });
  };

  return (
    <form
      id="product-form"
      className="admin-editor-grid"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      <section className="admin-card">
        <div className="admin-product-upload">
          <ImageUpload
            value={p.image_url}
            label="Trocar imagem"
            onChange={v => update('image_url', v)}
            restaurantId={p.restaurant_id}
            kind={p.image}
          />
          <div>
            <h3>Foto do produto</h3>
            <p className="admin-muted">
              Prefira imagens em WebP ou PNG/JPG em HD (1280 × 720 px · 16:9), com o prato centralizado e uma pequena margem em volta, para não cortar nos cards do cardápio.
            </p>
            <Field label="Imagem de exemplo">
              <select value={p.image} onChange={e => update('image', e.target.value)}>
                <option value="none">Sem imagem</option>
                <option value="burger">Hambúrguer</option>
                <option value="meal">Refeição</option>
                <option value="fries">Batatas</option>
                <option value="combo">Combo</option>
                <option value="drink">Bebida</option>
              </select>
            </Field>
          </div>
        </div>
        <div className="admin-fields two">
          <Field label="Nome do produto">
            <input
              required
              minLength={2}
              maxLength={120}
              value={p.name}
              onChange={e => update('name', e.target.value)}
              placeholder="Ex.: Brasa Bacon"
            />
          </Field>
          <Field label="Categoria">
            <select required value={p.category} onChange={e => update('category', e.target.value)}>
              <option value="">Selecione</option>
              {categories.map(c => (
                <option key={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Descrição e ingredientes">
          <textarea
            rows={3}
            maxLength={1000}
            value={p.description}
            onChange={e => update('description', e.target.value)}
            placeholder="Conte o que vem no prato."
          />
        </Field>
        <div className="admin-switch-row admin-pizza-switch">
          <label>
            <Toggle label="Este produto é uma pizza" checked={Boolean(pizza)} onChange={v => setPizza(v ? newPizza() : null)} />
            <Pizza size={15} color="#ff5900" /> Este produto é uma pizza (tamanhos P, M, G e GG)
          </label>
        </div>
        {pizza && (
          <div className="admin-pizza" aria-label="Tamanhos da pizza">
            <p className="admin-muted">
              Marque os tamanhos que você vende, a quantidade de pedaços e o preço de cada pedaço. O cliente vê o valor da pizza inteira.
            </p>
            {PIZZA_SIZES.map(def => {
              const size = pizza.sizes.find(s => s.id === def.id);
              return (
                <div key={def.id} className={`admin-pizza-size ${size ? '' : 'is-off'}`}>
                  <label className="admin-pizza-check">
                    <input
                      type="checkbox"
                      checked={Boolean(size)}
                      onChange={e => setPizzaSize(def.id, e.target.checked ? {} : null)}
                    />
                    <b>{def.id}</b> {def.label}
                    {def.id === 'GG' && <small> (opcional)</small>}
                  </label>
                  {size && (
                    <>
                      <Field label="Pedaços">
                        <select value={size.slices} onChange={e => setPizzaSize(def.id, { slices: Number(e.target.value) })}>
                          {Array.from({ length: (PIZZA_LIMITS.maxSlices - PIZZA_LIMITS.minSlices) / 2 + 1 }, (_, k) => PIZZA_LIMITS.minSlices + k * 2).map(n => (
                            <option key={n} value={n}>
                              {n} pedaços
                            </option>
                          ))}
                        </select>
                      </Field>
                      <MoneyField label="Preço do pedaço (R$)" value={size.slicePrice} onChange={v => setPizzaSize(def.id, { slicePrice: v || 0 })} />
                      <div className="admin-pizza-whole">
                        <small>Pizza inteira</small>
                        <strong>{money(wholePrice(size))}</strong>
                      </div>
                      <div className="admin-pizza-gift">
                        <Field label={`Brinde da pizza ${def.id}`}>
                          <select value={size.gift ?? ''} onChange={e => setPizzaSize(def.id, { gift: pizzaGift(e.target.value) })}>
                            <option value="">Sem brinde</option>
                            {PIZZA_GIFTS.map(gift => <option key={gift}>{gift}</option>)}
                          </select>
                        </Field>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
            <label className="admin-pizza-half">
              <Toggle label="Aceita meio a meio" checked={pizza.allowHalf} onChange={v => setPizza({ ...pizza, allowHalf: v })} />
              <span>
                <strong>Aceita meio a meio</strong>
                <small>
                  O cliente escolhe outro sabor que também aceite meio a meio, no mesmo tamanho. Valor: metade dos pedaços pelo preço de cada sabor.
                  {' '}O brinde é o da pizza escolhida primeiro.
                </small>
              </span>
            </label>
          </div>
        )}
        <div className={`admin-fields ${pizza ? 'three' : 'two'}`}>
          {pizza && (
            <div className="admin-pizza-from">
              <small>Preço exibido</small>
              <strong>A partir de {money(p.price)}</strong>
            </div>
          )}
          {!pizza && <MoneyField
            label="Preço promocional (R$)"
            optional
            value={p.promo_price}
            onChange={v => {
              onChange(current =>
                current?.id === p.id
                  ? { ...current, promo_price: v, is_promo: v !== null ? true : current.is_promo }
                  : current
              );
            }}
          />}
          <Field label="Serve">
            <select value={p.serves} onChange={e => update('serves', Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 8, 10].map(n => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'pessoa' : 'pessoas'}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="admin-switch-row">
          <label>
            <Toggle label="Disponível no cardápio" checked={p.active} onChange={v => update('active', v)} />
            Disponível no cardápio
          </label>
          <label>
            <Toggle
              label="Exibir com card Promoção"
              checked={Boolean(p.is_promo)}
              onChange={v => update('is_promo', v)}
            />
            <Flame size={15} color="#ff5900" /> Exibir card Promoção
          </label>
          <label>
            <Toggle label="Destacar produto" checked={p.featured} onChange={v => update('featured', v)} />
            Destacar produto
          </label>
        </div>

        {mealDirectLink && (
          <div className="admin-meal-link-box">
            <span>
              <Link2 size={15} /> <strong>Link direto desta refeição</strong> (para usar no Banner ou WhatsApp):
            </span>
            <div>
              <input readOnly value={mealDirectLink} />
              <button
                type="button"
                className="button outline small"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(mealDirectLink);
                    setLinkCopied(true);
                    setTimeout(() => setLinkCopied(false), 2500);
                  } catch {}
                }}
              >
                {linkCopied ? <Check size={14} /> : <Copy size={14} />}
                {linkCopied ? 'Copiado!' : 'Copiar link'}
              </button>
            </div>
          </div>
        )}

        <CostCard
          product={p}
          costing={costing}
          onCostingChange={onCostingChange}
          ingCosts={ingCosts}
          onPrice={v => update('price', v)}
          locked={!unlimited}
          onUpgrade={onUpgrade}
        />

        {Boolean(p.pizza) && (<>
        <div className="admin-divider" />
        <div className="admin-section-title">
          <h2>Bordas recheadas</h2>
          <button
            type="button"
            className="button outline small"
            disabled={p.extras.length >= 20}
            onClick={() => update('extras', [...p.extras, { id: crypto.randomUUID(), name: '', price: 0 }])}
          >
            <Plus size={16} />
            Adicionar borda
          </button>
        </div>
        <div className="admin-extras">
          {p.extras.map((x, i) => (
            <div key={x.id}>
              <input
                aria-label={`Nome da borda ${i + 1}`}
                value={x.name}
                maxLength={80}
                placeholder="Ex.: Borda recheada de Catupiry"
                onChange={e =>
                  update(
                    'extras',
                    p.extras.map((v, j) => (i === j ? { ...v, name: e.target.value } : v))
                  )
                }
              />
              <MoneyField
                label={`Valor da borda ${i + 1}`}
                value={x.price}
                onChange={v =>
                  update(
                    'extras',
                    p.extras.map((item, j) => (i === j ? { ...item, price: v || 0 } : item))
                  )
                }
              />
              <button
                type="button"
                className="icon-button"
                aria-label={`Remover borda ${i + 1}`}
                onClick={() => update('extras', p.extras.filter((_, j) => i !== j))}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>
        {!p.extras.length && (
          <p className="admin-empty-small">Nenhuma borda cadastrada. Inclua as bordas recheadas que o cliente pode escolher na pizza.</p>
        )}
        </>)}
        <button className="button primary admin-mobile-save" disabled={busy} type="submit">
          Salvar produto
        </button>
      </section>
      <section className="admin-card admin-ingredients" aria-labelledby="admin-ingredients-title">
        <div className="admin-section-title">
          <h2 id="admin-ingredients-title">Ingredientes</h2>
          <button
            type="button"
            className="button outline small"
            disabled={ingredients.length >= INGREDIENT_LIMITS.maxIngredients}
            onClick={() => update('ingredients', [...ingredients, newIngredient()])}
          >
            <Plus size={16} />
            Criar ingrediente
          </button>
        </div>
        <p className="admin-muted admin-ingredients-help">
          O cliente vê o botão <strong>Adicionar Ingredientes</strong> e usa <strong>−</strong> para tirar e{' '}
          <strong>+</strong> para colocar mais. Cada unidade acima da que já vem no produto soma o valor ao item. Foto
          quadrada (1:1), salva em WebP.
        </p>
        <div className="admin-ingredient-list">
          <Field label="Adicionar ingrediente do catálogo">
            <select
              value=""
              disabled={!availableIngredients.length || ingredients.length >= INGREDIENT_LIMITS.maxIngredients}
              onChange={event => {
                const option = availableIngredients.find(item => item.name === event.target.value);
                if (option) update('ingredients', [...ingredients, { ...newIngredient(), ...option }]);
              }}
            >
              <option value="">Selecione um ingrediente</option>
              {availableIngredients.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
          </Field>
          {ingredients.map((ing, i) => (
            <div className="admin-ingredient" key={ing.id}>
              <IngredientImageUpload
                value={ing.image_url}
                name={ing.name}
                restaurantId={p.restaurant_id}
                onChange={v => setIngredient(i, { image_url: v })}
              />
              <div className="admin-ingredient-fields">
                <div className="admin-ingredient-top">
                  <input
                    aria-label={`Nome do ingrediente ${i + 1}`}
                    value={ing.name}
                    maxLength={60}
                    placeholder="Ex.: Bacon"
                    onChange={e => setIngredient(i, { name: e.target.value })}
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remover ingrediente ${ing.name || i + 1}`}
                    onClick={() => update('ingredients', ingredients.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="admin-ingredient-grid">
                  <MoneyField
                    label="Valor de cada extra (R$)"
                    value={ing.price}
                    onChange={v => setIngredient(i, { price: v || 0 })}
                  />
                  <Field label="Já vem no produto">
                    <select
                      value={ing.included}
                      onChange={e => setIngredient(i, { included: Number(e.target.value) })}
                    >
                      {[0, 1, 2, 3, 4, 5].map(n => (
                        <option key={n} value={n}>
                          {n === 0 ? 'Não vem (só se pedir)' : `${n} ${n === 1 ? 'unidade' : 'unidades'}`}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Máximo por item">
                    <select value={ing.max} onChange={e => setIngredient(i, { max: Number(e.target.value) })}>
                      {Array.from({ length: INGREDIENT_LIMITS.maxQuantity }, (_, k) => k + 1)
                        .filter(n => n >= Math.max(1, ing.included))
                        .map(n => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                    </select>
                  </Field>
                </div>
                {unlimited && <div className="admin-ingredient-cost">
                  <MoneyField
                    label="Seu custo por unidade (R$)"
                    value={ingredientCost(ingCosts, ing.name) || null}
                    optional
                    onChange={v => ing.name.trim() && onIngCostChange(ingredientNameKey(ing.name), clampMoney(v || 0))}
                  />
                  <small>
                    {ing.name.trim()
                      ? 'Quanto você paga por 1 unidade. Vale para todos os produtos com este ingrediente. Opcional.'
                      : 'Dê um nome ao ingrediente para informar o custo.'}
                  </small>
                </div>}
                <label className="admin-ingredient-required">
                  <Toggle
                    label={`Ingrediente obrigatório: ${ing.name || i + 1}`}
                    checked={ing.required}
                    onChange={v => setIngredient(i, { required: v })}
                  />
                  <Lock size={13} />
                  Obrigatório{' '}
                  <small>{ing.required ? '(o cliente não pode tirar)' : '(o cliente pode tirar)'}</small>
                </label>
              </div>
            </div>
          ))}
        </div>
        {!ingredients.length && (
          <p className="admin-empty-small">
            Nenhum ingrediente. Cadastre, por exemplo, pão, carne, queijo e bacon para o cliente montar do jeito dele.
          </p>
        )}
      </section>
    </form>
  );
}

export function PaymentsEditor({
  value: r,
  onChange,
  save,
  busy,
}: {
  value: AdminRestaurant;
  onChange: (r: AdminRestaurant) => void;
  save: () => void;
  busy: boolean;
}) {
  const [area, setArea] = useState('');
  const [customArea, setCustomArea] = useState('');
  const [showPixKey, setShowPixKey] = useState(false);
  const citiesList = useMemo(() => getCitiesForState(r.state || 'DF'), [r.state]);
  const update = (key: keyof AdminRestaurant, value: unknown) => onChange({ ...r, [key]: value });
  const payment = (id: string, on: boolean) =>
    update('payment_methods', on ? [...new Set([...r.payment_methods, id])] : r.payment_methods.filter(p => p !== id));
  return (
    <form
      id="payments-form"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      <div className="admin-two-cards">
        <section className="admin-card">
          <h2>
            <CreditCard />
            Formas de pagamento
          </h2>
          <div className="admin-payment-block">
            <div className="admin-toggle-title">
              <QrCode size={23} />
              <h3>Pix</h3>
              <Toggle
                label="Aceitar Pix"
                checked={r.payment_methods.includes('pix')}
                onChange={v => payment('pix', v)}
              />
            </div>
            {r.payment_methods.includes('pix') && (
              <div className="admin-payment-body">
                <div className="admin-fields two">
                  <Field label="Tipo de chave">
                    <select value={r.pix_key_type} onChange={e => update('pix_key_type', e.target.value)}>
                      <option value="email">E-mail</option>
                      <option value="phone">Telefone</option>
                      <option value="cpf">CPF</option>
                      <option value="cnpj">CNPJ</option>
                      <option value="random">Aleatória</option>
                    </select>
                  </Field>
                  <Field label="Chave Pix">
                    <div className="auth-password-box admin-pix-key-box">
                      <input
                        aria-label="Chave Pix"
                        type={showPixKey ? 'text' : 'password'}
                        autoComplete="off"
                        maxLength={77}
                        value={r.pix_key || ''}
                        onChange={e => update('pix_key', e.target.value)}
                        placeholder="Informe a chave do restaurante"
                      />
                      <button
                        type="button"
                        className="auth-eye-btn admin-eye-btn"
                        onClick={() => setShowPixKey(v => !v)}
                        aria-label={showPixKey ? 'Ocultar chave Pix' : 'Exibir chave Pix'}
                        aria-pressed={showPixKey}
                        title={showPixKey ? 'Ocultar chave Pix' : 'Exibir chave Pix'}
                      >
                        {showPixKey ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </Field>
                </div>
                <Field label="Nome do recebedor">
                  <input
                    maxLength={25}
                    value={r.pix_name || ''}
                    onChange={e => update('pix_name', e.target.value)}
                  />
                </Field>
                <label className="admin-checkbox">
                  <input
                    type="checkbox"
                    checked={r.receipt_required}
                    onChange={e => update('receipt_required', e.target.checked)}
                  />
                  Solicitar comprovante do Pix
                </label>
                <p className="admin-tip">
                  <Info size={17} />O restaurante confere o pagamento recebido.
                  {r.is_demo && ' Nesta loja fictícia, não haverá cobrança.'}
                </p>
              </div>
            )}
          </div>
          {[
            { id: 'cash', name: 'Dinheiro' },
            { id: 'card', name: 'Cartão na entrega' },
          ].map(p => (
            <div className="admin-toggle-title bordered" key={p.id}>
              <CreditCard size={23} />
              <h3>{p.name}</h3>
              <Toggle
                label={`Aceitar ${p.name}`}
                checked={r.payment_methods.includes(p.id)}
                onChange={v => payment(p.id, v)}
              />
            </div>
          ))}
        </section>
        <section className="admin-card">
          <h2>
            <Truck />
            Entrega e retirada
          </h2>
          <div className="admin-toggle-title bordered">
            <Truck size={23} />
            <h3>Entrega no endereço</h3>
            <Toggle
              label="Permitir entrega"
              checked={r.delivery_enabled}
              onChange={v => update('delivery_enabled', v)}
            />
          </div>
          <div className="admin-toggle-title bordered">
            <Store size={23} />
            <h3>Retirada no local</h3>
            <Toggle
              label="Permitir retirada"
              checked={r.pickup_enabled}
              onChange={v => update('pickup_enabled', v)}
            />
          </div>
          <div className="admin-divider" />
          <div className="admin-fields three">
            <div>
              <MoneyField
                label="Taxa de entrega (R$)"
                value={r.delivery_fee}
                onChange={v => update('delivery_fee', v || 0)}
              />
              {!r.delivery_fee || r.delivery_fee === 0 ? (
                <div
                  className="admin-delivery-free-notice"
                  style={{
                    color: '#16a34a',
                    fontSize: '11px',
                    fontWeight: 800,
                    marginTop: '5px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span>✓ Frete Grátis</span>
                  <span style={{ fontWeight: 600, color: '#65a30d', fontSize: '10px' }}>
                    (zerado = Frete Grátis para o cliente)
                  </span>
                </div>
              ) : (
                <small style={{ color: '#8f7294', fontSize: '10px', marginTop: '4px', display: 'block' }}>
                  R$ 0,00 ativa Frete Grátis
                </small>
              )}
            </div>
            <MoneyField
              label="Pedido mínimo (R$)"
              value={r.min_order}
              onChange={v => update('min_order', v || 0)}
            />
            <Field label="Tempo estimado">
              <select value={r.estimated_time} onChange={e => update('estimated_time', e.target.value)}>
                {['15–30 min', '30–45 min', '45–60 min', '60–90 min', '90–120 min'].map(t => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="admin-divider" />
          <h3>Cidades atendidas</h3>
          <div className="admin-area-tags">
            {r.neighborhoods.map(n => (
              <span key={n}>
                {n}
                <button
                  type="button"
                  aria-label={`Remover cidade ${n}`}
                  onClick={() => update('neighborhoods', r.neighborhoods.filter(v => v !== n))}
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
          <div className="admin-inline-add">
            <select
              aria-label="Selecionar cidade atendida"
              value={area}
              onChange={e => {
                setArea(e.target.value);
                if (e.target.value !== '__custom__') setCustomArea('');
              }}
            >
              <option value="">Selecione uma cidade ({r.state || 'DF'})</option>
              {citiesList.map(cityName => (
                <option key={cityName} value={cityName} disabled={r.neighborhoods.includes(cityName)}>
                  {cityName}
                </option>
              ))}
              <option value="__custom__">Outra cidade / região (digitar)…</option>
            </select>
            <button
              type="button"
              className="button outline small"
              disabled={!area || (area === '__custom__' && !customArea.trim())}
              onClick={() => {
                const nextCity = (area === '__custom__' ? customArea : area).trim();
                if (nextCity) {
                  update('neighborhoods', [...new Set([...r.neighborhoods, nextCity])]);
                }
                setArea('');
                setCustomArea('');
              }}
            >
              <Plus size={16} />
              Adicionar
            </button>
          </div>
          {area === '__custom__' && (
            <div className="admin-inline-add admin-inline-custom-city">
              <input
                aria-label="Nova cidade"
                placeholder="Digite o nome da cidade ou região"
                maxLength={80}
                value={customArea}
                onChange={e => setCustomArea(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const nextCity = customArea.trim();
                    if (nextCity) {
                      update('neighborhoods', [...new Set([...r.neighborhoods, nextCity])]);
                      setArea('');
                      setCustomArea('');
                    }
                  }
                }}
              />
            </div>
          )}
          <small className="admin-muted">
            Sem cidades cadastradas, a disponibilidade é confirmada pelo restaurante.
          </small>
        </section>
      </div>
      <section className="admin-card admin-whatsapp-config">
        <MessageCircle size={32} />
        <h3>Destino dos pedidos</h3>
        <Field label="WhatsApp do restaurante">
          <input
            type="tel"
            required
            placeholder="(61) 99999-0000"
            value={r.whatsapp || ''}
            onChange={e => update('whatsapp', e.target.value)}
          />
        </Field>
        <p>O resumo, contato e endereço do cliente vão para este número.</p>
      </section>
      <button type="submit" disabled={busy} className="button primary admin-mobile-save">
        Salvar configurações
      </button>
    </form>
  );
}

function SocialEditor({
  value: r,
  onChange,
  save,
  busy,
  isNew,
}: {
  value: AdminRestaurant;
  onChange: React.Dispatch<React.SetStateAction<AdminRestaurant | null>>;
  save: () => void;
  busy: boolean;
  isNew: boolean;
}) {
  const nets = [
    { key: 'social_instagram', label: 'Instagram', Icon: InstagramIcon, cls: 'is-instagram', ph: '@seurestaurante ou link do perfil', url: socialUrl.instagram },
    { key: 'social_tiktok', label: 'TikTok', Icon: TikTokIcon, cls: 'is-tiktok', ph: '@seurestaurante ou link do perfil', url: socialUrl.tiktok },
    { key: 'social_facebook', label: 'Facebook', Icon: FacebookIcon, cls: 'is-facebook', ph: 'nome da página ou link', url: socialUrl.facebook },
  ] as const;
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
      className="admin-card admin-social-editor"
    >
      <h2>Redes sociais</h2>
      <p className="admin-muted">
        Aparecem no card &quot;Acesse nossas redes sociais&quot;, logo acima do pedido do cliente no seu cardápio. Deixe em branco a rede que não usa.
      </p>
      {nets.map(({ key, label, Icon, cls, ph, url }) => {
        const v = (r[key] as string | undefined) || '';
        const link = url(v);
        return (
          <label key={key} className="admin-social-row">
            <span className={`social-btn ${cls} admin-social-icon`} aria-hidden="true">
              <Icon size={18} />
            </span>
            <span className="admin-social-field">
              <b>{label}</b>
              <input
                value={v}
                maxLength={200}
                placeholder={ph}
                onChange={e => onChange(c => (c?.id === r.id ? { ...c, [key]: e.target.value } : c))}
              />
              {v.trim() && <small className={link ? 'is-ok' : 'is-bad'}>{link ? `Link: ${link}` : `Não parece um perfil do ${label}.`}</small>}
            </span>
          </label>
        );
      })}
      <div className="admin-form-actions">
        <button className="button primary" disabled={busy || isNew}>
          {busy ? 'Salvando…' : 'Salvar redes sociais'}
        </button>
      </div>
    </form>
  );
}

/** Quadro "Custos e margem de lucro" do produto (nada obrigatório). */
function CostCard({
  product: p,
  costing: c,
  onCostingChange,
  ingCosts,
  onPrice,
  locked,
  onUpgrade,
}: {
  product: AdminProduct;
  costing: ProductCosting;
  onCostingChange: (c: ProductCosting) => void;
  ingCosts: IngredientCosts;
  onPrice: (v: number) => void;
  locked: boolean;
  onUpgrade: () => void;
}) {
  if (locked) {
    const isPizzaLocked = Boolean(p.pizza);
    return (
      <section className="admin-cost-card is-locked" aria-labelledby="cost-card-title">
        {!isPizzaLocked && (
          <div className="admin-cost-price-only">
            <MoneyField label="Valor de venda (R$)" value={p.price} onChange={v => onPrice(v || 0)} />
          </div>
        )}
        <div className="admin-section-title">
          <h2 id="cost-card-title">{COSTS_LOCK.title}</h2>
          <span className="premium-lock-badge">
            <Crown size={14} /> Exclusivo do plano Ilimitado
          </span>
        </div>
        <p className="admin-muted">{COSTS_LOCK.lead}</p>
        <ul className="admin-cost-lock-list">
          {COSTS_LOCK.benefits.map(b => (
            <li key={b}>
              <Lock size={13} /> {b}
            </li>
          ))}
        </ul>
        <button type="button" className="button primary small" onClick={onUpgrade}>
          Quero o plano Ilimitado <ArrowRight size={15} />
        </button>
      </section>
    );
  }
  const set = (patch: Partial<ProductCosting>) => onCostingChange({ ...c, ...patch });
  const cost = productCost(p.ingredients || [], c, ingCosts);
  const price = p.promo_price ?? p.price;
  const real = realMargin(price, cost.total);
  const suggested = suggestedPrice(cost.total, c.margin);
  const isPizza = Boolean(p.pizza);
  const tone = !cost.total || !price ? '' : real.margin < 0 ? 'is-bad' : real.margin < 20 ? 'is-warn' : 'is-good';
  return (
    <section className="admin-cost-card" aria-labelledby="cost-card-title">
      <div className="admin-section-title">
        <h2 id="cost-card-title">Custos e margem de lucro</h2>
        <span className="admin-cost-private">
          <Lock size={13} /> Só você vê
        </span>
      </div>
      <p className="admin-muted">
        Preencha o que souber: nenhum campo é obrigatório. O custo dos ingredientes vem do campo &quot;Seu custo por unidade&quot; de cada ingrediente.
      </p>

      <div className="admin-fields three">
        <MoneyField label="Embalagem (R$)" optional value={c.packaging || null} onChange={v => set({ packaging: clampMoney(v || 0) })} />
        <MoneyField label="Energia por unidade (R$)" optional value={c.energy || null} onChange={v => set({ energy: clampMoney(v || 0) })} />
        <MoneyField label="Gás por unidade (R$)" optional value={c.gas || null} onChange={v => set({ gas: clampMoney(v || 0) })} />
        <Field label="Tempo de preparo (min)">
          <input
            inputMode="numeric"
            placeholder="Opcional"
            value={c.prep_minutes || ''}
            onChange={e => set({ prep_minutes: Math.min(Number(e.target.value.replace(/\D/g, '')) || 0, COST_LIMITS.maxMinutes) })}
          />
        </Field>
        <MoneyField label="Custo da hora de trabalho (R$)" optional value={c.labor_hour || null} onChange={v => set({ labor_hour: clampMoney(v || 0) })} />
        <Field label="Margem de lucro desejada (%)">
          <input
            inputMode="decimal"
            placeholder="Ex.: 40"
            value={c.margin ?? ''}
            onChange={e => {
              const raw = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
              set({ margin: raw === '' ? null : Math.min(Number(raw) || 0, COST_LIMITS.maxMargin) });
            }}
          />
        </Field>
      </div>

      <CostCalculators
        onEnergy={v => set({ energy: clampMoney(v) })}
        onGas={v => set({ gas: clampMoney(v) })}
        onLabor={v => set({ labor_hour: clampMoney(v) })}
      />

      <div className="admin-cost-summary">
        <div>
          <span>Ingredientes</span>
          <strong>{money(cost.ingredients)}</strong>
          {cost.missing > 0 && <small className="is-warn">{cost.missing} sem custo informado</small>}
        </div>
        <div>
          <span>Embalagem, energia e gás</span>
          <strong>{money(cost.packaging + cost.energy + cost.gas)}</strong>
        </div>
        <div>
          <span>Mão de obra</span>
          <strong>{money(cost.labor)}</strong>
          {c.prep_minutes > 0 && <small>{c.prep_minutes} min de preparo</small>}
        </div>
        <div className="is-total">
          <span>Custo total por unidade</span>
          <strong>{money(cost.total)}</strong>
        </div>
      </div>

      <div className="admin-cost-result">
        <div>
          <span>Preço sugerido</span>
          <strong>{suggested ? money(suggested) : '—'}</strong>
          <small>{c.margin === null ? 'Informe a margem desejada' : `Para ${pct(c.margin)} de margem`}</small>
          {suggested > 0 && !isPizza && suggested !== p.price && (
            <button type="button" className="text-button" onClick={() => onPrice(suggested)}>
              Usar este preço
            </button>
          )}
        </div>
        <div>
          {isPizza ? (
            <>
              <span>Valor de venda</span>
              <strong>{money(price)}</strong>
              <small>Na pizza, o preço vem dos pedaços (menor tamanho)</small>
            </>
          ) : (
            <MoneyField label="Valor de venda (R$)" value={p.price} onChange={v => onPrice(v || 0)} />
          )}
          {p.promo_price !== null && !isPizza && <small>Em promoção por {money(p.promo_price)}</small>}
        </div>
        <div className={tone}>
          <span>Margem que você recebe</span>
          <strong>{cost.total && price ? pct(real.margin) : '—'}</strong>
          <small>{cost.total && price ? `Lucro de ${money(real.profit)} por unidade` : 'Informe os custos para calcular'}</small>
        </div>
      </div>
    </section>
  );
}

/** Campo numérico simples da calculadora (aceita vírgula). */
function CalcInput({ label, value, onChange, suffix }: { label: string; value: string; onChange: (v: string) => void; suffix?: string }) {
  return (
    <label className="cost-calc-input">
      <span>{label}</span>
      <div>
        <input inputMode="decimal" value={value} onChange={e => onChange(e.target.value.replace(/[^\d,.]/g, ''))} />
        {suffix && <em>{suffix}</em>}
      </div>
    </label>
  );
}
const num = (v: string) => Number(v.replace(/\./g, '').replace(',', '.')) || 0;
const numDec = (v: string) => Number(v.replace(',', '.')) || 0;

/** Calculadoras de energia, gás e hora de trabalho, com instruções. */
function CostCalculators({ onEnergy, onGas, onLabor }: { onEnergy: (v: number) => void; onGas: (v: number) => void; onLabor: (v: number) => void }) {
  const [open, setOpen] = useState(false);
  const [e, setE] = useState({ watts: '2000', minutes: '10', tariff: '0,85', units: '1' });
  const [g, setG] = useState({ price: '120', kg: '13', burner: '0,225', minutes: '10', burners: '1', units: '1' });
  const [l, setL] = useState({ salary: '1800', charges: '70', hours: '220', people: '1' });

  // Energia: potência (kW) × horas de uso × tarifa ÷ unidades feitas de uma vez.
  const energy = Math.round(((numDec(e.watts) / 1000) * (numDec(e.minutes) / 60) * numDec(e.tariff) * 100) / Math.max(1, numDec(e.units)));
  // Gás: preço do kg × consumo por hora de cada boca × horas × bocas ÷ unidades.
  const gas = Math.round(
    ((numDec(g.price) / Math.max(0.1, numDec(g.kg))) * numDec(g.burner) * (numDec(g.minutes) / 60) * Math.max(1, numDec(g.burners)) * 100) /
      Math.max(1, numDec(g.units))
  );
  // Hora de trabalho: (salário + encargos) ÷ horas trabalhadas no mês, por pessoa que prepara.
  const labor = Math.round(((num(l.salary) * (1 + numDec(l.charges) / 100)) / Math.max(1, numDec(l.hours))) * Math.max(1, numDec(l.people)) * 100);

  return (
    <div className="cost-calc">
      <button type="button" className="cost-calc-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <Calculator size={17} />
        {open ? 'Fechar calculadora' : 'Não sabe esses valores? Use a calculadora de energia, gás e hora de trabalho'}
      </button>
      {open && (
        <div className="cost-calc-grid">
          <section>
            <h3>Energia por unidade</h3>
            <p>
              Veja a potência do equipamento na etiqueta (em watts), quanto tempo ele fica ligado para preparar o produto e a tarifa da sua conta de luz
              (valor do kWh). Se prepara vários de uma vez, informe quantos.
            </p>
            <CalcInput label="Potência do equipamento" suffix="W" value={e.watts} onChange={v => setE({ ...e, watts: v })} />
            <CalcInput label="Tempo ligado" suffix="min" value={e.minutes} onChange={v => setE({ ...e, minutes: v })} />
            <CalcInput label="Tarifa da luz (R$ por kWh)" value={e.tariff} onChange={v => setE({ ...e, tariff: v })} />
            <CalcInput label="Unidades feitas de uma vez" value={e.units} onChange={v => setE({ ...e, units: v })} />
            <small>Fórmula: watts ÷ 1000 × horas ligado × tarifa ÷ unidades</small>
            <div className="cost-calc-result">
              <strong>{money(energy)}</strong>
              <button type="button" onClick={() => onEnergy(energy)}>
                Usar este valor
              </button>
            </div>
          </section>
          <section>
            <h3>Gás por unidade</h3>
            <p>
              Informe o preço e o peso do botijão, o consumo da boca do fogão (boca média gasta cerca de 0,225 kg por hora; boca grande, cerca de 0,35 kg), o
              tempo de preparo e quantas bocas usa.
            </p>
            <CalcInput label="Preço do botijão" suffix="R$" value={g.price} onChange={v => setG({ ...g, price: v })} />
            <CalcInput label="Peso do botijão" suffix="kg" value={g.kg} onChange={v => setG({ ...g, kg: v })} />
            <CalcInput label="Consumo de cada boca" suffix="kg/h" value={g.burner} onChange={v => setG({ ...g, burner: v })} />
            <CalcInput label="Tempo no fogo" suffix="min" value={g.minutes} onChange={v => setG({ ...g, minutes: v })} />
            <CalcInput label="Bocas usadas" value={g.burners} onChange={v => setG({ ...g, burners: v })} />
            <CalcInput label="Unidades feitas de uma vez" value={g.units} onChange={v => setG({ ...g, units: v })} />
            <small>Fórmula: (preço ÷ kg) × consumo × horas × bocas ÷ unidades</small>
            <div className="cost-calc-result">
              <strong>{money(gas)}</strong>
              <button type="button" onClick={() => onGas(gas)}>
                Usar este valor
              </button>
            </div>
          </section>
          <section>
            <h3>Custo da hora de trabalho</h3>
            <p>
              Some o salário de quem prepara com os encargos (INSS, FGTS, férias, 13º e benefícios costumam somar de 60% a 80% do salário) e divida pelas horas
              trabalhadas no mês (220 h numa jornada de 44 h por semana).
            </p>
            <CalcInput label="Salário mensal" suffix="R$" value={l.salary} onChange={v => setL({ ...l, salary: v })} />
            <CalcInput label="Encargos e benefícios" suffix="%" value={l.charges} onChange={v => setL({ ...l, charges: v })} />
            <CalcInput label="Horas trabalhadas no mês" suffix="h" value={l.hours} onChange={v => setL({ ...l, hours: v })} />
            <CalcInput label="Pessoas no preparo" value={l.people} onChange={v => setL({ ...l, people: v })} />
            <small>Fórmula: salário × (1 + encargos) ÷ horas × pessoas</small>
            <div className="cost-calc-result">
              <strong>{money(labor)}/h</strong>
              <button type="button" onClick={() => onLabor(labor)}>
                Usar este valor
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
