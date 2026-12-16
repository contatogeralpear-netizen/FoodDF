// Conteúdo editorial da página inicial (SEO, copy e dados estruturados).
// As respostas do FAQ alimentam tanto o HTML visível quanto o schema FAQPage: mantenha os dois iguais.
import { MASTER_PLAN_OPTIONS } from '@/lib/domain';

export const SIGNUP_HREF = '/painel?cadastro=1';
export const DEMO_HREF = '/restaurantes/brasa-burger';

const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const HOME_PLANS = MASTER_PLAN_OPTIONS.map(plan => ({
  id: plan.id,
  name: plan.monthlyPrice === 0 ? 'Grátis' : plan.itemLimit ? `Até ${plan.itemLimit} itens` : 'Ilimitado',
  price: plan.monthlyPrice === 0 ? 'R$ 0' : brl(plan.monthlyPrice),
  period: plan.monthlyPrice === 0 ? 'para sempre' : 'por mês',
  limit: plan.itemLimit ? `Até ${plan.itemLimit} itens no cardápio` : 'Itens ilimitados no cardápio',
  pitch: plan.monthlyPrice === 0
    ? 'Coloque no ar os pratos que mais vendem e teste com clientes reais.'
    : plan.itemLimit === 20
      ? 'Para lanchonetes e cardápios enxutos que já vendem todo dia.'
      : plan.itemLimit === 50
        ? 'Cardápio completo, com categorias, adicionais e pizzas.'
        : 'Tudo liberado: reservas online, chat com clientes, lucro real por prato e redes sociais no cardápio.',
  highlight: plan.itemLimit === null,
}));

const [, plan20, plan50, planUnlimited] = MASTER_PLAN_OPTIONS;

export const HOME_FAQ = [
  {
    question: 'O que é o FOODDF?',
    answer: 'O FOODDF é uma plataforma brasileira de cardápios digitais. O restaurante publica o cardápio com fotos e preços, e o cliente monta o pedido e envia direto para o WhatsApp do restaurante, que confirma o pedido, o prazo e o pagamento.',
  },
  {
    question: 'O FOODDF cobra comissão sobre os pedidos?',
    answer: 'Não. Nenhum plano tem comissão por pedido. O restaurante paga, no máximo, uma mensalidade fixa se quiser mais de 10 itens ou os recursos do plano Ilimitado. Todo o valor do pedido fica com o restaurante.',
  },
  {
    question: 'Quanto custa criar um cardápio digital no FOODDF?',
    answer: `Nada para até 10 itens. Para cardápios maiores, há planos mensais opcionais: ${brl(plan20.monthlyPrice)} (até 20 itens), ${brl(plan50.monthlyPrice)} (até 50 itens) e ${brl(planUnlimited.monthlyPrice)} (itens ilimitados, com reservas, chat e gestão financeira). Os planos podem ser cancelados a qualquer momento.`,
  },
  {
    question: 'O cliente precisa baixar aplicativo ou criar conta?',
    answer: 'Não. O cardápio abre no navegador do celular ou do computador. O cliente informa nome e WhatsApp apenas para aquele pedido e envia tudo com um toque.',
  },
  {
    question: 'Como o restaurante recebe o pagamento?',
    answer: 'Direto do cliente: Pix na conta do próprio restaurante, dinheiro ou cartão na entrega, conforme as formas que a loja aceitar. O FOODDF não intermedia o pagamento nem retém repasses.',
  },
  {
    question: 'Quem faz a entrega dos pedidos?',
    answer: 'O próprio restaurante, com a equipe ou o parceiro de entrega dele. Quando a loja oferece, o cliente também pode escolher retirar o pedido no local.',
  },
  {
    question: 'O FOODDF funciona na minha cidade?',
    answer: 'Restaurantes de qualquer cidade do Brasil podem criar o cardápio. Para pedir, o cliente escolhe o estado e a cidade e vê as lojas publicadas na região.',
  },
  {
    question: 'Pedir comida pelo WhatsApp é seguro?',
    answer: 'Sim, desde que você confira o restaurante e o nome do recebedor do Pix antes de pagar e envie o comprovante na conversa com a loja. O guia de pedidos seguros pelo WhatsApp do FOODDF mostra o passo a passo.',
  },
] as const;

export const HOME_FEATURED_GUIDES = [
  'como-vender-delivery-sem-ifood',
  'quanto-custa-cardapio-digital',
  'como-montar-cardapio-digital-gratis',
  'como-pedir-pelo-whatsapp-com-seguranca',
] as const;
