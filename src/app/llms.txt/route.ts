import { siteOrigin } from '@/lib/seo';

export function GET() {
  const body = `# FOODDF

> Plataforma brasileira de cardápios digitais onde clientes encontram restaurantes por estado e cidade, exploram pratos e realizam o pedido diretamente pelo WhatsApp do estabelecimento.

## Páginas principais

- [Página inicial](${siteOrigin}/): Encontre restaurantes por estado e cidade, veja cardápios e envie pedidos pelo WhatsApp.
- [Buscar restaurantes](${siteOrigin}/buscas): Catálogo público com filtros de estados, cidades e ordenação.
- [Para restaurantes](${siteOrigin}/para-restaurantes): Cadastro 100% grátis e cardápio digital grátis com até 10 itens, sem comissão; planos mensais opcionais e pagos para mais itens.
- [Como funciona](${siteOrigin}/como-funciona): Passo a passo detalhado para clientes e restaurantes realizarem pedidos.
- [Cidades e estados](${siteOrigin}/cidades): Restaurantes organizados por estado e cidade.

## Integrações

- [Índice FOODDF](${siteOrigin}/indice): preço do hambúrguer, da pizza grande por região e categorias mais procuradas, agregados e anonimizados. Dados em ${siteOrigin}/indice/dados.csv e ${siteOrigin}/indice/dados.json.
- Servidor MCP de consulta pública (Streamable HTTP): ${siteOrigin}/mcp
- Gestão de custos, margem, reservas e atendimento: ${siteOrigin}/para-restaurantes

## Guias informativos

- [Todos os guias](${siteOrigin}/guias): Índice com os guias práticos do FOODDF.
- [Como pedir comida pelo WhatsApp com segurança](${siteOrigin}/guias/como-pedir-pelo-whatsapp-com-seguranca): Boas práticas e segurança em pedidos de delivery pelo WhatsApp.
- [Pagamento por Pix direto ao restaurante](${siteOrigin}/guias/pagamento-por-pix-direto-ao-restaurante): Funcionamento do Pix ponta a ponta sem taxas de intermediação.
- [Como vender delivery sem iFood](${siteOrigin}/guias/como-vender-delivery-sem-ifood): Passo a passo para o restaurante ter canal próprio com cardápio digital, WhatsApp e Pix.
- [Como montar um cardápio digital grátis](${siteOrigin}/guias/como-montar-cardapio-digital-gratis): Dicas para estruturar categorias e potencializar vendas no delivery.
- [Quanto custa um cardápio digital](${siteOrigin}/guias/quanto-custa-cardapio-digital): Modelos de cobrança (grátis, mensalidade, comissão) e preços do FOODDF.
- [Como escolher um cardápio digital](${siteOrigin}/guias/como-escolher-cardapio-digital): Critérios para comparar ferramentas de cardápio e pedidos.
- [Cardápio para imprimir grátis](${siteOrigin}/guias/cardapio-para-imprimir-gratis): Como criar um cardápio impresso com QR Code para o cardápio digital.

## Políticas e Informações Institucionais

- [Sobre o FOODDF](${siteOrigin}/sobre): Missão, propósito e funcionamento da plataforma.
- [Contato e Suporte](${siteOrigin}/contato): Canais de atendimento oficial ao cliente e aos estabelecimentos.
- [Instagram Oficial](https://www.instagram.com/fooddfoficial): Canal oficial de novidades e restaurantes parceiros.
- [Política de Privacidade (LGPD)](${siteOrigin}/privacidade): Tratamento de dados pessoais, direitos dos titulares e conformidade com a Lei Geral de Proteção de Dados.
- [Preferências de Cookies](${siteOrigin}/cookies): Tipos de cookies utilizados e opções de consentimento.
- [Termos de Uso](${siteOrigin}/termos): Condições gerais de navegação e responsabilidades contratuais.
- [Diretrizes para Restaurantes](${siteOrigin}/politica-de-restaurantes): Regras de cadastro, veracidade de cardápio e boas práticas.

## Documentação completa

- [Versão detalhada para modelos de IA](${siteOrigin}/llms-full.txt): Informações técnicas e factuais completas sobre a plataforma.
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });
}
