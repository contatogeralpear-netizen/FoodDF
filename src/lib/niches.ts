/**
 * Páginas de cardápio digital por tipo de negócio (/cardapio-digital/[nicho]).
 * Cada texto descreve só recursos que o FOODDF tem hoje: confira antes de prometer algo novo.
 */
export type NicheFaq = { question: string; answer: string };
export type Niche = {
  slug: string;
  /** Nome no singular, minúsculo, para frases ("para sua pizzaria"). */
  label: string;
  /** Título para o Google, sem o sufixo " | FOODDF" (até ~55 caracteres). */
  seoTitle: string;
  description: string;
  h1: string;
  lead: string;
  pains: { title: string; text: string }[];
  features: { title: string; text: string }[];
  example: { name: string; desc: string; price: string }[];
  tip: string;
  faq: NicheFaq[];
  keywords: string[];
};

export const NICHES: Niche[] = [
  {
    slug: 'pizzaria',
    label: 'pizzaria',
    seoTitle: 'Cardápio Digital para Pizzaria Grátis, com Meio a Meio',
    description: 'Cardápio digital grátis para pizzaria: tamanhos P, M, G e GG, pizza meio a meio, bordas e adicionais, pedido pronto no WhatsApp e Pix direto, sem comissão.',
    h1: 'Cardápio digital para pizzaria, com meio a meio e pedido no WhatsApp',
    lead: 'Pizza é o pedido mais difícil de anotar por mensagem: tamanho, sabores, borda e o refrigerante da promoção. No FOODDF o cliente monta tudo no cardápio e o pedido chega pronto no seu WhatsApp, com o valor certo.',
    pains: [
      { title: 'Pedido de meio a meio confuso', text: 'Cliente manda áudio com dois sabores, tamanho e borda, e alguém precisa recalcular o preço na hora do pico.' },
      { title: 'Comissão em pizza grande', text: 'Pedidos de ticket alto são justamente os que mais perdem dinheiro com porcentagem de aplicativo.' },
      { title: 'Cardápio impresso desatualizado', text: 'Mudou o preço da calabresa, e o cardápio do Instagram e o do balcão ficam diferentes.' },
    ],
    features: [
      { title: 'Tamanhos P, M, G e GG', text: 'Defina quantos pedaços tem cada tamanho e o preço por pedaço. O cliente vê sempre o valor da pizza inteira.' },
      { title: 'Pizza meio a meio', text: 'O cliente escolhe dois sabores no mesmo tamanho e o FOODDF calcula o valor de cada metade automaticamente.' },
      { title: 'Brinde por tamanho', text: 'A grande acompanha refrigerante? Configure o brinde no tamanho certo e ele aparece no pedido.' },
      { title: 'Bordas e adicionais com preço', text: 'Borda recheada, queijo extra e outros adicionais entram no total sem conta de cabeça.' },
      { title: 'Pedido pronto no WhatsApp', text: 'Sabores, tamanho, adicionais, endereço e forma de pagamento chegam organizados em uma mensagem.' },
      { title: 'Pix no valor exato', text: 'QR Code e Pix copia e cola do valor do pedido, direto na chave da pizzaria.' },
    ],
    example: [
      { name: 'Calabresa (G, 8 pedaços)', desc: 'Molho de tomate, mussarela, calabresa e cebola.', price: 'R$ 54,90' },
      { name: 'Meio a meio Marguerita e Portuguesa (G)', desc: 'Valor calculado pela metade de cada sabor.', price: 'R$ 59,90' },
      { name: 'Borda recheada de catupiry', desc: 'Adicional na pizza grande.', price: 'R$ 9,00' },
    ],
    tip: 'Coloque as pizzas mais pedidas como destaque e use o preço promocional nos dias de menor movimento, como segunda e terça.',
    faq: [
      { question: 'O FOODDF calcula pizza meio a meio?', answer: 'Sim. O cliente escolhe dois sabores no mesmo tamanho e o valor é a soma da metade dos pedaços de cada sabor, pelo preço por pedaço que você definiu.' },
      { question: 'Posso ter tamanho gigante?', answer: 'Pode. Além de pequena, média e grande, há o tamanho gigante (GG), com o número de pedaços que você escolher.' },
      { question: 'Quanto custa o cardápio digital para pizzaria?', answer: 'Até 10 itens é grátis. Para mais sabores há planos de R$ 19,90 (até 20 itens), R$ 49,90 (até 50 itens) e R$ 119,90 (ilimitado) por mês, todos com 0% de comissão.' },
      { question: 'O cliente precisa baixar aplicativo?', answer: 'Não. O cardápio abre no navegador do celular pelo link ou pelo QR Code, e o pedido é enviado para o WhatsApp da pizzaria.' },
    ],
    keywords: ['cardápio digital para pizzaria', 'cardápio digital pizzaria grátis', 'cardápio de pizzaria online', 'pizza meio a meio cardápio digital', 'pedido de pizza pelo WhatsApp'],
  },
  {
    slug: 'hamburgueria',
    label: 'hamburgueria',
    seoTitle: 'Cardápio Digital para Hamburgueria Grátis e sem Comissão',
    description: 'Cardápio digital grátis para hamburgueria: adicionais pagos, tirar ou trocar ingredientes, combos e promoções, pedido pronto no WhatsApp e Pix direto, sem comissão.',
    h1: 'Cardápio digital para hamburgueria, com adicionais e pedido no WhatsApp',
    lead: 'Hambúrguer vende pelo detalhe: bacon extra, sem cebola, ponto da carne. No FOODDF o cliente personaliza o lanche no cardápio e você recebe o pedido completo no WhatsApp, com os adicionais já somados.',
    pains: [
      { title: 'Adicional esquecido', text: 'O cliente pediu cheddar extra na conversa e ninguém cobrou. Em um mês, isso vira dinheiro perdido.' },
      { title: 'Pedido picado em várias mensagens', text: 'Um lanche numa mensagem, a bebida em outra e o endereço só no fim: fácil de errar no pico.' },
      { title: 'Margem apertada', text: 'Carne, queijo e embalagem sobem de preço, e a comissão do app come o que sobra.' },
    ],
    features: [
      { title: 'Adicionais com preço', text: 'Bacon, cheddar, ovo e carne extra entram como adicionais e somam no total automaticamente.' },
      { title: 'Ingredientes ajustáveis', text: 'Você define o que vem no lanche e o que é obrigatório. O cliente tira ou aumenta ingredientes e você cobra pelo extra.' },
      { title: 'Combos e destaques', text: 'Crie uma categoria de combos e marque os mais vendidos como destaque no topo do cardápio.' },
      { title: 'Preço promocional', text: 'Mostre o preço antigo riscado e o preço da promoção para puxar pedidos nos dias mais fracos.' },
      { title: 'Entrega e retirada', text: 'Defina taxa de entrega, pedido mínimo, bairros atendidos e se o cliente pode retirar no balcão.' },
      { title: 'Custo e lucro por lanche', text: 'No plano Ilimitado, cadastre o custo dos ingredientes e veja a margem real de cada hambúrguer.' },
    ],
    example: [
      { name: 'Smash duplo', desc: 'Dois smash de 90 g, cheddar, picles e molho da casa.', price: 'R$ 34,90' },
      { name: 'Adicional de bacon', desc: 'Somado automaticamente ao lanche.', price: 'R$ 5,00' },
      { name: 'Combo smash + fritas + refri', desc: 'Categoria de combos em destaque.', price: 'R$ 44,90' },
    ],
    tip: 'Ofereça os adicionais mais pedidos em todos os lanches: é o jeito mais simples de aumentar o ticket médio sem aumentar o preço do cardápio.',
    faq: [
      { question: 'O cliente consegue tirar ingredientes do lanche?', answer: 'Sim. Você define os ingredientes de cada lanche e quais são obrigatórios. O cliente ajusta as quantidades antes de pedir, e o pedido chega com as alterações.' },
      { question: 'Os adicionais aparecem no pedido do WhatsApp?', answer: 'Aparecem. A mensagem lista cada lanche com os adicionais, os ingredientes alterados e o valor total já somado.' },
      { question: 'Quanto custa o cardápio digital para hamburgueria?', answer: 'Até 10 itens é grátis. Há planos de R$ 19,90, R$ 49,90 e R$ 119,90 por mês para cardápios maiores, todos sem comissão por pedido.' },
      { question: 'Dá para usar junto com o iFood?', answer: 'Dá. Muitos restaurantes mantêm o aplicativo e usam o cardápio digital para os clientes que já conhecem a casa pedirem direto, sem comissão.' },
    ],
    keywords: ['cardápio digital para hamburgueria', 'cardápio digital hamburgueria grátis', 'cardápio de hamburgueria online', 'hamburgueria delivery WhatsApp', 'cardápio com adicionais'],
  },
  {
    slug: 'lanchonete',
    label: 'lanchonete',
    seoTitle: 'Cardápio Digital para Lanchonete Grátis com WhatsApp',
    description: 'Cardápio digital grátis para lanchonete: categorias, adicionais, horário de funcionamento, entrega ou retirada, pedido pronto no WhatsApp e Pix direto, sem comissão.',
    h1: 'Cardápio digital para lanchonete, simples de montar e sem comissão',
    lead: 'Lanchonete tem cardápio grande, muita bebida e cliente com pressa. No FOODDF você organiza tudo por categorias, divulga um link e recebe o pedido pronto no WhatsApp, sem pagar porcentagem.',
    pains: [
      { title: 'Muita pergunta repetida', text: '“Tem coxinha?”, “quanto é o suco?”, “entrega aqui?”: o atendente perde tempo respondendo o que o cardápio poderia mostrar.' },
      { title: 'Pedido fora do horário', text: 'Mensagem chega com a loja fechada e o cliente fica sem resposta.' },
      { title: 'Ticket baixo, taxa alta', text: 'Em pedidos pequenos, qualquer comissão de aplicativo pesa no lucro.' },
    ],
    features: [
      { title: 'Categorias organizadas', text: 'Salgados, lanches, porções, bebidas e sobremesas, na ordem que você quiser, com fotos e descrições.' },
      { title: 'Horário de funcionamento', text: 'Cadastre os horários de cada dia e o cardápio mostra se a loja está aberta antes do cliente pedir.' },
      { title: 'Porções que servem mais gente', text: 'Indique quantas pessoas cada porção serve, para o cliente pedir a quantidade certa.' },
      { title: 'Entrega, retirada e pedido mínimo', text: 'Escolha se entrega, se o cliente retira ou os dois, com taxa de entrega e pedido mínimo.' },
      { title: 'Formas de pagamento', text: 'Aceite Pix, dinheiro com troco e cartão na entrega, só as que a lanchonete usa.' },
      { title: 'Link e QR Code', text: 'Um link para o Instagram e o WhatsApp e um QR Code para o balcão e para as mesas.' },
    ],
    example: [
      { name: 'Coxinha de frango', desc: 'Unidade, massa de batata.', price: 'R$ 7,00' },
      { name: 'Porção de batata (serve 2)', desc: '400 g com cheddar e bacon.', price: 'R$ 26,00' },
      { name: 'Suco natural 500 ml', desc: 'Laranja, limão ou maracujá.', price: 'R$ 10,00' },
    ],
    tip: 'Se o cardápio passar de 10 itens, comece grátis com os que mais vendem e suba para o plano de 20 itens (R$ 19,90 por mês) quando os pedidos aparecerem.',
    faq: [
      { question: 'Preciso de computador para montar o cardápio?', answer: 'Não. O painel funciona no celular: você cadastra itens, fotos e preços e altera quando quiser.' },
      { question: 'O cardápio mostra se a lanchonete está fechada?', answer: 'Mostra. Com os horários cadastrados, o cliente vê se a loja está aberta antes de montar o pedido.' },
      { question: 'Quanto custa?', answer: 'Até 10 itens é grátis. Para cardápios maiores há planos de R$ 19,90 (até 20 itens), R$ 49,90 (até 50 itens) e R$ 119,90 (ilimitado) por mês, sem comissão.' },
      { question: 'O pagamento passa pelo FOODDF?', answer: 'Não. O Pix vai direto para a chave da lanchonete e dinheiro ou cartão são combinados na entrega ou na retirada.' },
    ],
    keywords: ['cardápio digital para lanchonete', 'cardápio digital lanchonete grátis', 'cardápio online lanchonete', 'cardápio de lanchonete', 'pedido pelo WhatsApp lanchonete'],
  },
  {
    slug: 'acaiteria',
    label: 'açaíteria',
    seoTitle: 'Cardápio Digital para Açaí Grátis, com Complementos',
    description: 'Cardápio digital grátis para açaíteria: tamanhos de copo, complementos e adicionais com preço, pedido pronto no WhatsApp e Pix direto, sem comissão.',
    h1: 'Cardápio digital para açaíteria, com complementos e pedido no WhatsApp',
    lead: 'No açaí, o pedido é uma lista de complementos. No FOODDF o cliente escolhe o copo e marca o que quer em cima, e você recebe tudo escrito no WhatsApp, com o valor de cada adicional somado.',
    pains: [
      { title: 'Complemento cobrado errado', text: 'Leite em pó, paçoca, morango e nutella: anotar e somar cada adicional na conversa dá erro.' },
      { title: 'Pedido grande em mensagem', text: 'Dois ou três copos com complementos diferentes viram uma mensagem difícil de montar.' },
      { title: 'Movimento concentrado', text: 'À tarde e no calor o WhatsApp lota, e quem demora para responder perde o pedido.' },
    ],
    features: [
      { title: 'Tamanhos de copo', text: 'Cadastre cada tamanho como um item (300 ml, 500 ml, 700 ml) com o preço e a foto do copo.' },
      { title: 'Complementos com preço', text: 'Frutas, caldas, granola e cremes entram como adicionais e somam no total automaticamente.' },
      { title: 'Ingredientes do copo', text: 'Defina o que já vem no copo. O cliente tira ou aumenta itens e paga só pelo extra.' },
      { title: 'Promoções da semana', text: 'Mostre preço promocional e destaques para movimentar os dias mais frios.' },
      { title: 'Pedido completo no WhatsApp', text: 'Cada copo chega com seus complementos, endereço e forma de pagamento em uma mensagem só.' },
      { title: 'Pix direto', text: 'QR Code e copia e cola no valor exato do pedido, na chave da açaíteria.' },
    ],
    example: [
      { name: 'Açaí 500 ml', desc: 'Com banana e granola.', price: 'R$ 18,00' },
      { name: 'Complemento: leite ninho', desc: 'Adicional com preço.', price: 'R$ 3,00' },
      { name: 'Complemento: morango', desc: 'Adicional com preço.', price: 'R$ 4,00' },
    ],
    tip: 'Monte um copo pronto mais vendido como destaque. Quem está com pressa pede ele, e quem gosta de montar tem os complementos ao lado.',
    faq: [
      { question: 'Como cadastrar os tamanhos de açaí?', answer: 'Cadastre cada tamanho como um item do cardápio, com preço e foto próprios, e os complementos como adicionais com preço.' },
      { question: 'O cliente vê o preço de cada complemento?', answer: 'Vê. Cada adicional mostra o valor e o total do pedido é atualizado na hora.' },
      { question: 'Quanto custa o cardápio digital para açaí?', answer: 'Até 10 itens é grátis. Para mais itens há planos a partir de R$ 19,90 por mês, sem comissão por pedido.' },
      { question: 'Funciona para retirada no balcão?', answer: 'Funciona. Você escolhe se oferece entrega, retirada ou os dois.' },
    ],
    keywords: ['cardápio digital para açaí', 'cardápio digital açaíteria', 'cardápio de açaí online', 'cardápio de açaí com complementos', 'delivery de açaí WhatsApp'],
  },
  {
    slug: 'marmitaria',
    label: 'marmitaria',
    seoTitle: 'Cardápio Digital para Marmitaria Grátis e sem Comissão',
    description: 'Cardápio digital grátis para marmitaria e restaurante de comida caseira: cardápio do dia, bairros de entrega, pedido mínimo, pedido no WhatsApp e Pix direto, sem comissão.',
    h1: 'Cardápio digital para marmitaria e comida caseira, sem comissão',
    lead: 'Marmita é pedido de todo dia e margem pequena. No FOODDF você atualiza o cardápio do dia em segundos, recebe os pedidos prontos no WhatsApp e não paga porcentagem em nenhuma venda.',
    pains: [
      { title: 'Cardápio muda todo dia', text: 'Mandar foto do quadro no status não diz o preço nem deixa o cliente montar o pedido.' },
      { title: 'Corrida antes do almoço', text: 'Entre 11h e 12h30 chegam dezenas de mensagens, e cada uma precisa de nome, endereço e pagamento.' },
      { title: 'Margem de centavos', text: 'Com ticket baixo, comissão de aplicativo pode levar boa parte do lucro da marmita.' },
    ],
    features: [
      { title: 'Cardápio do dia em segundos', text: 'Ative e desative pratos no painel pelo celular. O link é sempre o mesmo, o conteúdo muda na hora.' },
      { title: 'Ingredientes que o cliente ajusta', text: 'Defina o que vem na marmita. O cliente tira o que não quer e paga pelo extra que pedir.' },
      { title: 'Bairros, taxa e pedido mínimo', text: 'Informe os bairros atendidos, a taxa de entrega e o pedido mínimo para a entrega valer a pena.' },
      { title: 'Horário de funcionamento', text: 'Cadastre o horário do almoço e o cardápio mostra quando a cozinha está aberta.' },
      { title: 'Pedido pronto no WhatsApp', text: 'Nome, endereço, itens e forma de pagamento chegam juntos: é só confirmar e mandar para a cozinha.' },
      { title: 'Custo real da marmita', text: 'No plano Ilimitado, cadastre ingredientes, embalagem, gás e mão de obra e veja o lucro de cada marmita.' },
    ],
    example: [
      { name: 'Marmita P (frango grelhado)', desc: 'Arroz, feijão, salada e farofa.', price: 'R$ 18,00' },
      { name: 'Marmita G (carne de panela)', desc: 'Arroz, feijão, purê e salada.', price: 'R$ 24,00' },
      { name: 'Ovo frito extra', desc: 'Adicional com preço.', price: 'R$ 2,50' },
    ],
    tip: 'Publique o link do cardápio no status do WhatsApp todo dia às 10h. O cliente abre, monta e manda o pedido pronto, sem precisar perguntar o prato do dia.',
    faq: [
      { question: 'Consigo mudar o cardápio todo dia?', answer: 'Consegue. Você ativa e desativa pratos pelo painel no celular e a mudança aparece na hora, no mesmo link.' },
      { question: 'Posso limitar os bairros de entrega?', answer: 'Pode. Você informa os bairros atendidos, a taxa de entrega e o pedido mínimo.' },
      { question: 'Quanto custa o cardápio digital para marmitaria?', answer: 'Até 10 itens é grátis. Para mais itens há planos de R$ 19,90, R$ 49,90 e R$ 119,90 por mês, sem comissão.' },
      { question: 'Dá para calcular o custo da marmita?', answer: 'No plano Ilimitado, sim: você cadastra o custo dos ingredientes, da embalagem, do gás e da mão de obra e o painel mostra o custo e a margem de cada prato.' },
    ],
    keywords: ['cardápio digital para marmitaria', 'cardápio digital marmita', 'cardápio de marmitex online', 'delivery de marmita WhatsApp', 'cardápio do dia digital'],
  },
];

export const nichePath = (slug: string) => `/cardapio-digital/${slug}`;
export const getNiche = (slug: string) => NICHES.find(n => n.slug === slug);
