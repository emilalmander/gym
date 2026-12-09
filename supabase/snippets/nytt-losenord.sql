-- Sätt ett nytt lösenord åt en spelare som har glömt sitt.
-- Behövs när appen körs utan egen e-posttjänst ("Glömt lösenord" skickar då inget mejl).
-- Kör i Supabase → SQL Editor. Byt e-postadress och lösenord (minst 8 tecken).
-- Ge spelaren lösenordet och be hen byta det under Profil.
update auth.users
   set encrypted_password = extensions.crypt('BytMig123', extensions.gen_salt('bf')),
       updated_at = now()
 where email = lower('spelarens.epost@example.com');
