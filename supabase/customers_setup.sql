-- =====================================================================
-- Liste des clients pour l'administrateur ZOE :
-- à exécuter UNE FOIS dans Supabase > SQL Editor.
-- Sans danger si exécuté plusieurs fois (idempotent).
-- Dépend de public.is_admin() (admin_setup.sql) et public.shop_orders (orders_setup.sql).
-- =====================================================================

create or replace function public.list_admin_customers()
returns table (
  id             uuid,
  full_name      text,
  phone          text,
  email          text,
  created_at     timestamptz,
  orders_count   bigint,
  total_spent    bigint,
  last_order_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Droits administrateur requis.';
  end if;

  return query
  with order_stats as (
    select
      o.user_id,
      count(*)::bigint as orders_count,
      coalesce(sum(case when o.payment_status <> 'rejected' then o.total_amount else 0 end), 0)::bigint as total_spent,
      max(o.created_at) as last_order_at
    from public.shop_orders o
    group by o.user_id
  )
  select
    u.id,
    coalesce(
      nullif(btrim(concat_ws(' ', u.raw_user_meta_data->>'first_name', u.raw_user_meta_data->>'last_name')), ''),
      'Client'
    ) as full_name,
    coalesce(
      nullif(btrim(u.raw_user_meta_data->>'phone'), ''),
      case when u.phone is not null and u.phone <> '' then '+' || ltrim(u.phone, '+') else null end
    ) as phone,
    case
      when u.email is null or lower(u.email) like '%@zoe-boutique.com' then nullif(btrim(u.raw_user_meta_data->>'real_email'), '')
      else u.email
    end as email,
    u.created_at,
    coalesce(s.orders_count, 0)::bigint as orders_count,
    coalesce(s.total_spent, 0)::bigint as total_spent,
    s.last_order_at
  from auth.users u
  left join order_stats s on s.user_id = u.id
  order by u.created_at desc;
end;
$$;

grant execute on function public.list_admin_customers() to authenticated;
