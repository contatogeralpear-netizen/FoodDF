-- Endurecimento de segurança (auditoria de 30/11/2026), fase 2.
--
-- NÃO APLICAR antes de:
--   1. SUPABASE_SECRET_KEY estar configurada na Vercel (Production), como variável Sensitive;
--   2. o código que chama estas funções com o cliente privilegiado (database(true)) estar publicado.
-- Aplicar antes disso derruba o registro de pedidos e de avaliações em produção.
--
-- Depois de aplicar, mova este arquivo para supabase/migrations/ com a versão registrada.
--
-- Efeito: fooddf_place_order e fooddf_submit_review deixam de poder ser chamadas direto
-- pela API REST com a chave pública. Só o servidor (service_role) chama, com o limite de
-- requisições calculado no servidor a partir do IP real do cliente.

revoke execute on function public.fooddf_place_order(text, uuid, text, text, text, text, text, text, text, text, text, integer, jsonb, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.fooddf_place_order(text, uuid, text, text, text, text, text, text, text, text, text, integer, jsonb, integer, integer, integer)
  to service_role;

revoke execute on function public.fooddf_submit_review(text, text, text, integer, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.fooddf_submit_review(text, text, text, integer, text, jsonb)
  to service_role;
