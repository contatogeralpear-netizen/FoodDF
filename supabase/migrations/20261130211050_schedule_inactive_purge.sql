-- Agenda a exclusão de contas inativas: todo dia às 06:00 UTC (03:00 em Brasília), até 50 contas por vez.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
select cron.schedule('fooddf-purge-inactive-accounts', '0 6 * * *', $$select fooddf_private.purge_inactive_accounts(50, 6)$$);
