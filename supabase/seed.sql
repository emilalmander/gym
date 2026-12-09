-- =====================================================================
-- GAMEPLAN GYM – testdata för lokal utveckling
--
-- Testkonton (lösenord: gameplan123):
--   spelare@gym.test  – "Alex", vänsternia, van. Matcher, planträningar och
--                       åtta veckors historik. Med i tränarens grupp och delar allt.
--   annan@gym.test    – "Sam", används för att kontrollera att data inte läcker
--                       mellan konton (inte med i någon grupp).
--   tranare@gym.test  – "Kim", tränare för gruppen "F15 Testlaget" (kod TEST-2345).
--   tranare2@gym.test – "Robin", tränare utan grupper (för integritetstester).
--
-- Körs automatiskt vid `npx supabase db reset`. Använd ALDRIG i produktion
-- (`supabase db push` kör bara migreringarna).
-- =====================================================================

do $$
declare
  alex uuid := '11111111-1111-4111-8111-111111111111';
  sam uuid := '22222222-2222-4222-8222-222222222222';
  kim uuid := '33333333-3333-4333-8333-333333333333';
  robin uuid := '44444444-4444-4444-8444-444444444444';
  test_group uuid := '55555555-5555-4555-8555-555555555555';
  today date := (now() at time zone 'Europe/Stockholm')::date;
  monday date := today - (extract(isodow from today)::int - 1);
  u record;
  wk int;
  d int;
  w_id uuid;
  e_id uuid;
  s int;
  kg numeric;
begin
  for u in
    select * from (values
      (alex, 'spelare@gym.test', 'Alex'),
      (sam, 'annan@gym.test', 'Sam'),
      (kim, 'tranare@gym.test', 'Kim'),
      (robin, 'tranare2@gym.test', 'Robin')
    ) as t(id, email, name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('gameplan123', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('display_name', u.name, 'privacy_ack', 'true'),
      now() - interval '90 days', now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;

  update public.profiles set role = 'coach', onboarded_at = now() where id in (kim, robin);

  -- ---------------------------------------------------------- Alex
  update public.profiles set
    birth_year = 2010,
    position = 'V9',
    experience = 'intermediate',
    equipment = 'gym',
    main_focus = 'explosivitet',
    complement_focuses = array['axelstabilitet', 'lopstyrka'],
    onboarded_at = now() - interval '90 days'
  where id = alex;

  -- Match varje lördag: förra veckan, den här veckan och två framåt.
  insert into public.matches (user_id, match_date, opponent) values
    (alex, monday - 2, 'IK Norrsken'),
    (alex, monday + 5, 'HK Vågen'),
    (alex, monday + 12, 'Lugi'),
    (alex, monday + 19, 'Redbergslid');

  -- Lagets planträningar: måndag, tisdag (tuff), torsdag och fredag.
  for wk in 0..2 loop
    insert into public.field_sessions (user_id, session_date, intensity) values
      (alex, monday + wk * 7, 'normal'),
      (alex, monday + wk * 7 + 1, 'hard'),
      (alex, monday + wk * 7 + 3, 'normal'),
      (alex, monday + wk * 7 + 4, 'normal');
  end loop;

  -- Åtta veckors historik: MD+1 (tung styrka) på onsdagar och MD+2 (kraft) på torsdagar.
  for wk in 1..8 loop
    foreach d in array array[2, 3] loop
      insert into public.workouts (user_id, workout_date, md_label, day_type, status, started_at, finished_at, session_rpe, note)
      values (alex, monday - wk * 7 + d, case d when 2 then 'MD+1' else 'MD+2' end, case d when 2 then 'heavy' else 'power' end,
              'done', now() - (wk * 7 - d) * interval '1 day', now() - (wk * 7 - d) * interval '1 day' + interval '55 min',
              7, case when wk = 1 and d = 2 then 'HEMLIG anteckning: knät kändes stelt' end)
      returning id into w_id;

      if d = 2 then
        insert into public.workout_exercises (workout_id, user_id, exercise_slug, position, source, target_sets, target_reps, target_rir)
        values (w_id, alex, 'knaboj-skivstang', 1, 'bas', 4, '4–6', 2) returning id into e_id;
        kg := 50 + (8 - wk) * 2.5;
        for s in 1..4 loop
          insert into public.workout_sets (id, workout_exercise_id, user_id, set_index, weight_kg, reps, rir)
          values (gen_random_uuid(), e_id, alex, s, kg, 5, 2);
        end loop;
        insert into public.workout_exercises (workout_id, user_id, exercise_slug, position, source, target_sets, target_reps, target_rir)
        values (w_id, alex, 'nordic-hamstring', 2, 'baksida', 2, '4–6', null) returning id into e_id;
        for s in 1..2 loop
          insert into public.workout_sets (id, workout_exercise_id, user_id, set_index, reps)
          values (gen_random_uuid(), e_id, alex, s, 4 + (8 - wk) / 3);
        end loop;
      else
        insert into public.workout_exercises (workout_id, user_id, exercise_slug, position, source, target_sets, target_reps, target_rir)
        values (w_id, alex, 'boxhopp', 1, 'bas', 4, '3', null) returning id into e_id;
        for s in 1..4 loop
          insert into public.workout_sets (id, workout_exercise_id, user_id, set_index, reps)
          values (gen_random_uuid(), e_id, alex, s, 3);
        end loop;
      end if;
    end loop;
  end loop;

  insert into public.wellness_checks (user_id, check_date, sleep, soreness, energy)
  values (alex, today - 1, 2, 4, 3);

  -- ---------------------------------------------------------- Sam (ej i grupp)
  update public.profiles set position = 'MV', experience = 'beginner', equipment = 'hemma',
    main_focus = 'rorlighet', onboarded_at = now() where id = sam;
  insert into public.matches (user_id, match_date, opponent) values (sam, monday + 5, 'HEMLIGT: Sams match');
  insert into public.workouts (user_id, workout_date, md_label, day_type, status, finished_at, note)
  values (sam, today - 1, 'MD+1', 'heavy', 'done', now(), 'HEMLIGT: Sams anteckning');
  insert into public.wellness_checks (user_id, check_date, sleep, soreness, energy) values (sam, today, 1, 5, 1);

  -- ---------------------------------------------------------- Grupp
  insert into public.groups (id, coach_id, name, invite_code) values (test_group, kim, 'F15 Testlaget', 'TEST2345');
  insert into public.group_members (group_id, user_id, display_name, share_sessions, share_focus)
  values (test_group, alex, 'Alex #10', true, true);
end;
$$;
