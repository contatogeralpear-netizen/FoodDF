create or replace function public.fooddf_master_dashboard()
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

  return jsonb_build_object(
    'restaurants', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'name', r.name,
          'slug', r.slug,
          'state', r.state,
          'city', r.city,
          'address', r.address,
          'whatsapp', r.whatsapp,
          'cuisine', r.cuisine,
          'status', r.status,
          'active', r.active,
          'is_demo', r.is_demo,
          'created_at', r.created_at,
          'trial_started_at', p.trial_started_at,
          'requested_plan', p.requested_plan,
          'requested_at', p.requested_at,
          'visits', coalesce(ev.visits, 0),
          'whatsapp_clicks', coalesce(ev.whatsapp_clicks, 0),
          'reviews_count', coalesce(rv.reviews_count, 0),
          'avg_rating', coalesce(rv.avg_rating, 0)
        )
        order by r.created_at desc
      )
      from public.restaurants r
      left join public.restaurant_plans p on p.restaurant_id = r.id
      left join (
        select restaurant_id,
               count(*) filter (where event_type = 'visit')::int as visits,
               count(*) filter (where event_type = 'whatsapp')::int as whatsapp_clicks
          from public.catalog_events
         group by restaurant_id
      ) ev on ev.restaurant_id = r.id
      left join (
        select restaurant_id,
               count(*)::int as reviews_count,
               round(avg(rating)::numeric, 1) as avg_rating
          from public.order_reviews
         group by restaurant_id
      ) rv on rv.restaurant_id = r.id
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'restaurant_id', p.restaurant_id,
          'amount', p.amount,
          'paid_on', p.paid_on,
          'note', p.note
        )
        order by p.paid_on desc
      )
      from fooddf_private.plan_payments p
    ), '[]'::jsonb)
  );
end;
$$;
