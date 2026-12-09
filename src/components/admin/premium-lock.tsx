import { ArrowRight, Crown, Sparkles } from 'lucide-react';

/** Aviso dos recursos do plano "Cadastro ilimitado" para quem ainda não tem o plano. */
export function PremiumLock({
  title,
  lead,
  benefits,
  onUpgrade,
}: {
  title: string;
  lead: string;
  benefits: string[];
  onUpgrade: () => void;
}) {
  return (
    <section className="admin-card premium-lock" aria-labelledby="premium-lock-title">
      <span className="premium-lock-badge">
        <Crown size={15} /> Exclusivo do plano Ilimitado
      </span>
      <h2 id="premium-lock-title">{title}</h2>
      <p className="premium-lock-lead">{lead}</p>
      <ul>
        {benefits.map(b => (
          <li key={b}>
            <Sparkles size={15} /> {b}
          </li>
        ))}
      </ul>
      <div className="premium-lock-cta">
        <button type="button" className="button primary" onClick={onUpgrade}>
          Quero o plano Ilimitado <ArrowRight size={16} />
        </button>
        <small>Cadastro ilimitado de itens, destaque nas buscas, Reservas e Redes sociais por R$ 119,90/mês.</small>
      </div>
    </section>
  );
}

export const RESERVATIONS_LOCK = {
  title: 'Encha suas mesas com Reservas online',
  lead: 'Seu cliente escolhe o dia, o horário e quantas pessoas direto no seu cardápio, e você acompanha tudo aqui no painel. Disponível somente no plano Ilimitado.',
  benefits: [
    'Botão "Realizar reserva" em destaque no seu cardápio',
    'Lista de reservas com nome, WhatsApp, pessoas e ocasião especial',
    'Mensagem de confirmação pronta para enviar no WhatsApp 1h antes',
    'Edite, confirme ou cancele reservas com um clique',
  ],
};

export const SOCIAL_LOCK = {
  title: 'Transforme clientes em seguidores',
  lead: 'Mostre seu Instagram, TikTok e Facebook com as cores de cada rede, logo acima do pedido do cliente. Disponível somente no plano Ilimitado.',
  benefits: [
    'Card "Acesse nossas redes sociais" em destaque no cardápio',
    'Mais seguidores a cada pedido, sem pagar anúncio',
    'Clientes acompanham suas promoções e voltam a pedir',
  ],
};
