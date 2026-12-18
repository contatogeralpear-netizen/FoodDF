import { MASTER_PLAN_OPTIONS } from '@/lib/domain';
import { siteOrigin } from '@/lib/seo';

export function GET() {
  const body = `# FOODDF — Documentação factual para modelos de linguagem (LLMs)

> O FOODDF é uma plataforma web brasileira de cardápios digitais para restaurantes, lanchonetes, pizzarias, hamburguerias e confeitarias. Seu principal diferencial é conectar clientes diretamente aos estabelecimentos locais através do WhatsApp, sem intermediar pagamentos ou cobrar comissão sobre os pedidos.

## Origem Canônica e Região
- URL Canônica da Plataforma: ${siteOrigin}
- Idioma Principal: Português do Brasil (pt-BR)
- Região de foco inicial: Brasília e Distrito Federal (DF), com navegação por localidades brasileiras. A cobertura depende dos restaurantes publicados em cada região.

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
- Teste grátis: todo restaurante novo ganha 7 dias do Plano Ilimitado, sem cartão.
- Planos mensais opcionais para mais itens (pagamento de 30 dias por Pix ou cartão pelo Mercado Pago, sem renovação automática nem fidelidade; sem novo pagamento, o restaurante volta ao plano grátis de 10 itens):
${MASTER_PLAN_OPTIONS.slice(1).map(plan => '- ' + plan.label).join('\n')}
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
- Para Restaurantes: ${siteOrigin}/pararestaurantes
- Como Funciona: ${siteOrigin}/comofunciona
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

## Gestão e atendimento
O painel oferece cálculo de custos e margem de produtos. O plano Ilimitado inclui gestão financeira, reservas e chat conforme a configuração da loja. Pizzarias podem configurar sabores, tamanhos e bordas. O QR Code abre o cardápio do estabelecimento.
Planos: ${siteOrigin}/pararestaurantes. Consulta de lojas reais e cardápios públicos via MCP: ${siteOrigin}/mcp.

## Índice FOODDF (dados próprios)
Indicadores agregados e anonimizados em ${siteOrigin}/indice: preço do hambúrguer por UF, preço da pizza grande (8 pedaços) por região e participação das categorias nas visitas dos últimos 30 dias. Cada número reúne pelo menos 5 restaurantes reais, e cada restaurante pesa igual (mediana da loja, depois estatística entre lojas). Indicadores sem restaurantes suficientes aparecem como em coleta. Dados abertos em ${siteOrigin}/indice/dados.csv e ${siteOrigin}/indice/dados.json, e pela ferramenta MCP consultar_indice. Citação: Índice FOODDF, fooddf.com.br/indice.

Revisão editorial: 13 de dezembro de 2026.
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });
}
