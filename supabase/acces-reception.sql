-- =====================================================================
-- ACCÈS RESTREINT DE LA RÉCEPTION (à coller UNE FOIS dans Supabase > SQL Editor > Run)
-- Résultat : la réception (rôle « reception ») ne voit et ne traite que les RÉSERVATIONS.
-- Les avis, clients premium et abonnés deviennent réservés à la direction (rôle « direction »).
-- Sans danger si relancé : aucune donnée n'est supprimée ni modifiée.
-- =====================================================================
do $$
declare p record;
begin
  -- 1) AVIS : lecture et traitement réservés à la direction
  for p in select policyname from pg_policies where schemaname='public' and tablename='reviews' and cmd in ('SELECT','UPDATE') loop
    execute format('drop policy %I on public.reviews', p.policyname);
  end loop;
  create policy "direction: lire les avis" on public.reviews
    for select to authenticated
    using (exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'direction'));
  create policy "direction: traiter les avis" on public.reviews
    for update to authenticated
    using      (exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'direction'))
    with check (exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'direction'));

  -- 2) CLIENTS PREMIUM : lecture et ajout réservés à la direction
  if to_regclass('public.clients_premium') is not null then
    for p in select policyname from pg_policies where schemaname='public' and tablename='clients_premium' and cmd in ('SELECT','INSERT') loop
      execute format('drop policy %I on public.clients_premium', p.policyname);
    end loop;
    create policy "direction: lire premium" on public.clients_premium
      for select to authenticated
      using (exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'direction'));
    create policy "direction: ajouter premium" on public.clients_premium
      for insert to authenticated
      with check (exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'direction'));
  end if;

  -- 3) ABONNÉS (newsletter) : lecture réservée à la direction (l'inscription publique reste ouverte)
  if to_regclass('public.abonnes') is not null then
    for p in select policyname from pg_policies where schemaname='public' and tablename='abonnes' and cmd = 'SELECT' loop
      execute format('drop policy %I on public.abonnes', p.policyname);
    end loop;
    create policy "direction: lire les abonnés" on public.abonnes
      for select to authenticated
      using (exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'direction'));
  end if;
end $$;

-- Les RÉSERVATIONS ne changent pas : tout le personnel (réception comprise) les lit et les traite ;
-- seule la direction peut les supprimer.

-- =====================================================================
-- CRÉER UN COMPTE RÉCEPTION
-- 1. Supabase > Authentication > Users > Add user : e-mail + mot de passe, « Auto Confirm User » coché.
-- 2. Copier l'identifiant du compte (colonne « UID »).
-- 3. Exécuter (en remplaçant l'UID) :
--    insert into public.staff (user_id, role) values ('COLLER-ICI-L-UID', 'reception');
-- Pour changer un compte existant en réception :
--    update public.staff set role = 'reception' where user_id = 'COLLER-ICI-L-UID';
-- =====================================================================
