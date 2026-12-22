-- =====================================================================
-- Administration : à exécuter UNE FOIS dans Supabase > SQL Editor.
-- Sans danger si exécuté plusieurs fois. Ne supprime ni ne modifie vos données.
-- =====================================================================

-- 1) Table des rôles + fonction is_admin()
create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role    text not null,
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;
drop policy if exists roles_select_own on public.user_roles;
create policy roles_select_own on public.user_roles
  for select to authenticated using (user_id = auth.uid());
-- Aucune policy d'écriture : personne ne peut se donner le rôle admin depuis le site.

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles where user_id = auth.uid() and role::text = 'admin'
  );
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- 2) L'admin peut tout gérer sur le catalogue (les visiteurs gardent leurs droits actuels)
do $$
declare t text;
begin
  foreach t in array array['products','product_variants','product_images','categories','localities'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('drop policy if exists admin_all on public.%I', t);
      execute format(
        'create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    end if;
  end loop;
end $$;

-- 3) Photos produits : bucket public en lecture, écriture réservée à l'admin
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "product-images lecture publique" on storage.objects;
create policy "product-images lecture publique" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product-images ajout admin" on storage.objects;
create policy "product-images ajout admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "product-images modif admin" on storage.objects;
create policy "product-images modif admin" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "product-images suppression admin" on storage.objects;
create policy "product-images suppression admin" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

-- 4) VOTRE compte administrateur : décommentez UNE ligne, mettez votre e-mail ou numéro, puis exécutez.
--    (Inscrivez-vous d'abord sur le site pour que le compte existe.)
-- insert into public.user_roles (user_id, role)
--   select id, 'admin' from auth.users where email = 'vous@exemple.com' on conflict do nothing;
-- insert into public.user_roles (user_id, role)
--   select id, 'admin' from auth.users where phone = '2250701020304' on conflict do nothing;   -- sans le "+"
