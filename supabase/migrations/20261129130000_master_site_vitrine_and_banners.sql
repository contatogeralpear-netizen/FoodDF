alter table public.platform_banners
  add column if not exists description_1 text not null default '',
  add column if not exists description_2 text not null default '',
  add column if not exists placement text not null default 'home_extra';

do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'platform_banners'
       and policyname = 'banner_authenticated_read'
  ) then
    create policy banner_authenticated_read
      on public.platform_banners
      for select
      to authenticated
      using (active or (select fooddf_private.master_allowed()));
  end if;

  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'platform_banners'
       and policyname = 'banner_master_allowed_all'
  ) then
    create policy banner_master_allowed_all
      on public.platform_banners
      for all
      to authenticated
      using ((select fooddf_private.master_allowed()))
      with check ((select fooddf_private.master_allowed()));
  end if;

  if not exists (
    select 1 from pg_policies
     where schemaname = 'storage'
       and tablename = 'objects'
       and policyname = 'public_platform_banners_read'
  ) then
    create policy public_platform_banners_read
      on storage.objects
      for select
      to anon, authenticated
      using (bucket_id = 'platform-banners');
  end if;

  if not exists (
    select 1 from pg_policies
     where schemaname = 'storage'
       and tablename = 'objects'
       and policyname = 'master_allowed_banner_upload'
  ) then
    create policy master_allowed_banner_upload
      on storage.objects
      for insert
      to authenticated
      with check (bucket_id = 'platform-banners' and (select fooddf_private.master_allowed()));
  end if;

  if not exists (
    select 1 from pg_policies
     where schemaname = 'storage'
       and tablename = 'objects'
       and policyname = 'master_allowed_banner_update'
  ) then
    create policy master_allowed_banner_update
      on storage.objects
      for update
      to authenticated
      using (bucket_id = 'platform-banners' and (select fooddf_private.master_allowed()))
      with check (bucket_id = 'platform-banners' and (select fooddf_private.master_allowed()));
  end if;
end $$;

create table if not exists public.site_vitrine_config (
  key text primary key check (length(key) between 1 and 80),
  value jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.site_vitrine_config enable row level security;

grant select on public.site_vitrine_config to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'site_vitrine_config'
       and policyname = 'site_vitrine_public_read'
  ) then
    create policy site_vitrine_public_read
      on public.site_vitrine_config
      for select
      to anon, authenticated
      using (true);
  end if;
end $$;

create or replace function public.fooddf_master_save_vitrine(p_key text, p_value jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  if p_key not in ('cravings_categories', 'featured_brasilia_restaurants') then
    raise exception 'Chave de vitrine inválida';
  end if;

  insert into public.site_vitrine_config (key, value, updated_at, updated_by)
  values (p_key, coalesce(p_value, '[]'::jsonb), now(), auth.uid())
  on conflict (key) do update
    set value = excluded.value,
        updated_at = now(),
        updated_by = auth.uid();

  return coalesce(p_value, '[]'::jsonb);
end;
$$;

grant execute on function public.fooddf_master_save_vitrine(text, jsonb) to authenticated;
