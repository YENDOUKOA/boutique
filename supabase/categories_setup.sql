-- =====================================================================
-- Catégories de la boutique ZOE : à exécuter UNE FOIS dans Supabase > SQL Editor.
-- Sans danger si exécuté plusieurs fois (n'écrase aucune donnée existante).
-- =====================================================================

do $$
declare
  has_slug boolean;
  cat record;
begin
  if to_regclass('public.categories') is null then
    raise notice 'La table public.categories est introuvable.';
    return;
  end if;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'categories'
      and column_name = 'slug'
  ) into has_slug;

  for cat in
    select * from (values
      ('Denrées alimentaires', 'denrees-alimentaires'),
      ('Produits cosmétiques', 'produits-cosmetiques'),
      ('Pagnes',               'pagnes'),
      ('Bijoux',               'bijoux'),
      ('Divers',               'divers')
    ) as t(name, slug)
  loop
    if not exists (
      select 1 from public.categories c where lower(c.name) = lower(cat.name)
    ) then
      if has_slug then
        insert into public.categories (name, slug) values (cat.name, cat.slug);
      else
        insert into public.categories (name) values (cat.name);
      end if;
    end if;
  end loop;
end $$;
