const regions: Record<string, string> = {
  burger: '34 598 366 164',
  meal: '416 598 355 164',
  fries: '786 598 360 164',
  combo: '620 224 520 210',
  hero: '516 224 628 211',
  logo: '49 100 121 109',
};

export function FoodImage({
  kind = 'burger',
  className = '',
  label = '',
}: {
  kind?: string;
  className?: string;
  label?: string;
}) {
  if (kind.startsWith('https://') || kind.startsWith('http://') || kind.startsWith('/')) {
    return (
      <img
        className={`food-image ${className}`}
        src={kind}
        alt={label}
        loading="lazy"
        style={{ objectFit: 'cover' }}
      />
    );
  }
  // Restaurante sem logo ou capa: arte "Seu novo visual aqui" no lugar da imagem de exemplo.
  if (kind === 'placeholder-logo') {
    return (
      <svg className={`food-image food-image-placeholder ${className}`} viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label ? `${label}: envie seu logo` : 'Envie seu logo'}>
        <defs>
          <linearGradient id="fd-ph-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4a1640" />
            <stop offset="1" stopColor="#f25c05" />
          </linearGradient>
        </defs>
        <rect width="200" height="200" fill="url(#fd-ph-logo)" />
        <rect x="14" y="14" width="172" height="172" rx="22" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeDasharray="10 8" />
        <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" transform="translate(70 40)">
          <rect x="0" y="8" width="60" height="44" rx="9" />
          <path d="M20 8l5-8h10l5 8" />
          <circle cx="30" cy="30" r="11" />
        </g>
        <text x="100" y="128" textAnchor="middle" fill="#fff" fontSize="25" fontWeight="800" fontFamily="inherit">Seu novo</text>
        <text x="100" y="156" textAnchor="middle" fill="#fff" fontSize="25" fontWeight="800" fontFamily="inherit">visual aqui</text>
      </svg>
    );
  }
  if (kind === 'placeholder-banner') {
    return (
      <svg className={`food-image food-image-placeholder ${className}`} viewBox="0 0 1600 520" preserveAspectRatio="xMaxYMid slice" role="img" aria-label={label ? `${label}: envie a imagem do banner` : 'Envie a imagem do banner'}>
        <defs>
          <linearGradient id="fd-ph-banner" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#38102f" />
            <stop offset=".55" stopColor="#7a1f3d" />
            <stop offset="1" stopColor="#f25c05" />
          </linearGradient>
        </defs>
        <rect width="1600" height="520" fill="url(#fd-ph-banner)" />
        <circle cx="1480" cy="70" r="170" fill="#fff" fillOpacity=".06" />
        <circle cx="620" cy="500" r="200" fill="#fff" fillOpacity=".05" />
        <rect x="760" y="60" width="790" height="400" rx="36" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="6" strokeDasharray="22 16" />
        <g fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" transform="translate(1090 112)">
          <rect x="0" y="16" width="130" height="96" rx="18" />
          <path d="M42 16l10-16h26l10 16" />
          <circle cx="65" cy="64" r="24" />
        </g>
        <text x="1155" y="318" textAnchor="middle" fill="#fff" fontSize="68" fontWeight="800" fontFamily="inherit">Seu novo visual aqui</text>
        <text x="1155" y="384" textAnchor="middle" fill="#fff" fillOpacity=".85" fontSize="32" fontWeight="600" fontFamily="inherit">Envie a imagem do banner no painel</text>
      </svg>
    );
  }
  if (kind === 'placeholder-cover') {
    return (
      <svg className={`food-image food-image-placeholder ${className}`} viewBox="0 0 1600 600" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label ? `${label}: envie sua capa` : 'Envie sua capa'}>
        <defs>
          <linearGradient id="fd-ph-cover" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#38102f" />
            <stop offset=".6" stopColor="#7a1f3d" />
            <stop offset="1" stopColor="#f25c05" />
          </linearGradient>
        </defs>
        <rect width="1600" height="600" fill="url(#fd-ph-cover)" />
        <circle cx="1460" cy="90" r="190" fill="#fff" fillOpacity=".06" />
        <circle cx="150" cy="560" r="230" fill="#fff" fillOpacity=".05" />
        <rect x="330" y="70" width="940" height="460" rx="40" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="6" strokeDasharray="22 16" />
        <g fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" transform="translate(735 135)">
          <rect x="0" y="16" width="130" height="96" rx="18" />
          <path d="M42 16l10-16h26l10 16" />
          <circle cx="65" cy="64" r="24" />
        </g>
        <text x="800" y="355" textAnchor="middle" fill="#fff" fontSize="84" fontWeight="800" fontFamily="inherit">Seu novo visual aqui</text>
        <text x="800" y="430" textAnchor="middle" fill="#fff" fillOpacity=".85" fontSize="38" fontWeight="600" fontFamily="inherit">Envie a capa do seu restaurante no painel</text>
      </svg>
    );
  }
  // Produto sem foto: quadro neutro, sem imagem de exemplo.
  if (!kind || kind === 'none') {
    return (
      <span className={`food-image food-image-empty ${className}`} role="img" aria-label={label ? `${label} (sem foto)` : 'Sem foto'}>
        <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
        </svg>
        <small>Sem foto</small>
      </span>
    );
  }
  if (kind === 'drink') {
    return (
      <img
        className={`food-image ${className}`}
        src="/images/store/drink-soda-can.webp"
        alt={label || 'Refrigerante lata'}
        loading="lazy"
        style={{ objectFit: 'cover' }}
      />
    );
  }
  return (
    <svg
      className={`food-image ${className}`}
      viewBox={regions[kind] || regions.burger}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label || kind}
    >
      <image href="/images/fooddf-reference-menu.webp" width="1672" height="941" />
    </svg>
  );
}
