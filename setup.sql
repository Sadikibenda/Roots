-- Use a fresh test project. Run once. Only the SQL editor writes sample entries.
begin;
create table public.sample_contributions (
  investor_id uuid not null references auth.users(id) on delete cascade,
  posted_on date not null,
  cents integer not null check (cents > 0),
  primary key (investor_id, posted_on)
);
alter table public.sample_contributions enable row level security;
revoke all on public.sample_contributions from public, anon, authenticated;
grant select on public.sample_contributions to authenticated;
create policy own_statement on public.sample_contributions for select
to authenticated using (investor_id = (select auth.uid()));
commit;
