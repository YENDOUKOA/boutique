-- =====================================================================
-- Commandes, paiements (Livraison / Wave), déduction de stock et suivi
-- de livraison : à exécuter dans Supabase > SQL Editor.
-- Sans danger si exécuté plusieurs fois (idempotent).
-- Dépend de public.is_admin() (défini dans admin_setup.sql).
-- =====================================================================

create table if not exists public.shop_orders (
  id                  uuid primary key default gen_random_uuid(),
  reference           text not null unique,
  user_id             uuid not null references auth.users(id) on delete cascade,
  customer_name       text not null,
  customer_phone      text not null,
  locality_name       text not null,
  address             text not null,
  items               jsonb not null,
  subtotal            integer not null check (subtotal >= 0),
  delivery_fee        integer not null check (delivery_fee >= 0),
  payment_method      text not null check (payment_method in ('cod', 'wave')),
  payment_fee         integer not null default 0 check (payment_fee >= 0),
  total_amount        integer not null check (total_amount >= 0),
  payment_status      text not null default 'pending' check (payment_status in ('pending', 'confirmed', 'rejected')),
  stock_deducted      boolean not null default false,
  delivery_status     text not null default 'none' check (delivery_status in ('none', 'preparing', 'in_transit', 'delivered')),
  delivery_updated_at timestamptz,
  admin_note          text,
  created_at          timestamptz not null default now(),
  reviewed_at         timestamptz,
  reviewed_by         uuid references auth.users(id)
);

-- Colonnes ajoutées en toute sécurité si la table existait déjà :
alter table public.shop_orders add column if not exists stock_deducted boolean not null default false;
alter table public.shop_orders add column if not exists delivery_status text not null default 'none';
alter table public.shop_orders add column if not exists delivery_updated_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'shop_orders_delivery_status_check'
      and conrelid = 'public.shop_orders'::regclass
  ) then
    alter table public.shop_orders
      add constraint shop_orders_delivery_status_check
      check (delivery_status in ('none', 'preparing', 'in_transit', 'delivered'));
  end if;
end $$;

create index if not exists shop_orders_created_at_idx on public.shop_orders (created_at desc);
create index if not exists shop_orders_user_id_idx on public.shop_orders (user_id);
create index if not exists shop_orders_status_idx on public.shop_orders (payment_status);

alter table public.shop_orders enable row level security;

-- Le client crée uniquement SA propre commande, toujours en attente de vérification admin.
drop policy if exists shop_orders_insert_own on public.shop_orders;
create policy shop_orders_insert_own on public.shop_orders
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and payment_status = 'pending'
    and stock_deducted = false
    and delivery_status = 'none'
  );

-- Le client voit ses propres commandes ; l'admin voit toutes les commandes et paiements initiés.
drop policy if exists shop_orders_select_own_or_admin on public.shop_orders;
create policy shop_orders_select_own_or_admin on public.shop_orders
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Seul l'administrateur peut confirmer/rejeter un paiement ou changer l'état de livraison.
drop policy if exists shop_orders_update_admin on public.shop_orders;
create policy shop_orders_update_admin on public.shop_orders
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Seul l'administrateur peut supprimer une commande.
drop policy if exists shop_orders_delete_admin on public.shop_orders;
create policy shop_orders_delete_admin on public.shop_orders
  for delete to authenticated
  using (public.is_admin());

-- =====================================================================
-- Fonction atomique : confirmer un paiement + diminuer le stock une seule fois
-- + passer automatiquement la livraison à « preparing » (Préparation).
-- =====================================================================
create or replace function public.confirm_shop_order_payment(
  p_order_id   uuid,
  p_admin_note text default null
)
returns public.shop_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order   public.shop_orders;
  v_item    jsonb;
  v_vid     uuid;
  v_qty     integer;
  v_name    text;
  v_current integer;
begin
  if not public.is_admin() then
    raise exception 'Droits administrateur requis.';
  end if;

  select * into v_order
  from public.shop_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Commande introuvable.';
  end if;

  -- Idempotent : si déjà confirmé et stock déjà déduit, on ne déduit jamais deux fois.
  if not v_order.stock_deducted then
    for v_item in select * from jsonb_array_elements(v_order.items) loop
      v_vid := (v_item->>'variantId')::uuid;
      v_qty := greatest(0, coalesce((v_item->>'quantity')::integer, 0));
      v_name := coalesce(v_item->>'name', 'Article');

      if v_qty <= 0 then
        continue;
      end if;

      select stock_quantity into v_current
      from public.product_variants
      where id = v_vid
      for update;

      if not found then
        raise exception 'Variante introuvable pour « % ».', v_name;
      end if;

      if v_current < v_qty then
        raise exception 'Stock insuffisant pour « % » (stock actuel : %, commandé : %).', v_name, v_current, v_qty;
      end if;

      update public.product_variants
      set stock_quantity = stock_quantity - v_qty
      where id = v_vid;
    end loop;
  end if;

  update public.shop_orders
  set
    payment_status      = 'confirmed',
    stock_deducted      = true,
    delivery_status     = case when delivery_status = 'none' then 'preparing' else delivery_status end,
    delivery_updated_at = case when delivery_status = 'none' then now() else delivery_updated_at end,
    admin_note          = coalesce(nullif(btrim(p_admin_note), ''), admin_note),
    reviewed_at         = now(),
    reviewed_by         = auth.uid()
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

grant execute on function public.confirm_shop_order_payment(uuid, text) to authenticated;

-- SÉCURITÉ : avant de cliquer sur « Confirmer », vérifiez toujours le montant
-- réellement reçu dans votre application Wave Business.
