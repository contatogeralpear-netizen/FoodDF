-- Endurecimento de segurança (auditoria de 30/11/2026), fase 2.
-- Aplicada depois de SUPABASE_SECRET_KEY estar na Vercel e do código que chama estas
-- funções com o cliente privilegiado (database(true)) estar publicado (commit 9fbd2b9).
-- Sem essa chave no servidor, o registro de pedidos e de avaliações para de funcionar.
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
