-- Gör ett konto till tränare. Kör i Supabase → SQL Editor.
-- Byt e-postadressen. Tränaren ser tränarvyn (Mina lag) nästa gång appen laddas.
update public.profiles
   set role = 'coach'
 where id = (select id from auth.users where email = lower('tranarens.epost@example.com'));

-- Ångra (gör kontot till spelare igen):
-- update public.profiles set role = 'player'
--  where id = (select id from auth.users where email = lower('tranarens.epost@example.com'));
