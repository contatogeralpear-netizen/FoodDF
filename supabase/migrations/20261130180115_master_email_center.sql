-- Central de e-mails do painel master + boas-vindas automáticas (Resend).
-- Tabelas ficam em fooddf_private (fora da API REST); acesso só pelas funções abaixo:
--   fooddf_master_email_*   → conta master logada (checam fooddf_private.master_allowed())
--   fooddf_email_* / welcome → só o servidor (service_role)

create table if not exists fooddf_private.email_templates (
  key text primary key check (key ~ '^[a-z0-9_]{2,60}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 200),
  subject text not null check (char_length(subject) between 3 and 150),
  heading text not null check (char_length(heading) between 2 and 120),
  body text not null check (char_length(body) between 10 and 5000),
  cta_label text check (cta_label is null or char_length(cta_label) <= 40),
  cta_url text check (cta_url is null or (char_length(cta_url) <= 300 and cta_url ~ '^(https://|/|\{\{\s*(painel|site)\s*\}\})')),
  default_subject text not null,
  default_heading text not null,
  default_body text not null,
  default_cta_label text,
  default_cta_url text,
  automatic boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table if not exists fooddf_private.email_messages (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('draft', 'sent', 'partial', 'failed')),
  audience text not null check (audience in ('all', 'individual', 'automatic')),
  restaurant_id text,
  template_key text,
  subject text not null check (char_length(subject) <= 150),
  heading text not null check (char_length(heading) <= 120),
  body text not null check (char_length(body) <= 5000),
  cta_label text check (cta_label is null or char_length(cta_label) <= 40),
  cta_url text check (cta_url is null or char_length(cta_url) <= 300),
  recipients jsonb not null default '[]'::jsonb check (jsonb_typeof(recipients) = 'array'),
  recipient_count integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists email_messages_status_created_idx on fooddf_private.email_messages (status, created_at desc);

create table if not exists fooddf_private.welcome_emails (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sent_at timestamptz not null default now()
);

alter table fooddf_private.email_templates enable row level security;
alter table fooddf_private.email_messages enable row level security;
alter table fooddf_private.welcome_emails enable row level security;
revoke all on fooddf_private.email_templates, fooddf_private.email_messages, fooddf_private.welcome_emails from public, anon, authenticated;

-- Modelos prontos (editáveis no painel; "restaurar padrão" volta para default_*).
insert into fooddf_private.email_templates
  (key, name, description, subject, heading, body, cta_label, cta_url, default_subject, default_heading, default_body, default_cta_label, default_cta_url, automatic, sort_order)
select key, name, description, subject, heading, body, cta_label, cta_url, subject, heading, body, cta_label, cta_url, automatic, sort_order
from (values
  ('welcome', 'Boas-vindas (automático)', 'Enviado sozinho quando um restaurante confirma o cadastro.',
   'Boas-vindas ao FOODDF! Seu cardápio digital começa agora',
   'Seu cardápio digital começa agora',
   E'Olá, equipe do {{restaurante}}! Sua conta no **FOODDF** está confirmada. Em poucos passos seu restaurante já recebe pedidos pelo WhatsApp:\n\n1. **Complete os dados do restaurante**: endereço, horários, bairros atendidos, entrega e retirada.\n2. **Monte seu cardápio**: categorias, fotos, preços, promoções e adicionais.\n3. **Configure WhatsApp e Pix**: os pedidos chegam no seu WhatsApp e o pagamento cai direto na sua conta.\n4. **Publique e compartilhe**: divulgue o link do seu cardápio nas redes sociais e no WhatsApp.\n\nPrecisa de ajuda? Abra a aba **Suporte** no seu painel e fale com a equipe do FOODDF.',
   'Acessar meu painel', '{{painel}}', true, 1),
  ('novidade', 'Novidade na plataforma', 'Anuncie um recurso novo para todos os restaurantes.',
   'Tem novidade no FOODDF para o {{restaurante}}',
   'Novidade no seu painel',
   E'Olá, equipe do {{restaurante}}!\n\nAcabamos de lançar uma novidade no FOODDF: **[descreva a novidade aqui]**.\n\nEla já está disponível no seu painel, sem custo adicional.',
   'Ver no painel', '{{painel}}', false, 2),
  ('cardapio', 'Complete seu cardápio', 'Incentive restaurantes a terminar o cadastro do cardápio.',
   '{{restaurante}}, seu cardápio está quase pronto',
   'Falta pouco para receber pedidos',
   E'Olá, equipe do {{restaurante}}!\n\nUm cardápio completo vende mais. Reserve alguns minutos para:\n\n- Adicionar fotos aos pratos mais pedidos\n- Revisar preços, promoções e adicionais\n- Conferir horários de funcionamento e bairros de entrega\n\nQuando terminar, publique e compartilhe o link do seu cardápio.',
   'Completar cardápio', '{{painel}}', false, 3),
  ('planos', 'Planos e serviços', 'Apresente os planos pagos e os serviços de destaque.',
   'Mais itens e destaque para o {{restaurante}}',
   'Leve seu cardápio para o próximo nível',
   E'Olá, equipe do {{restaurante}}!\n\nNo FOODDF você escolhe o plano que cabe no seu restaurante:\n\n- **Até 20 itens**: R$ 19,90/mês\n- **Até 50 itens**: R$ 49,90/mês\n- **Cadastro ilimitado**: R$ 119,90/mês\n- **Destaque do restaurante**: R$ 49,90\n\nSolicite pelo seu painel, na área de Serviços e Planos.',
   'Ver planos', '{{painel}}', false, 4),
  ('aviso', 'Aviso importante', 'Comunicados de manutenção, mudanças de política e afins.',
   'Aviso importante do FOODDF',
   'Aviso importante',
   E'Olá, equipe do {{restaurante}}!\n\n[Escreva aqui o aviso: manutenção programada, mudança de política, prazo importante etc.]\n\nQualquer dúvida, fale com a gente pela aba **Suporte** do seu painel.',
   'Acessar o painel', '{{painel}}', false, 5),
  ('promocao', 'Campanha / data comemorativa', 'Convide os restaurantes a preparar promoções sazonais.',
   'Prepare o {{restaurante}} para [data comemorativa]',
   'Hora de preparar sua promoção',
   E'Olá, equipe do {{restaurante}}!\n\n[Data comemorativa] está chegando e é uma ótima oportunidade para vender mais:\n\n- Ative o banner promocional do seu cardápio\n- Marque pratos em promoção com preço especial\n- Compartilhe o link do cardápio no WhatsApp e no Instagram',
   'Criar promoção', '{{painel}}', false, 6)
) as seed(key, name, description, subject, heading, body, cta_label, cta_url, automatic, sort_order)
on conflict (key) do nothing;

-- ===== Painel master =====

create or replace function public.fooddf_master_email_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  return jsonb_build_object(
    'templates', coalesce((select jsonb_agg(to_jsonb(t) order by t.sort_order, t.name) from fooddf_private.email_templates t), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) order by coalesce(m.sent_at, m.updated_at) desc)
                          from (select * from fooddf_private.email_messages order by coalesce(sent_at, updated_at) desc limit 300) m), '[]'::jsonb),
    'stats', (select jsonb_build_object(
      'sent_messages', count(*) filter (where status in ('sent', 'partial')),
      'delivered', coalesce(sum(sent_count) filter (where status in ('sent', 'partial')), 0),
      'failed', coalesce(sum(failed_count), 0),
      'drafts', count(*) filter (where status = 'draft'),
      'last_30_days', coalesce(sum(sent_count) filter (where status in ('sent', 'partial') and sent_at > now() - interval '30 days'), 0),
      'automatic', count(*) filter (where audience = 'automatic')
    ) from fooddf_private.email_messages)
  );
end;
$$;

create or replace function public.fooddf_master_email_recipients()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'restaurant_id', r.id, 'restaurant_name', r.name, 'email', lower(u.email),
      'city', r.city, 'state', r.state, 'status', r.status, 'active', r.active, 'is_demo', r.is_demo
    ) order by r.name)
    from public.restaurants r
    join auth.users u on u.id = r.owner_id
    where u.email is not null and u.email_confirmed_at is not null
      and not exists (select 1 from fooddf_private.restaurant_restrictions x where x.restaurant_id = r.id and x.deleted_at is not null)
  ), '[]'::jsonb);
end;
$$;

create or replace function public.fooddf_master_email_save_template(
  p_key text, p_subject text, p_heading text, p_body text, p_cta_label text, p_cta_url text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update fooddf_private.email_templates
     set subject = trim(p_subject), heading = trim(p_heading), body = trim(p_body),
         cta_label = nullif(trim(coalesce(p_cta_label, '')), ''), cta_url = nullif(trim(coalesce(p_cta_url, '')), ''),
         updated_at = now(), updated_by = auth.uid()
   where key = p_key;
  if not found then raise exception 'Modelo não encontrado'; end if;
end;
$$;

create or replace function public.fooddf_master_email_reset_template(p_key text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  update fooddf_private.email_templates
     set subject = default_subject, heading = default_heading, body = default_body,
         cta_label = default_cta_label, cta_url = default_cta_url, updated_at = now(), updated_by = auth.uid()
   where key = p_key;
  if not found then raise exception 'Modelo não encontrado'; end if;
end;
$$;

create or replace function public.fooddf_master_email_save_draft(
  p_id uuid, p_audience text, p_restaurant_id text, p_template_key text,
  p_subject text, p_heading text, p_body text, p_cta_label text, p_cta_url text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  if p_audience not in ('all', 'individual') then raise exception 'Público inválido'; end if;
  if p_id is not null then
    update fooddf_private.email_messages
       set audience = p_audience, restaurant_id = nullif(p_restaurant_id, ''), template_key = p_template_key,
           subject = coalesce(p_subject, ''), heading = coalesce(p_heading, ''), body = coalesce(p_body, ''),
           cta_label = nullif(trim(coalesce(p_cta_label, '')), ''), cta_url = nullif(trim(coalesce(p_cta_url, '')), ''),
           updated_at = now()
     where id = p_id and status = 'draft'
     returning id into v_id;
    if v_id is not null then return v_id; end if;
  end if;
  insert into fooddf_private.email_messages (status, audience, restaurant_id, template_key, subject, heading, body, cta_label, cta_url, created_by)
  values ('draft', p_audience, nullif(p_restaurant_id, ''), p_template_key, coalesce(p_subject, ''), coalesce(p_heading, ''), coalesce(p_body, ''),
          nullif(trim(coalesce(p_cta_label, '')), ''), nullif(trim(coalesce(p_cta_url, '')), ''), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.fooddf_master_email_delete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not fooddf_private.master_allowed() then raise exception 'Acesso não autorizado' using errcode = '42501'; end if;
  delete from fooddf_private.email_messages where id = p_id;
  if not found then raise exception 'E-mail não encontrado'; end if;
end;
$$;

-- ===== Servidor (service_role) =====

create or replace function public.fooddf_email_template(p_key text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(t) from fooddf_private.email_templates t where t.key = p_key;
$$;

create or replace function public.fooddf_email_log(
  p_id uuid, p_status text, p_audience text, p_template_key text,
  p_subject text, p_heading text, p_body text, p_cta_label text, p_cta_url text,
  p_recipients jsonb, p_sent_count integer, p_failed_count integer, p_created_by uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_id is not null then
    update fooddf_private.email_messages
       set status = p_status, audience = p_audience, template_key = p_template_key,
           subject = left(p_subject, 150), heading = left(p_heading, 120), body = left(p_body, 5000),
           cta_label = p_cta_label, cta_url = p_cta_url, recipients = coalesce(p_recipients, '[]'::jsonb),
           recipient_count = jsonb_array_length(coalesce(p_recipients, '[]'::jsonb)),
           sent_count = p_sent_count, failed_count = p_failed_count, sent_at = now(), updated_at = now()
     where id = p_id
     returning id into v_id;
    if v_id is not null then return v_id; end if;
  end if;
  insert into fooddf_private.email_messages
    (status, audience, template_key, subject, heading, body, cta_label, cta_url, recipients, recipient_count, sent_count, failed_count, created_by, sent_at)
  values (p_status, p_audience, p_template_key, left(p_subject, 150), left(p_heading, 120), left(p_body, 5000), p_cta_label, p_cta_url,
          coalesce(p_recipients, '[]'::jsonb), jsonb_array_length(coalesce(p_recipients, '[]'::jsonb)), p_sent_count, p_failed_count, p_created_by, now())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.fooddf_claim_welcome_email(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into fooddf_private.welcome_emails (user_id) values (p_user_id) on conflict (user_id) do nothing;
  return found;
end;
$$;

create or replace function public.fooddf_release_welcome_email(p_user_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from fooddf_private.welcome_emails where user_id = p_user_id;
$$;

-- Permissões: funções master só para usuários logados (a checagem master_allowed vale dentro delas);
-- funções de servidor só para service_role.
revoke execute on function public.fooddf_master_email_overview() from public, anon;
revoke execute on function public.fooddf_master_email_recipients() from public, anon;
revoke execute on function public.fooddf_master_email_save_template(text, text, text, text, text, text) from public, anon;
revoke execute on function public.fooddf_master_email_reset_template(text) from public, anon;
revoke execute on function public.fooddf_master_email_save_draft(uuid, text, text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.fooddf_master_email_delete(uuid) from public, anon;
grant execute on function public.fooddf_master_email_overview() to authenticated, service_role;
grant execute on function public.fooddf_master_email_recipients() to authenticated, service_role;
grant execute on function public.fooddf_master_email_save_template(text, text, text, text, text, text) to authenticated, service_role;
grant execute on function public.fooddf_master_email_reset_template(text) to authenticated, service_role;
grant execute on function public.fooddf_master_email_save_draft(uuid, text, text, text, text, text, text, text, text) to authenticated, service_role;
grant execute on function public.fooddf_master_email_delete(uuid) to authenticated, service_role;

revoke execute on function public.fooddf_email_template(text) from public, anon, authenticated;
revoke execute on function public.fooddf_email_log(uuid, text, text, text, text, text, text, text, text, jsonb, integer, integer, uuid) from public, anon, authenticated;
revoke execute on function public.fooddf_claim_welcome_email(uuid) from public, anon, authenticated;
revoke execute on function public.fooddf_release_welcome_email(uuid) from public, anon, authenticated;
grant execute on function public.fooddf_email_template(text) to service_role;
grant execute on function public.fooddf_email_log(uuid, text, text, text, text, text, text, text, text, jsonb, integer, integer, uuid) to service_role;
grant execute on function public.fooddf_claim_welcome_email(uuid) to service_role;
grant execute on function public.fooddf_release_welcome_email(uuid) to service_role;
