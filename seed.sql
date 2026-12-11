-- Replace the two email addresses with your confirmed test accounts.
do $$
declare
  a uuid;
  b uuid;
begin
  select id into strict a from auth.users where email = 'a@example.com';
  select id into strict b from auth.users where email = 'b@example.com';
  if a = b then raise exception 'Use two distinct accounts'; end if;
  insert into public.sample_contributions values
    (a,'2026-12-01',100000),(a,'2026-12-04',5000),(a,'2026-12-11',5000),
    (a,'2026-12-18',5000),(a,'2026-12-25',5000),(b,'2026-12-01',100000)
    on conflict (investor_id,posted_on) do update set cents = excluded.cents;
end $$;
