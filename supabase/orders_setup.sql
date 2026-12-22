-- =====================================================================
-- Commandes et paiements (Livraison / Wave) : à exécuter UNE FOIS
-- dans Supabase > SQL Editor.
-- Sans danger si exécuté plusieurs fois. Ne modifie aucune table existante.
-- Dépend de public.is_admin() (défini dans admin_setup.sql).
-- =====================================================================

create table if not exists public.shop_orders (
  id             uuid primary key default gen_random_uuid(),
  reference      text not null unique,
  user_id        uuid not null references auth.users(id) on delete cascade,
  customer_name  text not null,
  customer_phone text not null,
  locality_name  text not null,
  address        text not null,
  items          jsonb not null,
  subtotal       integer not null check (subtotal >= 0),
  delivery_fee   integer not null check (delivery_fee >= 0),
  payment_method text not null check (payment_method in ('cod', 'wave')),
  payment_fee    integer not null default 0 check (payment_fee >= 0),
  total_amount   integer not null check (total_amount >= 0),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'confirmed', 'rejected')),
  admin_note     text,
  created_at     timestamptz not null default now(),
  reviewed_at    timestamptz,
  reviewed_by    uuid references auth.users(id)
);

create index if not exists shop_orders_created_at_idx on public.shop_orders (created_at desc);
create index if not exists shop_orders_user_id_idx on public.shop_orders (user_id);
create index if not exists shop_orders_status_idx on public.shop_orders (payment_status);

alter table public.shop_orders enable row level security;

-- Le client crée uniquement SA propre commande, toujours en attente de vérification admin.
drop policy if exists shop_orders_insert_own on public.shop_orders;
create policy shop_orders_insert_own on public.shop_orders
  for insert to authenticated
  with check (user_id = auth.uid() and payment_status = 'pending');

-- Le client voit ses propres commandes ; l'admin voit toutes les commandes et paiements initiés.
drop policy if exists shop_orders_select_own_or_admin on public.shop_orders;
create policy shop_orders_select_own_or_admin on public.shop_orders
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Seul l'administrateur peut confirmer ou rejeter un paiement.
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

-- SÉCURITÉ : avant de cliquer sur « Confirmer », vérifiez toujours le montant
-- réellement reçu dans votre application Wave Business.
