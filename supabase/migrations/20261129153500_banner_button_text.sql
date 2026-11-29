alter table public.platform_banners
  add column if not exists button_text text not null default '';
