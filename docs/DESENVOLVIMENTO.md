# FOODDF — Guia técnico

Documentação para quem desenvolve e mantém a plataforma. A apresentação do produto está no [README](../README.md).

## Desenvolvimento

Requer Node.js 22 ou superior. Execute `npm ci`, copie `.env.example` para `.env.local` e configure o projeto Supabase. Inicie com `npm run dev`.

Sem configuração de banco, o catálogo usa o restaurante modelo local. Com Supabase, os restaurantes publicados e seus produtos são carregados do banco, respeitando as políticas RLS.

## Painel administrativo

Acesse `/paineladministativo` — a grafia da rota segue a solicitação original. O acesso usa e-mail e senha, com criação de conta e recuperação por e-mail. Cada conta autorizada acessa somente os dados do estabelecimento vinculado; a autorização é aplicada no banco. A gestão geral possui uma área separada em `/adminmaster`.

O painel permite selecionar ou cadastrar restaurantes, editar endereço e horários, publicar ou manter a loja em rascunho, gerenciar categorias e produtos, fotos, promoções e adicionais. Também configura Pix, dinheiro, cartão, entrega, retirada, taxa, pedido mínimo, bairros e WhatsApp. As alterações salvas alimentam o cardápio público. Os horários são informativos; a chave “Restaurante aberto” controla manualmente a abertura para novos pedidos.

Visitas e cliques no WhatsApp são contados por sessão/dia. Cliques não equivalem a pedidos confirmados. Novos restaurantes podem se cadastrar e usar os recursos padrão da plataforma gratuitamente; planos e serviços opcionais são apresentados no painel, sem cobrança automática.

O endereço de retorno de confirmação e recuperação configurado pelo aplicativo é `https://fooddf.vercel.app/`; esse endereço deve estar permitido no Supabase. A entrega de e-mails depende da configuração do serviço de autenticação.

## Páginas públicas e busca

Cada restaurante publicado e ativo possui uma página em `/restaurantes/slug`, com nome e cardápio no HTML inicial. Os endereços antigos `/?restaurante=slug` continuam funcionando, com indicação de não indexação para evitar cópias. As páginas de pedidos, o restaurante de demonstração e os painéis também não devem ser indexados.

`/para-restaurantes` apresenta o serviço e direciona ao cadastro. `/cidades` organiza os municípios brasileiros por estado; páginas de localidades sem restaurantes reais permanecem fora do índice. O sitemap inclui páginas públicas relevantes e restaurantes reais publicados e ativos; rascunhos, bloqueados e demonstrações não entram. O sitemap único comporta até 44.398 restaurantes, além dos municípios e demais páginas; acima disso será necessário dividi-lo. `robots.txt` declara a política de agentes, e `llms.txt` é apenas um guia opcional, sem garantia de resultados em mecanismos de busca.

## Demonstração

Brasa Burger é um restaurante fictício em Brasília/DF, com cinco produtos. O botão de envio abre o WhatsApp configurado com uma mensagem explicitamente identificada como pedido fictício. O usuário confirma o envio no WhatsApp. Não há pagamento real, confirmação automática nem gravação de pedidos fictícios.

Quando a persistência de pedidos não está habilitada, inclusive na demonstração, o fluxo prepara o resumo e abre o WhatsApp diretamente. O comprovante selecionado fica apenas na memória da página; é necessário anexá-lo manualmente na conversa. O usuário confirma o envio. O carrinho é guardado no navegador sem os dados pessoais do cliente; as estatísticas usam um identificador aleatório de sessão.

## Verificação

- `npm run typecheck`
- `npm run build`
- `npm run test:e2e` com o servidor local aberto (instale o navegador com `npx playwright install chromium`).
- `node --test tests/catalog-seo.integration.mjs`, após `npm run build`, para verificar o catálogo e o sitemap com um banco simulado isolado.
- `node --test src/lib/server/order-validation.test.mjs` para validação de pedidos, quando disponível.

Os testes de navegador cobrem desktop e celular, filtros, busca, persistência do carrinho, entrega/retirada, troco, Pix demonstrativo, comprovante e conteúdo/destino do link WhatsApp. Não enviam mensagens.

Os testes do painel em `tests/admin-flow.spec.ts` usam respostas de API isoladas para verificar formulários, imagens, adicionais, categorias, configurações, cadastro individual e ausência de seletor de outras lojas, planos e bloqueio de contas sem autorização. Não substituem o teste de autenticação por e-mail. `tests/admin-security.sql` verifica CRUD e políticas de acesso no Supabase dentro de uma transação integralmente revertida.

## Implantação

Next.js App Router + TypeScript, GitHub, Vercel e Supabase. As variáveis são descritas em `.env.example`. Chaves secretas nunca devem ser expostas em `NEXT_PUBLIC_*` nem versionadas.

Consulte [docs/BACKEND.md](BACKEND.md) para estrutura do banco, endpoints e requisitos para ativar a persistência de pedidos e comprovantes. Esta implantação mantém `FOODDF_ACCEPT_ORDERS=false` e não configura chave secreta de servidor; o encaminhamento direto pelo WhatsApp funciona independentemente dessa persistência.

As imagens originais fornecidas foram reutilizadas com recortes por viewport SVG, preservando os arquivos de referência. Fotos enviadas no painel usam o bucket público `restaurant-images`, com JPG, PNG ou WebP de até 5 MB.

## Assistente do restaurante e integração MCP

No painel, o proprietário pode gerar descrições, campanhas e análises a partir das informações que digitar. Configure `OPENROUTER_API_KEY` nas variáveis privadas do servidor. `OPENROUTER_MODEL` permite escolher o modelo, com `openrouter/free` como padrão. A chave só é lida pela rota autenticada. Após atualizar as variáveis, reinicie o servidor ou gere um novo deployment.

Clientes MCP podem usar Streamable HTTP com respostas JSON em `/mcp`, versão de protocolo `2025-06-18`. Para desenvolvimento, a URL é `http://localhost:3000/mcp`. As ferramentas públicas são independentes da OpenRouter.

| Ferramenta | Argumentos | Resultado |
| --- | --- | --- |
| buscar_restaurantes | uf e cidade | Até 25 estabelecimentos reais ativos e publicados |
| consultar_cardapio | slug e offset opcional | Até 40 produtos, preços em BRL e link da loja |
| consultar_planos | Nenhum | Limites e mensalidades do Food DF |
| consultar_indice | Nenhum | Índice FOODDF agregado (preços em centavos) |

## Índice FOODDF

`/indice` mostra indicadores agregados e anonimizados, calculados pela função `public.market_index()` (migração `20261213180000_market_index.sql`): preço do hambúrguer por UF, preço da pizza grande (tamanho G) por UF e cidade e participação das categorias nas visitas dos últimos 30 dias. Cada número exige pelo menos 5 restaurantes reais publicados; cada restaurante pesa igual (mediana da loja, depois estatística entre lojas); nas categorias, nenhuma loja pode ter mais da metade das visitas. A função guarda um retrato por mês em `fooddf_private.market_snapshots`, e o gatilho em `ingredient_costs` grava `fooddf_private.ingredient_cost_history` para a futura série de custos.

A página fica com `noindex` e fora do sitemap até que 2 dos 3 indicadores tenham dados. Downloads: `/indice/dados.csv` e `/indice/dados.json`.
