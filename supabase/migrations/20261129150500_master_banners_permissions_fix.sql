grant usage on schema fooddf_private to authenticated;
grant execute on function fooddf_private.master_allowed() to authenticated;

create or replace function public.fooddf_master_list_banners()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not fooddf_private.master_allowed() then
    raise exception 'Acesso não autorizado' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(b) order by b.sort_order asc, b.created_at asc)
      from public.platform_banners b
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.fooddf_master_list_banners() to authenticated;
