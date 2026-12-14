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
        <small>Cadastro ilimitado de itens, destaque nas buscas, Reservas, WhatsApp no cardápio, Redes sociais, Custos e margem de lucro e Financeiro por R$ 119,90/mês.</small>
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

export const WHATSAPP_LOCK = {
  title: 'Converse com seus clientes pelo WhatsApp interno do cardápio',
  lead: 'Um balão do WhatsApp fica no canto do seu cardápio. O cliente informa o número dele e conversa com você em tempo real, dentro do site: as mensagens ficam no painel, não no aplicativo WhatsApp. Disponível somente no plano Ilimitado.',
  benefits: [
    'Balão do WhatsApp no canto do cardápio, no celular e no computador',
    'Todas as conversas no menu WhatsApp do painel, com aviso de mensagem nova',
    'Respostas rápidas prontas para horário, pagamento e entrega',
    'Número do cliente salvo na conversa, para abrir no seu WhatsApp quando quiser',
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

export const FINANCE_LOCK = {
  title: 'Descubra quanto você realmente lucra',
  lead: 'Veja faturamento, custo e lucro líquido de cada venda, por dia, produto e categoria, com gráficos e filtros. Disponível somente no plano Ilimitado.',
  benefits: [
    'Lucro líquido real, já com custos de ingredientes, embalagem, energia, gás e mão de obra',
    'Gráfico diário de vendas e lucro, com filtros por período, categoria e produto',
    'Ranking dos produtos e categorias que mais dão lucro (e dos que dão prejuízo)',
    'Margem média e ticket médio para decidir promoções e preços com segurança',
  ],
};

export const COSTS_LOCK = {
  title: 'Custos e margem de lucro',
  lead: 'Informe quanto paga em ingredientes, embalagem, energia, gás e mão de obra, e o FOODDF calcula o custo real, sugere o preço ideal e mostra sua margem. Disponível somente no plano Ilimitado.',
  benefits: [
    'Custo real por unidade de cada produto',
    'Preço sugerido pela margem de lucro que você deseja',
    'Calculadoras de energia, gás e hora de trabalho',
  ],
};
