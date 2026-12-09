/** Ícones das redes (traço simples, cores aplicadas no CSS de cada botão). */
export function InstagramIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function FacebookIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1Z" />
    </svg>
  );
}

export function TikTokIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v3a7 7 0 0 1-3.8-1.2v6.2c0 3.4-2.4 5.7-5.6 5.7-3.1 0-5.6-2.4-5.6-5.5 0-3.4 2.9-5.8 6.4-5.4v3.1c-1.7-.4-3.3.7-3.3 2.3 0 1.4 1.1 2.4 2.5 2.4 1.5 0 2.6-1 2.6-2.9V3h2.9Z" />
    </svg>
  );
}

type Links = { instagram: string; facebook: string; tiktok: string };

/** Card "Acesse nossas redes sociais" (acima do "Seu pedido"). */
export function SocialCard({ links, restaurantName }: { links: Links; restaurantName: string }) {
  const items = [
    { key: 'instagram', url: links.instagram, label: 'Instagram', Icon: InstagramIcon },
    { key: 'tiktok', url: links.tiktok, label: 'TikTok', Icon: TikTokIcon },
    { key: 'facebook', url: links.facebook, label: 'Facebook', Icon: FacebookIcon },
  ].filter(i => i.url);
  if (!items.length) return null;
  return (
    <section className="social-card" aria-label={`Redes sociais de ${restaurantName}`}>
      <div className="social-card-head">
        <strong>Acesse nossas redes sociais</strong>
        <small>Novidades, promoções e bastidores do {restaurantName}</small>
      </div>
      <div className="social-card-links">
        {items.map(({ key, url, label, Icon }) => (
          <a key={key} href={url} target="_blank" rel="noopener noreferrer" className={`social-btn is-${key}`} aria-label={`${label} de ${restaurantName}`}>
            <Icon size={18} />
            <span>{label}</span>
          </a>
        ))}
      </div>
    </section>
  );
}

/** Versão compacta para o cabeçalho da loja no celular. */
export function SocialInline({ links, restaurantName }: { links: Links; restaurantName: string }) {
  const items = [
    { key: 'instagram', url: links.instagram, label: 'Instagram', Icon: InstagramIcon },
    { key: 'tiktok', url: links.tiktok, label: 'TikTok', Icon: TikTokIcon },
    { key: 'facebook', url: links.facebook, label: 'Facebook', Icon: FacebookIcon },
  ].filter(i => i.url);
  if (!items.length) return null;
  return (
    <div className="store-social-inline" aria-label={`Redes sociais de ${restaurantName}`}>
      {items.map(({ key, url, label, Icon }) => (
        <a key={key} href={url} target="_blank" rel="noopener noreferrer" className={`social-btn is-${key}`} aria-label={`${label} de ${restaurantName}`}>
          <Icon size={16} />
          <span>{label}</span>
        </a>
      ))}
    </div>
  );
}
