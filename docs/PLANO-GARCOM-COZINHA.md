# Planejamento — Garçons, Painel do Garçom e Cozinha (KDS)

> **Status (18/12/2026):** implementado, sem o QR Code do Pix (o pagamento é feito na maquininha). O código da cozinha passou a ter 5 números, gerado em Pedidos → Cozinha. Detalhes técnicos em `docs/BACKEND.md`.


> Documento de planejamento. **Nenhum código foi alterado.** Data: 17/12/2026.
> Base: leitura do código atual (Next 16.4 + Supabase, RLS, RPCs `security definer`, painel em `src/components/admin`).

---

## 1. Resumo da atualização

| Bloco | Onde | O que entrega |
|---|---|---|
| **Aba Garçons** | Painel do restaurante (`/painel`) | Cadastro, código de acesso, fixo/temporário, escala do dia, vendas, atendimentos, ranking top 3, editar/excluir/zerar |
| **Painel do Garçom** | `fooddf.com.br/{slug}/garcom` | Login por código, abas **Mesas**, **Pedidos**, **Atendimentos**; abrir mesa, lançar itens do cardápio, enviar para cozinha, fechar e liberar mesa |
| **Cozinha** | Aba nova dentro de **Pedidos** + modo monitor | Fila por ordem de chegada, mesa ou DELIVERY em destaque, iniciar preparo / pronto, alerta de "pronto" para restaurante ou garçom |

Regra de ouro: **cada painel só enxerga o que é dele** (detalhes na seção 6).

---

## 2. Como o sistema está hoje (o que será reaproveitado)

- **Mesas** já existem: `restaurant_tables` (com `occupied_since`, `occupied_guests`) e histórico em `table_sessions`; RPCs `fooddf_table_seat` / `fooddf_table_release`. O garçom vai **usar essas mesmas mesas**, não um cadastro paralelo — assim a aba Mesas do restaurante continua mostrando Livre/Ocupada corretamente.
- **Pedidos delivery/retirada**: tabela `orders` (só acessível por RPC), fluxo `awaiting_confirmation → preparing → ready → delivering → completed`; botão "Confirmar e iniciar preparo" chama `fooddf_advance_order`. O cliente acompanha pelo rastreio (`order_status_events`).
- **Cálculo de preço** no servidor: `priceOrder()` em `src/lib/server/order-validation.ts` já trata adicionais, ingredientes e pizza meio a meio. Será reutilizado para os itens lançados pelo garçom (o preço nunca vem do navegador).
- **Bloqueio por plano**: Mesas/Reservas usam `PremiumLock` (plano Ilimitado).
- **Atualização**: o painel consulta pedidos a cada 15 s (`setInterval`) e já usa `Notification` do navegador.

---

## 3. Banco de dados (1 migração nova)

`supabase/migrations/2026121X000000_waiters_kitchen.sql`

### 3.1 Tabelas novas

**`public.waiters`** — garçons do restaurante
| Campo | Observação |
|---|---|
| `id uuid`, `restaurant_id` | RLS `can_manage(restaurant_id)` para o dono |
| `name`, `phone` (opcional) | |
| `kind` | `'fixed'` (fixo) ou `'temporary'` (temporário) |
| `active` | desativar sem excluir |
| `on_duty_date date` | "garçom do dia" — escalado para a data |
| `access_expires_at` | temporário: expira no fim do expediente (ex.: 06:00 do dia seguinte) |
| `stats_reset_at` | "Limpar valores": o painel passa a contar a partir daqui (histórico preservado) |
| `deleted_at` | exclusão lógica — vendas antigas continuam no Financeiro com o nome gravado |

**`fooddf_private.waiter_codes`** — código de acesso (fora do alcance da chave pública)
- `waiter_id`, `restaurant_id`, `code` (único por restaurante), `failed_attempts`, `locked_until`.
- Gerado aleatório (6 caracteres, sem 0/O/1/I, ex.: `K7M4QX`) ou criado pelo dono (mín. 6, letras + números).
- O dono vê o código só via RPC protegida; **"Gerar novo código" derruba as sessões abertas**.

**`fooddf_private.waiter_sessions`** — sessões do garçom
- `token_hash` (SHA-256; o token em si só existe no cookie), `waiter_id`, `restaurant_id`, `expires_at`, `revoked_at`, `last_seen_at`.

**`public.table_tabs`** — a "conta" da mesa (comanda)
- `restaurant_id`, `table_id`, `table_label` (cópia), `table_session_id`, `waiter_id`, `waiter_name` (cópia), `guests`.
- `status`: `open` → `closed` (paga, aguardando limpeza) → `released` (mesa liberada) | `cancelled`.
- `opened_at`, `closed_at`, `released_at`, `payment_method` (`card` | `cash` | `pix`), `subtotal`, `total`.

**`public.tab_items`** — cada item lançado (base dos relatórios por produto)
- `tab_id`, `ticket_id`, `waiter_id`, `product_id`, `product_name` (cópia), `quantity`, `unit_price`, `total` (centavos), `extras/details jsonb`, `notes` (observação), `created_at`, `cancelled_at`, `cancel_reason`.

**`public.kitchen_tickets`** — fila única da cozinha (mesa + delivery + retirada)
- `restaurant_id`, `source` (`table` | `delivery` | `pickup`), `order_id` (delivery) ou `tab_id` (mesa), `table_label`, `waiter_id`, `reference` (nº do pedido ou mesa), `items jsonb` (cópia legível), `notes`.
- `status`: `queued` (novo) → `preparing` → `ready` → `done` (entregue/servido) | `cancelled`.
- `created_at`, `started_at`, `ready_at`, `done_at`, `seen_ready_at` (para o alerta não repetir).

Índices em `(restaurant_id, status, created_at)` e `(waiter_id, created_at)`. Datas de relatório calculadas em `America/Sao_Paulo`.

### 3.2 Ajustes em tabelas existentes
- `restaurant_tables`: novo estado **"Em limpeza"** (mesa fechada e ainda não liberada) → campo `cleaning_since` ou derivado do `table_tabs.status='closed'`. Atualizar `TableState` em `src/lib/tables.ts` e as cores da legenda.
- `orders`: nada muda na tabela. Os RPCs `fooddf_advance_order` / `fooddf_set_order_status` passam a **criar o ticket** quando o status vira `preparing` e a **fechar o ticket** se o dono avançar manualmente (para não ficar pedido "fantasma" na cozinha).

### 3.3 RPCs (todas `security definer`, `search_path=''`)
Dono (via `can_manage`):
- `fooddf_waiter_save`, `fooddf_waiter_delete`, `fooddf_waiter_reset_stats`, `fooddf_waiter_new_code`, `fooddf_waiter_set_duty`, `fooddf_waiter_revoke_sessions`
- `fooddf_waiter_report(rid, from, to)` — vendas por garçom / mesa / produto, atendimentos dia/semana/mês, top 3
- `fooddf_kitchen_queue(rid)`, `fooddf_kitchen_set_status(rid, ticket, status)`

Garçom (somente `service_role`, chamadas pelo servidor Next depois de validar a sessão):
- `fooddf_waiter_login`, `fooddf_waiter_tables`, `fooddf_waiter_open_tab`, `fooddf_waiter_send_round`, `fooddf_waiter_close_tab`, `fooddf_waiter_release_tab`, `fooddf_waiter_my_tickets`, `fooddf_waiter_my_stats`

> Todas as RPCs do garçom recebem `waiter_id` + `restaurant_id` vindos da sessão validada, **nunca do navegador**.

---

## 4. Painel do restaurante

### 4.1 Nova seção **"Garçons"** no menu lateral
`Section` ganha `'waiters'`; componente novo `src/components/admin/waiters-panel.tsx` (não inchar o `admin-panel.tsx`).

Abas internas:
1. **Equipe** — lista com nome, tipo (Fixo/Temporário), código (mostrar/copiar/gerar novo), status (online agora, escalado hoje), ações **Editar · Excluir · Zerar valores**. Botão "Novo garçom" (gerar código automático ou digitar).
2. **Garçons do dia** — marcar quem trabalha hoje; temporários só entram no dia escalado e perdem o acesso ao fim do expediente.
3. **Vendas** — filtro Dia / Semana / Mês / período; por garçom → por mesa → por produto (qtd, nome, valor, data e hora). Exportar CSV.
4. **Ranking** — top 3 por **valor vendido** e top 3 por **atendimentos** (pódio), no período escolhido.

Definições (para não gerar dúvida nos números):
- **Venda** = itens não cancelados de mesas fechadas (o valor fica "em aberto" enquanto a mesa não fecha).
- **Atendimento** = uma mesa aberta e fechada pelo garçom.
- **Zerar valores** = reinicia os contadores do painel do garçom; o histórico continua no Financeiro (não apaga dinheiro registrado).

Link de acesso exibido na aba: `fooddf.com.br/{slug}/garcom` + QR Code (lib `qrcode` já instalada) para colar no balcão.

### 4.2 **Pedidos → abas "Pedidos" | "Cozinha"**
- "Confirmar e iniciar preparo" continua igual para o dono, mas agora também **envia para a Cozinha**.
- Aba **Cozinha** = mesma tela do monitor (seção 7), dentro do painel.
- Alerta (toast + som + notificação do navegador) quando um ticket **delivery/retirada** fica pronto: "Pedido FD1018 pronto — embalar".

### 4.3 Mesas (já existente)
- Modal da mesa mostra: garçom responsável, tempo aberta, consumo atual e itens.
- Novo estado **Em limpeza** (cinza-azulado) entre Ocupada e Livre.
- Opção do dono: **Transferir mesa** para outro garçom.

### 4.4 Financeiro
- Incluir receita de mesas (separada de delivery) e formas de pagamento (Cartão/Dinheiro/Pix) do fechamento.

---

## 5. Painel do Garçom — `/{slug}/garcom`

### 5.1 Rota e acesso
- Arquivo: `src/app/[slug]/garcom/page.tsx` (o `[slug]` atual só redireciona; o segmento filho é independente).
- `/{slug}/garçom` (com ç) → redireciona 301 para `/garcom` no `src/proxy.ts`.
- `proxy.ts`: tratar `/*/garcom` e `/*/cozinha` como rota privada (no-store, noindex).
- Tela de login: só o **código** (o restaurante vem da URL). Celular primeiro, botões grandes, sem rodapé público.
- Sessão em cookie `httpOnly`, `Secure`, `SameSite=Strict`; temporário expira no fim do expediente, fixo em 16 h.
- Bloqueio de força bruta: 5 erros → 15 min de espera (por código e por IP), usando `fooddf_allow_request` que já existe.

### 5.2 Aba **Mesas**
- Grade com as mesas ativas cadastradas pelo restaurante: **Livre**, **Ocupada (minha)**, **Ocupada (colega)**, **Reservada 20:00** (sem dados do cliente), **Em limpeza**.
- **Abrir mesa** → nº de pessoas → cria `table_tabs` e ocupa a mesa (mesmo efeito do "Sentar cliente").
- Dentro da mesa aberta:
  - Cardápio do restaurante por categoria, com busca; toque no produto adiciona; adicionais / tamanho de pizza / ingredientes como no cardápio público.
  - **Observação** por item (ex.: "sem cebola", "ponto da carne").
  - Total somando ao vivo; remover/alterar quantidade antes de enviar.
  - **Enviar para Cozinha** → cria um ticket (cada envio é uma "rodada"; a mesa pode ter várias).
  - Lista do que já foi enviado, com status (Na fila / Em preparo / Pronto / Servido).
- **FECHAR MESA**:
  1. Valor total em destaque (com itens).
  2. "O cliente deseja pagar como?" → **Cartão · Dinheiro · Pix**.
  3. Mensagem: "**Mesa fechada.** Limpe a mesa e deixe pronta para o próximo cliente." + botão **LIBERAR MESA**.
  4. Liberar → mesa volta a **Livre** para todos os painéis.
  - Aviso se ainda houver pedido na cozinha antes de fechar.

### 5.3 Aba **Pedidos**
- Só os pedidos **deste garçom** em andamento: mesa, itens, horário, status; pronto em destaque com botão **"Servido"**.

### 5.4 Aba **Atendimentos**
- Quantidade de atendimentos e valor vendido, filtros **Dia / Semana / Mês**, lista de mesas atendidas (hora, mesa, valor, forma de pagamento). Somente os números dele.

### 5.5 Alertas
- Quando a cozinha marca **Pronto** um pedido de mesa dele: som + vibração + banner "Mesa 4 — pedido pronto". Notificação do navegador se a aba estiver em segundo plano.

---

## 6. Isolamento entre painéis ("nenhum painel vê o outro")

| Quem | Vê | Não vê |
|---|---|---|
| Restaurante | Seus garçons, vendas deles, cozinha, mesas | Outros restaurantes (RLS já garante) |
| Garçom | Mesas do restaurante dele, cardápio, **só os próprios** pedidos/atendimentos | Painel do restaurante, financeiro, clientes/telefones de delivery, reservas (nome/telefone), outros garçons, códigos |
| Cozinha | Fila de preparo (itens, mesa, nº do pedido) | Valores, telefones, endereços, financeiro |

Como garantir:
- Garçom **não é usuário do Supabase Auth**: não tem token para chamar a API do banco diretamente. Tudo passa por rotas `src/app/api/garcom/*` que validam a sessão e chamam RPCs liberadas apenas para `service_role` (mesmo padrão já usado em pedidos e avaliações).
- A sessão do dono (Supabase) não dá acesso a `/garcom` e o cookie do garçom não abre `/painel`.
- Respostas da API do garçom com lista branca de campos (sem `customer_phone`, `address`, valores de outros garçons).
- Teste SQL de isolamento novo (`tests/waiter-security.sql`, no estilo de `tests/admin-security.sql`).

---

## 7. Cozinha (KDS)

- Colunas: **Novos** → **Em preparo** → **Prontos**, em **ordem de chegada**.
- Cartão do ticket: **MESA 4** ou **DELIVERY / RETIRADA FD1018** em destaque (cores diferentes), garçom, hora de chegada, cronômetro (verde < 10 min, amarelo < 20, vermelho depois — configurável), itens com quantidade e **observações em destaque**.
- Ações: **Iniciar preparo**, **Pronto**, desfazer (30 s), reimprimir.
- Pronto em delivery → muda o pedido para `ready` (o cliente vê "sendo embalado" no rastreio) e alerta o restaurante.
- Pronto em mesa → alerta o garçom dono da mesa.
- Som ao chegar ticket novo; botão tela cheia; **Wake Lock** para a tela não apagar.

---

## 8. Tempo real

Hoje: consulta a cada 15 s. Para cozinha e garçom isso é lento.
- **Fase 1 (recomendado):** endpoints leves com cursor (`?since=`), consulta a cada 3–4 s só com a aba visível (padrão já usado no WhatsApp: 4–5 s).
- **Fase 2 (opcional):** Supabase Realtime Broadcast em canal privado por restaurante, mantendo a consulta como reserva.

---

## 9. Arquivos (previsão)

Novos
- `supabase/migrations/…_waiters_kitchen.sql`
- `src/lib/waiters.ts`, `src/lib/kitchen.ts` (tipos, rótulos, períodos dia/semana/mês)
- `src/lib/server/waiter-auth.ts` (cookie + sessão)
- `src/app/api/garcom/{login,logout,me,tables,menu,tabs,tickets,stats}/route.ts`
- `src/app/[slug]/garcom/page.tsx` + `garcom.css`
- `src/components/waiter/*` (login, mesas, comanda, pedidos, atendimentos)
- `src/components/admin/waiters-panel.tsx`, `src/components/admin/kitchen-panel.tsx`
- `src/app/[slug]/cozinha/page.tsx` (se aprovado o monitor separado — ver decisões)
- `tests/waiter-security.sql`, `tests/waiter-flow.spec.ts`, `tests/kitchen-flow.spec.ts`

Alterados
- `src/components/admin/admin-panel.tsx` (menu "Garçons", seção nova)
- `src/components/admin/orders-panel.tsx` (abas Pedidos | Cozinha, alerta de pronto)
- `src/components/admin/tables-panel.tsx`, `src/lib/tables.ts` (garçom/consumo na mesa, estado "Em limpeza", transferir)
- `src/components/admin/finance-panel.tsx` (receita de mesas)
- `src/components/admin/premium-lock.tsx` (trava do novo recurso, se for por plano)
- `src/proxy.ts` (rota privada + redirecionamento do "ç")
- `docs/BACKEND.md`

> Antes de codar: ler os guias do Next 16.4 em `node_modules/next/dist/docs/` sobre Route Handlers, `cookies()` e rotas dinâmicas (exigência do `AGENTS.md`).

---

## 10. Fases de entrega

| Fase | Conteúdo | Pronto quando |
|---|---|---|
| 1. Banco | Migração, RPCs, testes SQL de isolamento | Teste SQL passa; chave pública não lê nada novo |
| 2. Garçons (dono) | Aba Garçons: cadastro, código, fixo/temporário, escala | Dono cria garçom e vê o código |
| 3. Login + Mesas do garçom | Rota `/garcom`, sessão, abrir mesa, lançar itens, enviar | Item lançado aparece com preço recalculado no servidor |
| 4. Cozinha | Aba Cozinha + tickets de mesa e delivery | Pedido de mesa e delivery aparecem na fila em ordem |
| 5. Pronto + alertas | Pronto → alerta para garçom ou restaurante; rastreio do cliente atualizado | Alerta chega em ≤ 5 s |
| 6. Fechar/Liberar | Fechamento com forma de pagamento, "Em limpeza", liberar | Mesa volta a Livre em todos os painéis |
| 7. Relatórios | Vendas, atendimentos dia/semana/mês, ranking top 3, zerar valores, Financeiro | Números batem com as mesas fechadas |
| 8. Testes e2e + docs | Playwright (celular e desktop), BACKEND.md | Fluxo completo garçom → cozinha → fechamento passa |

---

## 11. Melhorias sugeridas (além do pedido)

**Para o recurso novo**
1. **Monitor da cozinha com código próprio** (`/{slug}/cozinha`): hoje a única forma seria deixar o painel do dono logado no tablet da cozinha, expondo financeiro e configurações. Um código de cozinha resolve.
2. **Estado "Em limpeza"** nas mesas (entre fechar e liberar), visível para o restaurante.
3. **Taxa de serviço (10%) opcional** e **dividir a conta** no fechamento — comum em restaurantes.
4. **Pix com QR Code** na tela de fechamento usando a chave Pix já cadastrada.
5. **Dinheiro: valor recebido → troco** calculado.
6. **Cancelar item já enviado** só com motivo (e registro de quem cancelou), para não haver "sumiço" de venda.
7. **Transferir mesa** entre garçons e **juntar mesas**.
8. **Impressão do ticket** da cozinha (já existe "Imprimir" nos pedidos; reaproveitar).
9. Instalar o painel do garçom como app no celular (o site já tem `manifest`).

**No sistema atual**
1. Pedidos a cada 15 s baixando até 1.000 pedidos inteiros (`fooddf_restaurant_orders`) — pesado para uso contínuo. Criar consulta incremental (só o que mudou) antes de ligar a cozinha.
2. `admin-panel.tsx` tem ~52 KB em 120 linhas (código compactado), difícil de manter. Os recursos novos devem ficar em arquivos próprios; vale reorganizar esse arquivo aos poucos.
3. `fooddf_advance_order` pula de "Aguardando" direto para "Em preparo". Com a cozinha, avaliar separar **Confirmar** de **Enviar para cozinha** (útil para agendados) — opcional, o pedido pediu manter junto.

---

## 12. Decisões pendentes (preciso da sua resposta antes de codar)

1. **Plano:** Garçons/Cozinha só no plano Ilimitado (como Mesas e Reservas) ou para todos?
2. **Login do garçom:** só o código de 6 caracteres (recomendado, mais rápido) ou código + PIN?
3. **Tela da cozinha:** só a aba dentro do painel do dono, ou também o monitor separado com código próprio (recomendado)?
4. **Mesa de colega:** um garçom pode lançar itens numa mesa aberta por outro? (Sugestão: não; o dono transfere.)
5. **Pedido do garçom vai direto para a cozinha** sem o restaurante confirmar? (Entendi que sim.)
6. **Taxa de serviço 10% e dividir conta** entram nesta versão ou depois?
7. **Garçom temporário:** acesso acaba em que horário? (Sugestão: 06:00 do dia seguinte.)
