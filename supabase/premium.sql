-- =====================================================================
-- Clients premium (tarif préférentiel) — visible UNIQUEMENT par le personnel
-- À coller UNE FOIS dans Supabase > SQL Editor > Run. Sans danger si relancé.
-- =====================================================================
create table if not exists public.clients_premium (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  nom         text not null check (char_length(nom) between 1 and 120),
  tel         text check (tel is null or char_length(tel) between 3 and 30),
  email       text check (email is null or char_length(email) <= 120),
  note        text check (note is null or char_length(note) <= 300),
  constraint prem_contact check (tel is not null or email is not null)
);
alter table public.clients_premium enable row level security;
revoke all on public.clients_premium from anon, authenticated;
grant select, insert, delete on public.clients_premium to authenticated;

drop policy if exists "personnel: lire premium" on public.clients_premium;
create policy "personnel: lire premium" on public.clients_premium
  for select to authenticated using (exists (select 1 from public.staff s where s.user_id = auth.uid()));
drop policy if exists "personnel: ajouter premium" on public.clients_premium;
create policy "personnel: ajouter premium" on public.clients_premium
  for insert to authenticated with check (exists (select 1 from public.staff s where s.user_id = auth.uid()));
drop policy if exists "direction: retirer premium" on public.clients_premium;
create policy "direction: retirer premium" on public.clients_premium
  for delete to authenticated using (exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'direction'));
