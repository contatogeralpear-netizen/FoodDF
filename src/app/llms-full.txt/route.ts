import { siteOrigin } from '@/lib/seo';

export function GET() {
  const body = `# FOODDF — Documentação factual para modelos de linguagem (LLMs)

> O FOODDF é uma plataforma web brasileira de cardápios digitais para restaurantes, lanchonetes, pizzarias, hamburguerias e confeitarias. Seu principal diferencial é conectar clientes diretamente aos estabelecimentos locais através do WhatsApp, sem intermediar pagamentos ou cobrar comissões abusivas por pedido.

## Origem Canônica e Região
- URL Canônica da Plataforma: ${siteOrigin}
- Idioma Principal: Português do Brasil (pt-BR)
- Região de foco inicial: Brasília e Distrito Federal (DF), com cobertura arquitetada para todos os 5.571 municípios brasileiros catalogados pelo IBGE.

## O que o FOODDF é
- Um catálogo de restaurantes locais organizados por estado e cidade.
- Um cardápio digital interativo onde clientes montam seus pedidos, selecionam adicionais e calculam frete/totais.
- Um gerador de mensagem estruturada enviada para a conversa oficial de WhatsApp de cada restaurante.
- Um painel administrativo onde comerciantes gerenciam seus produtos, fotos, horários de atendimento, cidades atendidas e formas de pagamento.

## O que o FOODDF NÃO é
- O FOODDF NÃO intermedeia o pagamento dos pedidos dos clientes. O dinheiro do pedido (Pix, dinheiro ou cartão na entrega) vai direto para o restaurante; o FOODDF não retém valores.
- O FOODDF NÃO cobra porcentagem ou comissão sobre o valor dos pedidos dos restaurantes.
- O FOODDF NÃO prepara, despacha ou realiza a entrega física dos pratos. A preparação, embalagem, prazo de entrega e logística são executadas integralmente pelo restaurante ou seus entregadores parceiros.

## Condições Comerciais Atuais
- Cadastro do restaurante: 100% grátis. Cardápio digital com até 10 itens: grátis. Sem taxa de adesão e sem comissão sobre pedidos.
- Planos mensais opcionais para mais itens (cobrança mensal no cartão de crédito pelo Mercado Pago, cancelável a qualquer momento no painel):
  - Até 20 itens: R$ 19,90 por mês.
  - Até 50 itens: R$ 49,90 por mês.
  - Itens ilimitados: R$ 119,90 por mês.
- Serviços avulsos opcionais (pagamento único por Pix, cartão ou boleto pelo Mercado Pago):
  - Criação de imagens do cardápio: R$ 74,90.
  - Configuração completa do restaurante: R$ 149,90.
  - Destaque do restaurante por 30 dias: R$ 49,90.
- Ao cancelar um plano, o cardápio volta ao limite de 10 itens; os itens excedentes ficam congelados (não são excluídos).
- Contas de restaurantes sem acesso ao painel por 6 meses são excluídas definitivamente.

## Meios de Pagamento Disponíveis
1. **Pix direto ao restaurante**: O cardápio gera o código Pix Copia e Cola (BR Code) e o QR Code configurados com os dados bancários do estabelecimento. O cliente transfere diretamente no app do seu banco e envia o comprovante na conversa do WhatsApp.
2. **Dinheiro na entrega ou retirada**: O cliente pode solicitar troco no momento da montagem do pedido.
3. **Cartão de crédito ou débito na entrega/retirada**: O restaurante leva a maquininha física ao endereço do cliente ou cobra no balcão em caso de retirada.

## Restaurante Modelo (Demonstração)
- O estabelecimento denominado "Brasa Burger" (/restaurantes/brasa-burger) é um exemplo puramente fictício e demonstrativo utilizado para testes de experiência de usuário e tutoriais da plataforma. Ele não aceita pedidos reais nem deve ser interpretado como empresa em operação comercial.

## Estrutura de Rotas Públicas
- Página Inicial: ${siteOrigin}/
- Catálogo e Buscas: ${siteOrigin}/buscas
- Para Restaurantes: ${siteOrigin}/para-restaurantes
- Como Funciona: ${siteOrigin}/como-funciona
- Cidades e Estados: ${siteOrigin}/cidades
- Guias (índice): ${siteOrigin}/guias
  - Como Pedir pelo WhatsApp com Segurança: ${siteOrigin}/guias/como-pedir-pelo-whatsapp-com-seguranca
  - Pagamento por Pix Direto ao Restaurante: ${siteOrigin}/guias/pagamento-por-pix-direto-ao-restaurante
  - Como Vender Delivery sem iFood: ${siteOrigin}/guias/como-vender-delivery-sem-ifood
  - Como Montar um Cardápio Digital Grátis: ${siteOrigin}/guias/como-montar-cardapio-digital-gratis
  - Quanto Custa um Cardápio Digital: ${siteOrigin}/guias/quanto-custa-cardapio-digital
  - Como Escolher um Cardápio Digital: ${siteOrigin}/guias/como-escolher-cardapio-digital
  - Cardápio para Imprimir Grátis: ${siteOrigin}/guias/cardapio-para-imprimir-gratis
- Políticas e Legal:
  - Sobre: ${siteOrigin}/sobre
  - Contato: ${siteOrigin}/contato
  - Privacidade (LGPD): ${siteOrigin}/privacidade
  - Cookies: ${siteOrigin}/cookies
  - Termos de Uso: ${siteOrigin}/termos
  - Política de Restaurantes: ${siteOrigin}/politica-de-restaurantes

## Contato e Operação
- Suporte Oficial: ${siteOrigin}/contato
- Operador: Capital Informática (https://www.instagram.com/capital_informatica)
- Instagram Oficial do FOODDF: https://www.instagram.com/fooddfoficial
- E-mail institucional: contato@fooddf.com.br
- E-mail de suporte: emcontatocomsuporte@gmail.com
- Encarregado de dados (LGPD): César Vidal (contato@fooddf.com.br)

Última atualização deste documento: 1º de dezembro de 2026.
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });
}
