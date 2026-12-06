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
      <image href="/images/fooddf-reference-menu.png" width="1672" height="941" />
    </svg>
  );
}
