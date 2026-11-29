'use client';

import Image from 'next/image';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Home,
  LogIn,
  MapPin,
  Menu,
  MessageCircle,
  Sparkles,
  Star,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import ThemeToggle from './theme-toggle';
import { FAVORITE_GOOGLE_URL } from '@/lib/vitrine';

interface PublicTopbarProps {
  activeNav?: 'home' | 'buscas' | 'como-funciona';
  exploreHref: string;
  locationLabel: string;
  locationAriaLabel: string;
  onLocationClick: () => void;
  onBrandClick?: () => void;
  showFavorite?: boolean;
  rightSlot?: ReactNode;
}

export function PublicTopbar({
  activeNav,
  exploreHref,
  locationLabel,
  locationAriaLabel,
  onLocationClick,
  onBrandClick,
  showFavorite = true,
  rightSlot,
}: PublicTopbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 920) setMenuOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  const logoImg = (
    <Image
      src="/images/home/fooddf-logo-hd.webp"
      alt="FOODDF"
      width={176}
      height={47}
      quality={95}
      preload
      className="brand-logo-img"
    />
  );

  return (
    <>
      <header className="header home-topbar">
        <div className="header-inner home-topbar-inner">
          <div className="home-brand-group">
            {onBrandClick ? (
              <button
                type="button"
                className="brand home-brand-btn"
                aria-label="FOODDF, início"
                onClick={() => {
                  setMenuOpen(false);
                  onBrandClick();
                }}
              >
                {logoImg}
              </button>
            ) : (
              <a className="brand home-brand-btn" href="/" aria-label="FOODDF, início">
                {logoImg}
              </a>
            )}
            {showFavorite && (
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
            )}
          </div>

          <span className="home-topbar-divider" aria-hidden="true" />

          <nav className="header-nav home-topbar-nav" aria-label="Navegação principal">
            <a
              className={`home-nav-link ${activeNav === 'buscas' ? 'is-active' : ''}`}
              href={exploreHref}
              aria-current={activeNav === 'buscas' ? 'page' : undefined}
            >
              Explorar cardápios
            </a>
            <a
              className={`home-nav-link ${activeNav === 'como-funciona' ? 'is-active' : ''}`}
              href="/como-funciona"
              aria-current={activeNav === 'como-funciona' ? 'page' : undefined}
            >
              Como funciona
            </a>
            <a className="home-nav-link" href="/para-restaurantes">
              Para restaurantes
            </a>
          </nav>

          <div className="home-topbar-actions">
            <ThemeToggle variant="pill" />
            <button
              className="home-location-pill desktop-location-pill"
              type="button"
              onClick={onLocationClick}
              aria-label={locationAriaLabel}
            >
              <MapPin size={17} strokeWidth={2.4} />
              <span>{locationLabel}</span>
              <ChevronDown size={15} strokeWidth={2.5} />
            </button>
            {rightSlot}
            <button
              type="button"
              className={`mobile-menu-toggle ${menuOpen ? 'is-open' : ''}`}
              aria-expanded={menuOpen}
              aria-controls="public-mobile-drawer"
              aria-label={menuOpen ? 'Fechar menu principal' : 'Abrir menu principal'}
              onClick={() => setMenuOpen(prev => !prev)}
            >
              {menuOpen ? <X size={19} strokeWidth={2.5} /> : <Menu size={19} strokeWidth={2.5} />}
              <span className="mobile-menu-toggle-label">{menuOpen ? 'Fechar' : 'Menu'}</span>
            </button>
          </div>
        </div>

        <div className="mobile-location-bar">
          <button
            type="button"
            className="mobile-location-btn"
            onClick={() => {
              setMenuOpen(false);
              onLocationClick();
            }}
            aria-label={locationAriaLabel}
          >
            <span className="mobile-location-left">
              <MapPin size={14} strokeWidth={2.5} />
              <span>
                Região: <strong>{locationLabel}</strong>
              </span>
            </span>
            <span className="mobile-location-change">
              Alterar <ChevronDown size={13} strokeWidth={2.6} />
            </span>
          </button>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-nav-overlay" onClick={() => setMenuOpen(false)}>
          <nav
            id="public-mobile-drawer"
            className="mobile-nav-sheet"
            aria-label="Menu móvel principal"
            onClick={e => e.stopPropagation()}
          >
            <div className="mobile-nav-header">
              <span className="mobile-nav-eyebrow">Navegação FOODDF</span>
              <button
                type="button"
                className="mobile-nav-close"
                onClick={() => setMenuOpen(false)}
                aria-label="Fechar menu"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>

            <div className="mobile-nav-links">
              {onBrandClick ? (
                <button
                  type="button"
                  className={`mobile-nav-item ${activeNav === 'home' ? 'is-active' : ''}`}
                  onClick={() => {
                    setMenuOpen(false);
                    onBrandClick();
                  }}
                >
                  <span className="mobile-nav-icon">
                    <Home size={19} strokeWidth={2.2} />
                  </span>
                  <span className="mobile-nav-text">
                    <strong>Página inicial</strong>
                    <small>Destaques e categorias</small>
                  </span>
                  <ChevronRight size={17} className="mobile-nav-arrow" />
                </button>
              ) : (
                <a
                  href="/"
                  className={`mobile-nav-item ${activeNav === 'home' ? 'is-active' : ''}`}
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="mobile-nav-icon">
                    <Home size={19} strokeWidth={2.2} />
                  </span>
                  <span className="mobile-nav-text">
                    <strong>Página inicial</strong>
                    <small>Destaques e categorias</small>
                  </span>
                  <ChevronRight size={17} className="mobile-nav-arrow" />
                </a>
              )}

              <a
                href={exploreHref}
                className={`mobile-nav-item ${activeNav === 'buscas' ? 'is-active' : ''}`}
                aria-current={activeNav === 'buscas' ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <span className="mobile-nav-icon">
                  <UtensilsCrossed size={19} strokeWidth={2.2} />
                </span>
                <span className="mobile-nav-text">
                  <strong>Explorar cardápios</strong>
                  <small>Veja os restaurantes da sua região</small>
                </span>
                <ChevronRight size={17} className="mobile-nav-arrow" />
              </a>

              <a
                href="/como-funciona"
                className={`mobile-nav-item ${activeNav === 'como-funciona' ? 'is-active' : ''}`}
                aria-current={activeNav === 'como-funciona' ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <span className="mobile-nav-icon">
                  <MessageCircle size={19} strokeWidth={2.2} />
                </span>
                <span className="mobile-nav-text">
                  <strong>Como funciona</strong>
                  <small>Peça direto no WhatsApp sem taxas</small>
                </span>
                <ChevronRight size={17} className="mobile-nav-arrow" />
              </a>

              <a
                href="/para-restaurantes"
                className="mobile-nav-item"
                onClick={() => setMenuOpen(false)}
              >
                <span className="mobile-nav-icon">
                  <Store size={19} strokeWidth={2.2} />
                </span>
                <span className="mobile-nav-text">
                  <strong>Para restaurantes</strong>
                  <small>Cadastre seu estabelecimento grátis</small>
                </span>
                <ChevronRight size={17} className="mobile-nav-arrow" />
              </a>
            </div>

            <div className="mobile-nav-footer">
              <a
                href={exploreHref}
                className="mobile-nav-primary-cta"
                onClick={() => setMenuOpen(false)}
              >
                <span>Ver restaurantes disponíveis</span>
                <ArrowRight size={18} strokeWidth={2.4} />
              </a>

              <div className="mobile-nav-subactions">
                <button
                  type="button"
                  className="mobile-nav-secondary-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onLocationClick();
                  }}
                >
                  <MapPin size={15} strokeWidth={2.3} />
                  <span>{locationLabel}</span>
                </button>
                <a
                  href="/painel"
                  className="mobile-nav-secondary-btn"
                  onClick={() => setMenuOpen(false)}
                >
                  <LogIn size={15} strokeWidth={2.3} />
                  <span>Painel lojista</span>
                </a>
              </div>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}

export function RestaurantLandingTopbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 920) setMenuOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  return (
    <>
      <header className="rest-topbar">
        <div className="rest-topbar-inner">
          <div className="rest-topbar-left">
            <div className="home-brand-group">
              <a className="rest-brand-link" href="/" aria-label="FOODDF, início">
                <Image
                  src="/images/home/fooddf-logo-hd.webp"
                  alt="FOODDF"
                  width={172}
                  height={46}
                  quality={95}
                  preload
                  className="rest-brand-logo"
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
            <span className="rest-topbar-divider" aria-hidden="true" />
            <nav className="rest-topbar-nav" aria-label="Seções da página">
              <a href="#vantagens">Vantagens</a>
              <a href="#como-funciona">Como funciona</a>
              <a href="/buscas">Explorar cardápios</a>
            </nav>
          </div>

          <div className="rest-topbar-right">
            <ThemeToggle variant="pill" />
            <a className="rest-login-link rest-desktop-only" href="/painel">
              Entrar
            </a>
            <a className="rest-register-pill rest-desktop-only" href="/painel?cadastro=1">
              <span>Cadastrar restaurante</span>
              <ArrowRight size={16} strokeWidth={2.5} />
            </a>
            <button
              type="button"
              className={`mobile-menu-toggle ${menuOpen ? 'is-open' : ''}`}
              aria-expanded={menuOpen}
              aria-controls="rest-mobile-drawer"
              aria-label={menuOpen ? 'Fechar menu principal' : 'Abrir menu principal'}
              onClick={() => setMenuOpen(prev => !prev)}
            >
              {menuOpen ? <X size={19} strokeWidth={2.5} /> : <Menu size={19} strokeWidth={2.5} />}
              <span className="mobile-menu-toggle-label">{menuOpen ? 'Fechar' : 'Menu'}</span>
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-nav-overlay" onClick={() => setMenuOpen(false)}>
          <nav
            id="rest-mobile-drawer"
            className="mobile-nav-sheet"
            aria-label="Menu móvel para restaurantes"
            onClick={e => e.stopPropagation()}
          >
            <div className="mobile-nav-header">
              <span className="mobile-nav-eyebrow">FOODDF para Restaurantes</span>
              <button
                type="button"
                className="mobile-nav-close"
                onClick={() => setMenuOpen(false)}
                aria-label="Fechar menu"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>

            <div className="mobile-nav-links">
              <a href="#vantagens" className="mobile-nav-item" onClick={() => setMenuOpen(false)}>
                <span className="mobile-nav-icon">
                  <Sparkles size={19} strokeWidth={2.2} />
                </span>
                <span className="mobile-nav-text">
                  <strong>Vantagens</strong>
                  <small>Zero comissão e pedido direto</small>
                </span>
                <ChevronRight size={17} className="mobile-nav-arrow" />
              </a>

              <a href="#como-funciona" className="mobile-nav-item" onClick={() => setMenuOpen(false)}>
                <span className="mobile-nav-icon">
                  <Store size={19} strokeWidth={2.2} />
                </span>
                <span className="mobile-nav-text">
                  <strong>Como funciona</strong>
                  <small>Cadastro fácil em 3 passos</small>
                </span>
                <ChevronRight size={17} className="mobile-nav-arrow" />
              </a>

              <a href="/buscas" className="mobile-nav-item" onClick={() => setMenuOpen(false)}>
                <span className="mobile-nav-icon">
                  <UtensilsCrossed size={19} strokeWidth={2.2} />
                </span>
                <span className="mobile-nav-text">
                  <strong>Explorar cardápios</strong>
                  <small>Ver vitrine de restaurantes</small>
                </span>
                <ChevronRight size={17} className="mobile-nav-arrow" />
              </a>

              <a href="/" className="mobile-nav-item" onClick={() => setMenuOpen(false)}>
                <span className="mobile-nav-icon">
                  <Home size={19} strokeWidth={2.2} />
                </span>
                <span className="mobile-nav-text">
                  <strong>Página inicial</strong>
                  <small>Voltar ao início do FOODDF</small>
                </span>
                <ChevronRight size={17} className="mobile-nav-arrow" />
              </a>
            </div>

            <div className="mobile-nav-footer">
              <a
                href="/painel?cadastro=1"
                className="mobile-nav-primary-cta"
                onClick={() => setMenuOpen(false)}
              >
                <span>Cadastrar meu restaurante</span>
                <ArrowRight size={18} strokeWidth={2.4} />
              </a>

              <div className="mobile-nav-subactions is-single">
                <a
                  href="/painel"
                  className="mobile-nav-secondary-btn"
                  onClick={() => setMenuOpen(false)}
                >
                  <LogIn size={15} strokeWidth={2.3} />
                  <span>Já tenho conta · Entrar no painel</span>
                </a>
              </div>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
