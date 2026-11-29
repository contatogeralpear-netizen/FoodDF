'use client';

import Image from 'next/image';
import SiteFooter from './footer';
import ThemeToggle from './theme-toggle';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, MapPin, Search, Star, X } from 'lucide-react';
import { demoRestaurant, states, money, restaurantPath, type Restaurant } from '@/lib/domain';
import { getCitiesForState } from '@/lib/locations';
import {
  DEFAULT_BUSCAS_HERO_BANNER,
  DEFAULT_CRAVINGS_CATEGORIES,
  FAVORITE_GOOGLE_URL,
  matchesCategoryFilter,
  type CravingCategoryItem,
  type SiteBannerItem,
} from '@/lib/vitrine';

const SHOWCASE_EXAMPLES = [
  {
    id: 'example-ipe',
    name: 'Restaurante Ipê',
    image: '/images/buscas/card-restaurante-ipe.webp',
    alt: 'Prato executivo do Restaurante Ipê com picanha grelhada, arroz, batata frita e salada',
    href: '/restaurantes/brasa-burger',
    keywords: 'restaurante ipê ipe comida brasileira prato executivo carne picanha almoço refeição',
  },
  {
    id: 'example-praca',
    name: 'Pizzaria da Praça',
    image: '/images/buscas/card-pizzaria-praca.webp',
    alt: 'Pizza artesanal assada no forno a lenha da Pizzaria da Praça',
    href: '/restaurantes/brasa-burger',
    keywords: 'pizzaria da praça praca pizza pizzas marguerita massa forno a lenha',
  },
  {
    id: 'example-vila',
    name: 'Lanches da Vila',
    image: '/images/buscas/card-lanches-vila.webp',
    alt: 'Hambúrguer artesanal com bacon, cheddar e batata frita do Lanches da Vila',
    href: '/restaurantes/brasa-burger',
    keywords: 'lanches da vila hambúrguer hamburguer hamburgueres hamburgueria burger lanche batata bacon',
  },
] as const;

function SparkBurst() {
  return (
    <svg className="home-heading-sparks" width="28" height="26" viewBox="0 0 28 26" fill="none" aria-hidden="true">
      <line x1="5" y1="14" x2="9" y2="3" stroke="#f26716" strokeWidth="3.2" strokeLinecap="round" />
      <line x1="12" y1="18" x2="21" y2="9" stroke="#f26716" strokeWidth="3.2" strokeLinecap="round" />
      <line x1="15" y1="23" x2="25" y2="20" stroke="#f26716" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

function fallbackCoverForCuisine(cuisine?: string | null): string {
  const c = (cuisine || '').toLocaleLowerCase('pt-BR');
  if (c.includes('pizza')) return '/images/buscas/card-pizzaria-praca.webp';
  if (c.includes('hamb') || c.includes('burger') || c.includes('lanche')) return '/images/buscas/card-lanches-vila.webp';
  if (c.includes('açaí') || c.includes('acai')) return '/images/home/cat-acai.webp';
  if (c.includes('doce') || c.includes('confeitaria') || c.includes('bolo')) return '/images/home/cat-doces.webp';
  return '/images/buscas/card-restaurante-ipe.webp';
}

export default function RestaurantCatalog({
  initialRestaurants = [],
  initialUf = 'DF',
  initialCity = 'Brasília',
  initialQuery = '',
  initialCategory = '',
}: {
  initialRestaurants: Restaurant[];
  initialUf?: string;
  initialCity?: string;
  initialQuery?: string;
  initialCategory?: string;
}) {
  const [selectedUf, setSelectedUf] = useState<string>(initialUf);
  const [selectedCity, setSelectedCity] = useState<string>(initialCity);
  const [search, setSearch] = useState<string>(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [cravings, setCravings] = useState<CravingCategoryItem[]>(DEFAULT_CRAVINGS_CATEGORIES);
  const [featuredIds, setFeaturedIds] = useState<string[]>([]);
  const [heroBanner, setHeroBanner] = useState<Partial<SiteBannerItem> | null>(null);

  const filterSectionRef = useRef<HTMLElement>(null);
  const resultsSectionRef = useRef<HTMLElement>(null);
  const ufSelectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/banners', { signal: controller.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (!data) return;
        if (Array.isArray(data.cravings) && data.cravings.length > 0) {
          setCravings(data.cravings);
        }
        if (Array.isArray(data.featuredRestaurantIds)) {
          setFeaturedIds(data.featuredRestaurantIds.slice(0, 3));
        }
        if (Array.isArray(data.banners)) {
          const bHero = data.banners.find((b: SiteBannerItem) => b.placement === 'buscas_hero');
          if (bHero) setHeroBanner(bHero);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (initialCategory || initialQuery) {
      const t = setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
      return () => clearTimeout(t);
    }
  }, [initialCategory, initialQuery]);

  const citiesForState = useMemo(() => {
    if (!selectedUf) {
      return [...new Set(initialRestaurants.map(r => r.city))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    }
    return getCitiesForState(selectedUf);
  }, [selectedUf, initialRestaurants]);

  const allKnownRestaurants = useMemo(() => {
    const map = new Map<string, Restaurant>();
    for (const r of initialRestaurants) map.set(r.id, r);
    if (!map.has(demoRestaurant.id)) map.set(demoRestaurant.id, demoRestaurant);
    return map;
  }, [initialRestaurants]);

  // Se o Admin Master selecionou até 3 restaurantes para "Restaurantes em Brasília"
  const pinnedFeaturedRestaurants = useMemo(() => {
    if (!featuredIds.length) return [];
    const list = featuredIds
      .map(id => allKnownRestaurants.get(id))
      .filter((r): r is Restaurant => Boolean(r));

    return list.filter(r => {
      if (selectedCategory && !matchesCategoryFilter(selectedCategory, r)) return false;
      if (search.trim()) {
        const q = search.trim().toLocaleLowerCase('pt-BR');
        const matchesSearch =
          r.name.toLocaleLowerCase('pt-BR').includes(q) ||
          (r.cuisine && r.cuisine.toLocaleLowerCase('pt-BR').includes(q)) ||
          (r.description && r.description.toLocaleLowerCase('pt-BR').includes(q));
        if (!matchesSearch) return false;
      }
      return true;
    });
  }, [featuredIds, allKnownRestaurants, selectedCategory, search]);

  // Restaurantes reais publicados (não-demo)
  const realFilteredRestaurants = useMemo(() => {
    let list = initialRestaurants.filter(r => !r.isDemo);

    if (selectedUf) {
      list = list.filter(r => r.state.toUpperCase() === selectedUf.toUpperCase());
    }
    if (selectedCity) {
      list = list.filter(r => r.city.toLocaleLowerCase('pt-BR') === selectedCity.toLocaleLowerCase('pt-BR'));
    }
    if (selectedCategory) {
      list = list.filter(r => matchesCategoryFilter(selectedCategory, r));
    }
    if (search.trim()) {
      const q = search.trim().toLocaleLowerCase('pt-BR');
      list = list.filter(
        r =>
          r.name.toLocaleLowerCase('pt-BR').includes(q) ||
          (r.cuisine && r.cuisine.toLocaleLowerCase('pt-BR').includes(q)) ||
          (r.description && r.description.toLocaleLowerCase('pt-BR').includes(q))
      );
    }

    list.sort((a, b) => {
      if (a.isOpen !== false && b.isOpen === false) return -1;
      if (a.isOpen === false && b.isOpen !== false) return 1;
      const ratingDiff = (b.rating ?? 0) - (a.rating ?? 0);
      if (ratingDiff !== 0) return ratingDiff;
      return a.name.localeCompare(b.name, 'pt-BR');
    });

    return list;
  }, [initialRestaurants, selectedUf, selectedCity, selectedCategory, search]);

  const displayedRestaurants = useMemo(() => {
    const isBrasiliaDefault = (!selectedUf || selectedUf === 'DF') && (!selectedCity || selectedCity === 'Brasília');
    if (isBrasiliaDefault && pinnedFeaturedRestaurants.length > 0) {
      return pinnedFeaturedRestaurants.slice(0, 3);
    }
    return realFilteredRestaurants;
  }, [selectedUf, selectedCity, pinnedFeaturedRestaurants, realFilteredRestaurants]);

  const filteredExamples = useMemo(() => {
    const filterTerm = (selectedCategory || search).trim().toLocaleLowerCase('pt-BR');
    if (!filterTerm) return SHOWCASE_EXAMPLES;
    const matched = SHOWCASE_EXAMPLES.filter(
      ex => ex.name.toLocaleLowerCase('pt-BR').includes(filterTerm) || ex.keywords.includes(filterTerm)
    );
    return matched.length > 0 ? matched : SHOWCASE_EXAMPLES;
  }, [search, selectedCategory]);

  function handleUfChange(newUf: string) {
    setSelectedUf(newUf);
    const nextCities = getCitiesForState(newUf);
    if (newUf === 'DF' && nextCities.includes('Brasília')) {
      setSelectedCity('Brasília');
    } else {
      setSelectedCity('');
    }
  }

  function scrollToResults(e?: React.FormEvent) {
    if (e) e.preventDefault();
    resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleCravingClick(e: React.MouseEvent<HTMLAnchorElement>, cat: CravingCategoryItem) {
    const link = (cat.link || '').trim();
    if (link && !link.startsWith('/buscas')) {
      return; // permite navegação normal para links externos ou de restaurante específico
    }
    e.preventDefault();
    let targetCat = cat.category || cat.label;
    if (link.includes('?')) {
      const sp = new URLSearchParams(link.split('?')[1]);
      targetCat = sp.get('categoria') || sp.get('q') || targetCat;
    }
    const nextCat =
      selectedCategory.toLocaleLowerCase('pt-BR') === targetCat.toLocaleLowerCase('pt-BR') ? '' : targetCat;
    setSelectedCategory(nextCat);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextCat) url.searchParams.set('categoria', nextCat);
      else url.searchParams.delete('categoria');
      window.history.replaceState({}, '', url.toString());
    }
    resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function focusLocationFilter() {
    filterSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => ufSelectRef.current?.focus(), 260);
  }

  const regionHeadingLabel = selectedCity
    ? selectedCity
    : selectedUf
      ? states.find(([code]) => code === selectedUf)?.[1] || selectedUf
      : 'destaque';

  const showingRestaurants = displayedRestaurants.length > 0;
  const heroTitle = heroBanner?.title || DEFAULT_BUSCAS_HERO_BANNER.title;
  const heroDesc1 = heroBanner?.description_1 ?? DEFAULT_BUSCAS_HERO_BANNER.description_1;
  const heroDesc2 = heroBanner?.description_2 || DEFAULT_BUSCAS_HERO_BANNER.description_2;
  const heroBtnText = heroBanner?.button_text || DEFAULT_BUSCAS_HERO_BANNER.button_text;
  const heroImage = heroBanner?.image_url || DEFAULT_BUSCAS_HERO_BANNER.image_url;
  const heroLink = heroBanner?.link_url || DEFAULT_BUSCAS_HERO_BANNER.link_url;

  return (
    <div className="home-landing-shell buscas-page-shell">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>

      {/* Cabeçalho Padrão Idêntico à Página Inicial */}
      <header className="header home-topbar">
        <div className="header-inner home-topbar-inner">
          <div className="home-brand-group">
            <a className="brand home-brand-btn" href="/" aria-label="FOODDF, início">
              <Image
                src="/images/home/fooddf-logo-hd.webp"
                alt="FOODDF"
                width={176}
                height={47}
                quality={95}
                preload
                className="brand-logo-img"
              />
            </a>
            <a
              className="topbar-favorite-btn"
              href={FAVORITE_GOOGLE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="Definir o FOODDF como fonte favorita no Google"
            >
              <Star size={15} fill="currentColor" strokeWidth={2.2} />
              <span>Favoritar</span>
            </a>
          </div>
          <span className="home-topbar-divider" aria-hidden="true" />
          <nav className="header-nav home-topbar-nav" aria-label="Navegação principal">
            <a className="home-nav-link is-active" href="/buscas" aria-current="page">
              Explorar cardápios
            </a>
            <a className="home-nav-link" href="/como-funciona">
              Como funciona
            </a>
            <a className="home-nav-link" href="/para-restaurantes">
              Para restaurantes
            </a>
          </nav>
          <div className="home-topbar-actions">
            <ThemeToggle variant="pill" />
            <button
              className="home-location-pill"
              type="button"
              onClick={focusLocationFilter}
              aria-label={`Localização selecionada: ${selectedCity || 'Todas'}, ${selectedUf || 'BR'}. Clique para filtrar`}
            >
              <MapPin size={17} strokeWidth={2.4} />
              <span>
                {selectedCity || 'Todas'} {selectedUf ? `· ${selectedUf}` : ''}
              </span>
              <ChevronDown size={15} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </header>

      <main id="conteudo" className="home-main">
        {/* Seção 1: Hero Banner Full-Bleed */}
        <section className="home-hero buscas-hero" aria-label="Destaque de exploração de cardápios">
          <div className="home-hero-photo">
            <Image
              src={heroImage}
              alt={heroTitle}
              fill
              sizes="(max-width: 920px) 100vw, 65vw"
              quality={90}
              preload
              className="home-hero-img buscas-hero-img"
            />
            <svg className="home-hero-curve" viewBox="0 0 180 540" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 0L128 0Q168 190 48 540L0 540Z" fill="#4f0b27" />
            </svg>
          </div>

          <div className="home-hero-container">
            <div className="home-hero-copy buscas-hero-copy">
              <h1 className="home-hero-title buscas-hero-title">
                {heroTitle}
                {heroDesc1 ? <span>{heroDesc1}</span> : null}
              </h1>
              {heroDesc2 && (
                <p className="home-hero-subtitle">
                  {heroDesc2}
                </p>
              )}
              <a
                className="home-hero-cta"
                href={heroLink}
                onClick={e => {
                  if (heroLink === '#resultados-restaurantes') {
                    e.preventDefault();
                    scrollToResults();
                  }
                }}
              >
                <span>{heroBtnText}</span>
                <ArrowRight size={20} strokeWidth={2.4} />
              </a>
            </div>
          </div>
        </section>

        {/* Seção 2: Barra de Busca e Filtros */}
        <section ref={filterSectionRef} className="buscas-filter-wrap" aria-label="Filtros de busca de restaurantes">
          <form className="buscas-filter-bar" onSubmit={scrollToResults}>
            <div className="buscas-filter-field">
              <label htmlFor="filter-uf">Estado</label>
              <div className="buscas-select-box">
                <select
                  ref={ufSelectRef}
                  id="filter-uf"
                  value={selectedUf}
                  onChange={e => handleUfChange(e.target.value)}
                  aria-label="Estado"
                >
                  <option value="">Todos os Estados</option>
                  {states.map(([uf, name]) => (
                    <option key={uf} value={uf}>
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={17} strokeWidth={2.3} aria-hidden="true" />
              </div>
            </div>

            <div className="buscas-filter-field">
              <label htmlFor="filter-city">Cidade</label>
              <div className="buscas-select-box">
                <select
                  id="filter-city"
                  value={selectedCity}
                  onChange={e => setSelectedCity(e.target.value)}
                  aria-label="Cidade"
                >
                  <option value="">{selectedUf ? `Todas de ${selectedUf}` : 'Todas as cidades'}</option>
                  {citiesForState.map(cityName => (
                    <option key={cityName} value={cityName}>
                      {cityName}
                    </option>
                  ))}
                </select>
                <ChevronDown size={17} strokeWidth={2.3} aria-hidden="true" />
              </div>
            </div>

            <div className="buscas-filter-field buscas-search-field">
              <label htmlFor="filter-search">Nome do restaurante</label>
              <div className="buscas-search-box">
                <Search size={17} strokeWidth={2.3} aria-hidden="true" />
                <input
                  id="filter-search"
                  type="search"
                  placeholder="Buscar por nome"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="buscas-clear-btn"
                    onClick={() => setSearch('')}
                    aria-label="Limpar busca"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>

            <button type="submit" className="buscas-submit-btn">
              Buscar restaurantes
            </button>
          </form>
        </section>

        {/* Seção 3: Escolha pelo que deu vontade */}
        <section className="home-cravings-section buscas-cravings-section" aria-labelledby="buscas-cravings-heading">
          <div className="home-section-inner">
            <h2 id="buscas-cravings-heading" className="home-section-heading">
              <span>Escolha pelo que deu vontade</span>
              <SparkBurst />
            </h2>
            <div className="home-categories-grid">
              {cravings.map(cat => {
                const targetCat = cat.category || cat.label;
                const isSelected =
                  Boolean(selectedCategory) &&
                  selectedCategory.toLocaleLowerCase('pt-BR') === targetCat.toLocaleLowerCase('pt-BR');
                const href = cat.link || `/buscas?categoria=${encodeURIComponent(targetCat)}`;
                return (
                  <a
                    key={cat.id}
                    href={href}
                    onClick={e => handleCravingClick(e, cat)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`home-category-card buscas-category-btn ${isSelected ? 'is-selected' : ''}`}
                  >
                    <Image
                      src={cat.image}
                      alt={cat.alt || cat.label}
                      width={540}
                      height={540}
                      sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 240px"
                      quality={90}
                      className="home-category-img"
                    />
                    <span className="home-category-shade" aria-hidden="true" />
                    <strong className="home-category-label">{cat.label}</strong>
                  </a>
                );
              })}
            </div>
          </div>
        </section>

        {/* Seção 4: Restaurantes na Região */}
        <section
          id="resultados-restaurantes"
          ref={resultsSectionRef}
          className="buscas-results-band"
          aria-labelledby="buscas-results-heading"
        >
          <div className="home-section-inner">
            <h2 id="buscas-results-heading" className="home-section-heading">
              <span>Restaurantes em {regionHeadingLabel}</span>
              <SparkBurst />
            </h2>
            {selectedCategory && (
              <div className="buscas-active-cat-row">
                <span className="buscas-active-cat-pill">
                  Categoria: <strong>{selectedCategory}</strong>
                  <button
                    type="button"
                    aria-label="Limpar filtro de categoria"
                    onClick={() => {
                      setSelectedCategory('');
                      if (typeof window !== 'undefined') {
                        const url = new URL(window.location.href);
                        url.searchParams.delete('categoria');
                        window.history.replaceState({}, '', url.toString());
                      }
                    }}
                  >
                    <X size={14} />
                  </button>
                </span>
              </div>
            )}
            <p className="buscas-results-subtitle">
              {showingRestaurants
                ? pinnedFeaturedRestaurants.length > 0 && (!selectedUf || selectedUf === 'DF') && (!selectedCity || selectedCity === 'Brasília')
                  ? 'Destaques selecionados na região'
                  : `${displayedRestaurants.length} ${
                      displayedRestaurants.length === 1 ? 'restaurante disponível' : 'restaurantes disponíveis'
                    }`
                : 'Exemplo de resultados'}
            </p>

            {showingRestaurants ? (
              <div className="buscas-cards-grid">
                {displayedRestaurants.map(r => {
                  const hasRemoteCover = Boolean(r.cover && r.cover.startsWith('https://'));
                  const fallbackSrc = fallbackCoverForCuisine(r.cuisine);
                  return (
                    <article key={r.id} className="buscas-store-card">
                      <a href={restaurantPath(r.slug)} className="buscas-store-photo-link" aria-label={`Abrir cardápio de ${r.name}`}>
                        {hasRemoteCover ? (
                          <img src={r.cover!} alt={`Pratos de ${r.name}`} className="buscas-store-img" loading="lazy" />
                        ) : (
                          <Image
                            src={fallbackSrc}
                            alt={`Pratos de ${r.name}`}
                            width={640}
                            height={380}
                            sizes="(max-width: 760px) 100vw, 380px"
                            quality={90}
                            className="buscas-store-img"
                          />
                        )}
                      </a>
                      <div className="buscas-store-body">
                        <div className="buscas-store-title-row">
                          <h3>{r.name}</h3>
                          {r.reviewCount && r.reviewCount > 0 ? (
                            <span className="buscas-store-rating" aria-label={`Nota ${r.rating?.toFixed(1)}`}>
                              <Star size={14} fill="#ffb800" color="#ffb800" />
                              {r.rating?.toFixed(1)}
                            </span>
                          ) : null}
                        </div>
                        {(r.cuisine || r.deliveryFee >= 0) && (
                          <p className="buscas-store-meta">
                            {r.cuisine || 'Cardápio digital'} ·{' '}
                            {r.deliveryFee > 0 ? `Entrega ${money(r.deliveryFee)}` : 'Frete Grátis'}
                          </p>
                        )}
                        <a href={restaurantPath(r.slug)} className="buscas-store-cta">
                          <span>Ver cardápio</span>
                          <ArrowRight size={17} strokeWidth={2.5} />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="buscas-cards-grid">
                {filteredExamples.map(ex => (
                  <article key={ex.id} className="buscas-store-card">
                    <a href={ex.href} className="buscas-store-photo-link" aria-label={`Ver cardápio de ${ex.name}`}>
                      <Image
                        src={ex.image}
                        alt={ex.alt}
                        width={640}
                        height={380}
                        sizes="(max-width: 760px) 100vw, 380px"
                        quality={90}
                        className="buscas-store-img"
                      />
                    </a>
                    <div className="buscas-store-body">
                      <h3>{ex.name}</h3>
                      <a href={ex.href} className="buscas-store-cta">
                        <span>Ver cardápio</span>
                        <ArrowRight size={17} strokeWidth={2.5} />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
