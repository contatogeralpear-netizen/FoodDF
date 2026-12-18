# FOODDF — base de dados e API

O FOODDF é um marketplace. Cada conta confirma seu e-mail e cadastra seu próprio restaurante em /paineladministativo. O painel de gestão global não faz parte desta etapa.

## Estado desta entrega

- Projeto Supabase: `qegwmsvwmanppoksqsgp`.
- Catálogo público conectado ao Supabase com restaurantes e produtos publicados.
- Restaurante **Brasa Burger**, em Brasília/DF, é fictício (`is_demo = true`). Cinco produtos e preços ilustrativos seguem as telas de referência.
- WhatsApp de teste autorizado: `5561982429847`. A interface identifica os resumos como pedido fictício. Não há confirmação automática de envio ou de pagamento.
- Nenhuma chave Pix foi inventada. `pix_key`, `pix_name` e `pix_city` estão vazios.
- Painel administrativo individual com cadastro e edição do próprio restaurante, CRUD de produtos/categorias, fotos, promoções, adicionais, horários e configurações de pagamento/entrega.
- O envio de pedidos persistidos e de comprovantes privados permanece desativado por `FOODDF_ACCEPT_ORDERS=false` e ausência de chave secreta. Quando `acceptingOrders` retornado pelo catálogo é falso, o cliente prepara o resumo e abre o WhatsApp diretamente, sem criar um pedido no banco. A demonstração sempre identifica o pedido como fictício.

## Autenticação e administração

O painel usa `supabase-js` com a chave publicável e login por link de e-mail (`signInWithOtp`). O endereço de retorno é `https://fooddf.vercel.app/paineladministativo`, que deve estar na lista de URLs permitidas do Supabase Auth. A entrega do e-mail e o primeiro acesso pela caixa de entrada ainda não foram verificados.

`fooddf_private.restaurant_members` vincula um e-mail confirmado a um restaurante. Não pode ser lida ou alterada pelos clientes. `can_manage` consulta o usuário confirmado e o vínculo no banco, sem confiar em metadados editáveis. O antigo `is_admin` retorna false; não há superadministrador habilitado. `fooddf_has_panel_access` permite abrir o cadastro para contas confirmadas.

`fooddf_create_restaurant` cria o primeiro rascunho e o vínculo de propriedade em uma transação, com bloqueio para cadastros simultâneos e limite de um restaurante por conta. Todas as operações autenticadas são limitadas pela RLS ao restaurante do proprietário. Uma conta não lista outras lojas nem acessa seus produtos, categorias, planos ou métricas. Novos restaurantes começam em rascunho. O controle is_open é manual; horários são informativos.

As tabelas `restaurants` e `products` guardam as configurações da loja e os campos de apresentação do cardápio. `categories` organiza os nomes por restaurante; a RPC `fooddf_rename_category` atualiza o nome e os produtos vinculados na mesma transação. Produtos podem ter preço promocional, destaque, disponibilidade, quantidade de pessoas servidas e adicionais com preço em centavos.

As fotos de produtos, logos e capas ficam no bucket público `restaurant-images`. A leitura é pública para exibição no cardápio; envio e gerenciamento exigem vínculo com o restaurante indicado no primeiro segmento do caminho do arquivo. São aceitos JPG, PNG e WebP de até 5 MB. Comprovantes de pagamento usam outro bucket, privado, e não devem ser enviados como imagens de catálogo.

`restaurant_plans` registra o início do teste de sete dias e o interesse no Pro de R$ 24,90/mês, valor de referência. Não há gateway, contratação, cobrança recorrente ou bloqueio automático após o teste.

`catalog_events` registra visitas e cliques no WhatsApp, deduplicados por restaurante, dia, identificador de sessão e tipo. Não recebe nome, telefone ou endereço do cliente. As métricas são aproximações de uso, não pedidos confirmados nem pagamentos. `fooddf_admin_metrics` retorna a agregação dos últimos sete dias apenas ao proprietário do restaurante.

## Ambiente

Use `.env.example` como referência. `.env.local` deve permanecer fora do Git.

- `NEXT_PUBLIC_SUPABASE_URL`: URL do projeto.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: chave pública, sujeita a RLS.
- `SUPABASE_SECRET_KEY`: opcional nesta fase; chave apenas do servidor, nunca com prefixo `NEXT_PUBLIC_`.
- `FOODDF_ACCEPT_ORDERS`: `false` por padrão. A ativação futura exige chave secreta e restaurante real com `accepting_orders=true`, `status='published'`, `active=true`, `is_demo=false` e WhatsApp válido.
- `FOODDF_SITE_URL`: origem oficial opcional para as requisições de escrita.

O servidor também aceita `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` como aliases. Uma falha de conexão com um banco configurado é mostrada como erro; não há substituição silenciosa por catálogo fictício. Sem qualquer configuração, a API oferece exclusivamente o modelo local Brasa Burger.

## Endpoints

`GET /api/restaurants?state=DF&city=Brasília` retorna `{restaurants,mode}`. Os filtros são opcionais. Cada restaurante inclui `id`, `slug`, `name`, `state`, `city`, `address`, `deliveryFee` em centavos, `isDemo`, `acceptingOrders` e suas configurações públicas. `acceptingOrders` indica que a persistência pelo servidor está habilitada; o encaminhamento direto por WhatsApp não depende dessa opção.

`GET /api/catalog?restaurant=brasa-burger` aceita slug ou ID e retorna `{products,restaurant,mode}`. Produtos incluem `{id,name,description,price,category,image,originalPrice,featured,serves,extras}`. `price` é o preço efetivo em centavos, considerando a promoção; `originalPrice` permite mostrar o valor anterior. `image` é um identificador de asset (`burger`, `meal`, `fries`, `combo`, `drink`) ou URL pública da foto. O restaurante inclui dados Pix/WhatsApp, logo, capa, descrição, horários, abertura, meios de pagamento, entrega/retirada, taxa, pedido mínimo e bairros. A interface abre uma loja em `/restaurantes/slug`; links antigos em `/?restaurante=slug` continuam funcionando.

`GET /api/config?restaurant=brasa-burger` retorna dados da loja, modo e formatos/limite para comprovantes.

`POST /api/events` recebe `{restaurant_slug,visitor,kind}`, sendo `visitor` um UUID de sessão e `kind` igual a `visit` ou `whatsapp`. A RPC `fooddf_track_event` só grava eventos para lojas públicas/ativas e ignora duplicatas do mesmo dia. O público não tem acesso direto à tabela de eventos ou às estatísticas.

`POST /api/orders` está preparado para a etapa de pedidos reais. O contrato é:

```json
{
  "requestId": "UUID estável para este envio",
  "accessToken": "outro UUID aleatório mantido pelo cliente",
  "restaurantId": "id-da-loja",
  "items": [{ "productId": "id-do-produto", "quantity": 1, "extraIds": [] }],
  "customer": { "name": "Nome", "phone": "(61) 99999-0000" },
  "fulfillment": "delivery",
  "address": "Endereço completo",
  "notes": "",
  "paymentMethod": "cash",
  "changeFor": null
}
```

`fulfillment`: `delivery` ou `pickup`. `paymentMethod`: `pix`, `cash` ou `card`. `changeFor`: centavos, somente para dinheiro. `extraIds` é opcional e identifica os adicionais escolhidos. O servidor consulta preços, promoções, adicionais e taxa atuais, confere abertura, modalidades aceitas e pedido mínimo; o contrato estrito rejeita campos desconhecidos. A resposta traz `orderId`, `reference`, `subtotal`, `deliveryFee`, `total`, `status`, `paymentStatus` e `accessToken`. Repetir o mesmo `requestId`, token e corpo recupera o pedido, evitando duplicação. O token é armazenado somente como hash SHA-256. Nenhuma chamada desta API confirma pagamento.

`POST /api/receipts` recebe `multipart/form-data` com `orderId`, `accessToken` e `file`. Somente o titular do token pode anexar ao pedido, dentro de 24 horas. O primeiro comprovante é preservado em retries. PNG, JPG e PDF têm limite de 4 MB, tipo MIME e assinatura de arquivo verificados. O bucket `payment-receipts` é privado; a API retorna URL assinada válida por 24 horas. Anexar o arquivo não altera o pagamento de `pending` para `confirmed`.

A persistência de pedidos e comprovantes ainda precisa de testes completos em ambiente habilitado antes de sua ativação. No fluxo atual pelo WhatsApp, o comprovante fica na memória da página e precisa ser anexado manualmente na conversa; selecionar o arquivo não o transmite. O usuário revisa e confirma o envio no WhatsApp. O restaurante confirma disponibilidade, pedido e pagamento.

## Proteções e migrações

Todas as tabelas públicas têm RLS. A role authenticated acessa somente registros do próprio restaurante. A role anon lê apenas restaurantes publicados e campos públicos permitidos explicitamente; owner_id, telefone interno e metadados administrativos não são concedidos. Produtos públicos são filtrados por atividade e publicação. Pedidos persistidos e comprovantes privados continuam restritos à API futura do servidor.

As migrações em `supabase/migrations` foram geradas com Supabase CLI 3.0.0 e aplicadas ao projeto via conector Supabase. Além da base e dos reforços de segurança, `admin_panel` adiciona cadastros, autorização, imagens, planos e eventos; `admin_metrics` adiciona a agregação administrativa. Nenhuma credencial está nas migrações. A migração restaurant_isolation substitui a autorização global por propriedade individual. Tabelas privadas não têm políticas para clientes por intenção.

Verificação local da lógica de preços/validação:

```powershell
node --test src/lib/server/order-validation.test.mjs
npm run typecheck
```

Validações remotas conferem catálogo público, RLS ativo, ausência de acesso público a pedidos, bucket privado e advisors de segurança. Os índices podem aparecer como ainda não utilizados em um projeto recém-criado.

`tests/admin-security.sql` cria duas contas e lojas em transação revertida, testa isolamento de leitura/escrita, uploads, planos, métricas, duplicidade de cadastro e contas não confirmadas. Fixtures não persistem.

`tests/order-review-security.sql` (transação revertida) confere que `fooddf_place_order` recalcula itens e totais no banco, que `fooddf_submit_review` exige o WhatsApp do pedido e que nome/telefone do cliente em `order_reviews` não são legíveis com a chave pública.

E-mails (Resend, domínio `fooddf.com.br` na região São Paulo): `RESEND_API_KEY` (Secret na Vercel) e opcionalmente `RESEND_FROM` (padrão `FOODDF <nao-responda@fooddf.com.br>`). Sem a chave, boas-vindas e envios do painel master ficam desligados. O layout dos e-mails está em `src/lib/email-layout.ts` (mesma identidade de `supabase/templates`). As boas-vindas saem uma única vez por conta nova e confirmada (`/api/welcome`, controle em `fooddf_private.welcome_emails`). A central de e-mails do painel master (modelos editáveis, rascunhos, caixa de saída e envio para todos ou para um restaurante) usa `fooddf_master_email_*` e envia por `/api/master/emails/send`, que confere a conta master no servidor. Os templates de Auth do Supabase (confirmação, recuperação etc.) só podem ser editados no painel depois que o SMTP próprio estiver ativo.

Pedidos, avaliações e comprovantes exigem `SUPABASE_SECRET_KEY` no servidor (Vercel, variável Sensitive, nunca `NEXT_PUBLIC_`): sem ela a loja fica em modo demonstração. A migração `restrict_order_review_rpcs_to_server` tira da chave pública o acesso direto a `fooddf_place_order` e `fooddf_submit_review`; só o servidor (service role) os chama.

Cobrança (Mercado Pago): os 3 serviços são pagamento único (Checkout Pro, `/checkout/preferences`) e os 3 planos são assinaturas mensais (`/preapproval`). Preços, cupons e liberação ficam no banco (`fooddf_private.billing_offer`, `coupons`, `billing_purchases`, `billing_payments`); o navegador só escolhe a oferta e o cupom. Rotas: `/api/billing/quote`, `/api/billing/checkout`, `/api/billing/cancel` (exigem sessão do dono do restaurante) e `/api/billing/webhook`, que confere a assinatura `x-signature` com `MP_WEBHOOK_SECRET` e sempre consulta o pagamento ou a assinatura na API antes de alterar o banco. Variáveis: `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET` (Sensitive, só Production). Cancelar o plano encerra a cobrança no Mercado Pago e devolve o limite padrão de 10 itens; os itens excedentes ficam congelados (`products.frozen`), não são excluídos, e voltam ao contratar um plano maior. O extrato do restaurante vem de `fooddf_billing_statement`; o master gerencia cupons em `fooddf_master_coupon*`.

Inatividade: contas de restaurante sem acesso ao painel por 6 meses são excluídas por completo pela rotina `fooddf-purge-inactive-accounts` (pg_cron, diária às 06:00 UTC), que chama `fooddf_private.purge_inactive_accounts`. O acesso é registrado por `fooddf_touch_activity` (no máximo uma escrita por hora). Contas em `fooddf_private.purge_exemptions` e contas master nunca são excluídas. As imagens do Storage entram numa fila e são apagadas por `/api/cron/storage-cleanup` (cron da Vercel em `vercel.json`). Cada exclusão fica registrada em `account_purge_log` só com hash, sem dados pessoais.

`tests/admin-flow.spec.ts` usa APIs simuladas e isoladas para validar a interface em desktop/celular, inclusive fotos, adicionais, salvamento, troca de restaurante e planos. Esses testes não comprovam entrega de e-mail nem uma sessão autenticada real de ponta a ponta.

Referências: [RLS no Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security), [chaves de API](https://supabase.com/docs/guides/getting-started/api-keys), [arquivos privados e URLs assinadas](https://supabase.com/docs/guides/storage/serving/downloads).

## Garçons, mesas e cozinha (plano Ilimitado)

Migrações: `20261218090000_waiters_kitchen.sql` e `20261218100000_kitchen_numeric_code.sql` (aplicadas no projeto FoodDF em 18/12/2026).

- **Rotas da equipe**: `/{slug}/garcom` (painel do garçom, celular) e `/{slug}/cozinha` (monitor da cozinha, tablet/TV). `/{slug}/garçom` redireciona para `/garcom`. As duas saem com `noindex` e `no-store`, sem anúncios.
- **Login da equipe**: garçom entra com o código próprio (6 a 12 letras e números); a cozinha entra com o código de **5 números** gerado em Pedidos → Cozinha. O código só vale no endereço do próprio restaurante. Garçom e cozinha não são usuários do Supabase Auth: o servidor cria a sessão em cookie httpOnly (`fooddf_garcom`, caminho `/api/garcom`; `fooddf_cozinha`, caminho `/api/cozinha`) e o banco guarda só o hash SHA-256 do token.
- **APIs**: `GET/POST /api/garcom` e `GET/POST /api/cozinha`. Todas as RPCs da equipe são só `service_role` e precisam de `SUPABASE_SECRET_KEY` no servidor (sem ela, as APIs respondem 503). Os preços dos itens lançados pelo garçom são calculados no servidor (`priceOrder`).
- **Isolamento**: o garçom vê só as próprias mesas e pedidos, sem telefones ou endereços de clientes; a cozinha não recebe preços; o dono lê tudo do próprio restaurante pelo RLS (`can_manage`). Teste: `tests/waiter-security.sql` (transação desfeita no final).
- **Proteção contra adivinhação de código**: limite por IP no servidor (10 tentativas/min) e por restaurante no banco (30 erros a cada 10 min).
- **Cozinha e pedidos**: "Confirmar e iniciar preparo" (status `preparing`) cria o ticket da cozinha pelo gatilho `orders_kitchen_sync`; a cozinha marcar "Pronto" muda o pedido para `ready`. Avisos de pronto: o garçom recebe som, vibração e notificação; o dono recebe na hora para delivery/retirada, e para mesa só se o garçom não retirar em 5 minutos.
- **Fechar mesa**: registra Cartão, Dinheiro ou Pix (pagamento feito fora do sistema, na maquininha; não há QR de Pix), taxa de serviço opcional e divisão da conta; a mesa fica "Em limpeza" até o garçom (ou o dono) clicar em Liberar mesa.
- **Dia de operação**: começa às 06:00 de Brasília. Garçom temporário só entra no dia em que estiver em "Trabalha hoje" e perde o acesso às 06:00 do dia seguinte.

## Planos mensais e teste grátis

Migração: `20261218110000_monthly_plans_trial.sql` (aplicada em 18/12/2026).

- **Sem cobrança recorrente**: serviços e planos são pagamentos únicos pelo Checkout do Mercado Pago (Pix ou cartão). Cada plano pago vale **30 dias** (`service_plan_orders.expires_on`); o plano vale até o fim desse dia no horário de Brasília (`fooddf_private.plan_ends_at`). A rota `/api/billing/cancel` e o fluxo de assinatura (`preapproval`) foram removidos.
- **Renovar**: pagar o mesmo plano antes do vencimento soma 30 dias ao fim atual (até 60 dias de antecedência). Trocar de plano começa um novo período de 30 dias a partir de hoje.
- **Vencimento**: o pg_cron `fooddf-expire-plans` roda de hora em hora (`fooddf_private.expire_plans`) e devolve ao plano padrão (10 itens, sem recursos do Ilimitado) quem não pagou. Os itens excedentes ficam congelados, não são excluídos.
- **Teste grátis**: o gatilho `restaurants_start_trial` dá 7 dias do Plano Ilimitado (`is_trial = true`) a todo restaurante novo, uma vez por e-mail (`fooddf_private.trial_grants`). Restaurantes que já existiam não ganham teste.
- **Cronômetro**: `fooddf_restaurant_services_plans` devolve `plan_ends_at` e `plan_is_trial`; o painel mostra a contagem regressiva no topo de todas as telas e em Planos.
- Teste do fluxo (transação desfeita): criar restaurante → teste ativo; mesmo e-mail de novo → sem teste; pagar → +30 dias; renovar → +60; troca de plano; vencimento → 10 itens; estorno → remove o plano.
