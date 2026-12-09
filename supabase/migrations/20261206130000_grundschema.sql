-- =====================================================================
-- GAMEPLAN GYM – grundschema (etapp 1)
--
-- Samma princip som i GAMEPLAN: all spelardata är PRIVAT.
--   * Row Level Security på varje tabell: bara ägaren (auth.uid()) läser
--     och skriver sina rader.
--   * Sammansatta främmande nycklar (id, user_id) gör att en rad aldrig kan
--     kopplas till någon annans data.
--   * Anonyma besökare får inga rättigheter alls, inte heller att köra
--     funktioner. Supabase ger anon körrätt på nya funktioner som standard,
--     så den dras in både för varje funktion och som standard för schemat.
--   * Tränaren får inga läsrättigheter till spelartabellerna. Tränaren läser
--     bara via group_overview(), som returnerar det spelaren valt att dela.
--   * Mående (wellness_checks) är hälsodata: delas aldrig och ingår aldrig i
--     tränarens översikt.
-- =====================================================================

-- Nya funktioner och tabeller ska inte automatiskt få rättigheter för anon.
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema public revoke all on tables from anon;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Profiler
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'player' check (role in ('player', 'coach')),
  display_name text not null default '' check (char_length(display_name) <= 60),
  birth_year integer check (birth_year between 1940 and 2100),
  -- Samma koder som i GAMEPLAN, så att ett gemensamt konto blir enkelt senare.
  position text check (position in ('V6', 'H6', 'V9', 'M9', 'H9', 'LS', 'MV')),
  experience text not null default 'beginner' check (experience in ('beginner', 'intermediate', 'experienced')),
  equipment text not null default 'gym' check (equipment in ('gym', 'hemma', 'kroppsvikt')),
  main_focus text,
  complement_focuses text[] not null default '{}',
  onboarded_at timestamptz,
  privacy_ack_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint main_focus_valid check (
    main_focus is null or main_focus in ('explosivitet', 'underkropp', 'overkropp', 'axelstabilitet', 'rorlighet', 'lopstyrka', 'bal', 'aterhamtning')
  ),
  constraint complement_focuses_valid check (
    complement_focuses <@ array['explosivitet', 'underkropp', 'overkropp', 'axelstabilitet', 'rorlighet', 'lopstyrka', 'bal', 'aterhamtning']::text[]
  ),
  -- Ett huvudfokus och högst tre kompletterande.
  constraint complement_focuses_max_three check (cardinality(complement_focuses) <= 3),
  constraint main_not_in_complements check (main_focus is null or not (main_focus = any (complement_focuses)))
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Nya konton blir alltid spelare. Tränarrollen sätts med SQL-skript
-- (supabase/snippets/gor-till-tranare.sql) av den som driver appen.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role, privacy_ack_at)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60),
    'player',
    case when (new.raw_user_meta_data ->> 'privacy_ack') = 'true' then now() else null end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Kalender: matcher och planträningar
-- ---------------------------------------------------------------------
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  match_date date not null,
  opponent text not null check (char_length(opponent) between 1 and 80),
  -- Spelade lite eller inte alls: dagen efter blir ett extra tungt pass i
  -- stället för vila. Individuellt och privat.
  played_little boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index matches_user_idx on public.matches (user_id, match_date);

create table public.field_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_date date not null,
  -- team = planträning med laget, gym = eget planerat gympass.
  kind text not null default 'team' check (kind in ('team', 'gym')),
  intensity text not null default 'normal' check (intensity in ('light', 'normal', 'hard')),
  created_at timestamptz not null default now()
);
create index field_sessions_user_idx on public.field_sessions (user_id, session_date);

-- ---------------------------------------------------------------------
-- Gympass
-- ---------------------------------------------------------------------
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_date date not null,
  -- MD-etiketten räknar gympass (MD+1 = första passet efter förra matchen).
  md_label text not null check (md_label ~ '^(MD|MD[+-][0-9]{1,2}|UTV|Vila|Extra|–)$'),
  day_type text not null check (day_type in ('match', 'recovery', 'compensation', 'heavy', 'power', 'extra', 'explosive', 'priming', 'rest')),
  status text not null default 'active' check (status in ('active', 'done')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Kort reflektion efter passet. Privat, delas aldrig.
  session_rpe smallint check (session_rpe between 1 and 10),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index workouts_user_idx on public.workouts (user_id, workout_date desc);
-- Högst ett pågående pass åt gången.
create unique index workouts_one_active on public.workouts (user_id) where status = 'active';

create trigger workouts_updated_at
  before update on public.workouts
  for each row execute function public.set_updated_at();

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Övningen i övningsbanken (src/content/ovningar). Slugs ändras aldrig.
  exercise_slug text not null check (exercise_slug ~ '^[a-z0-9-]{1,80}$'),
  position smallint not null default 0 check (position between 0 and 50),
  source text not null default 'bas' check (source in ('bas', 'fokus', 'axel', 'kna', 'baksida', 'ljumske', 'fotled', 'egen')),
  target_sets smallint not null check (target_sets between 1 and 10),
  target_reps text not null check (char_length(target_reps) between 1 and 20),
  target_rir smallint check (target_rir between 0 and 5),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);
create index workout_exercises_workout_idx on public.workout_exercises (workout_id, position);

-- Set. Klienten skapar id:t, så att samma set kan skickas igen (t.ex. efter
-- att nätet gått) utan att det blir dubbletter.
create table public.workout_sets (
  id uuid primary key,
  workout_exercise_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  set_index smallint not null check (set_index between 1 and 20),
  weight_kg numeric(5, 1) check (weight_kg between 0 and 500),
  reps smallint check (reps between 0 and 999),
  rir smallint check (rir between 0 and 5),
  rpe numeric(3, 1) check (rpe between 1 and 10),
  done_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_exercise_id, set_index),
  foreign key (workout_exercise_id, user_id) references public.workout_exercises (id, user_id) on delete cascade
);
create index workout_sets_user_idx on public.workout_sets (user_id, done_at);

create trigger workout_sets_updated_at
  before update on public.workout_sets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Mående före passet (frivilligt). Hälsodata: så lite som möjligt, en rad
-- per dag, delas aldrig.
-- ---------------------------------------------------------------------
create table public.wellness_checks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  check_date date not null,
  sleep smallint not null check (sleep between 1 and 5),
  soreness smallint not null check (soreness between 1 and 5),
  energy smallint not null check (energy between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (user_id, check_date)
);

-- =====================================================================
-- Rättigheter och Row Level Security
-- =====================================================================
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;

-- Profiler: läsa och ändra vissa kolumner i sin egen profil. Inte rollen.
grant select on public.profiles to authenticated;
grant update (display_name, birth_year, position, experience, equipment, main_focus, complement_focuses, onboarded_at, privacy_ack_at)
  on public.profiles to authenticated;
alter table public.profiles enable row level security;
create policy "Egen profil – läsa" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Egen profil – uppdatera" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare
  t text;
begin
  foreach t in array array['matches', 'field_sessions', 'workouts', 'workout_exercises', 'workout_sets', 'wellness_checks'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Endast ägaren" on public.%I for all to authenticated '
      'using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- =====================================================================
-- Tränargrupper (som i GAMEPLAN)
-- =====================================================================
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  -- 8 tecken utan lättförväxlade tecken (0/O, 1/I/L).
  invite_code text not null unique check (invite_code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);
create index groups_coach_idx on public.groups (coach_id);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  share_sessions boolean not null default true,
  share_focus boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);

create or replace function public.is_group_coach(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.groups g where g.id = gid and g.coach_id = (select auth.uid()));
$$;

create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.group_members m where m.group_id = gid and m.user_id = (select auth.uid()));
$$;

revoke all on public.groups, public.group_members from anon, authenticated;

grant select, delete on public.groups to authenticated;
grant insert (name, invite_code), update (name, invite_code) on public.groups to authenticated;
alter table public.groups enable row level security;
create policy "Grupper – läsa" on public.groups
  for select to authenticated
  using (coach_id = (select auth.uid()) or public.is_group_member(id));
create policy "Grupper – skapa (bara tränare)" on public.groups
  for insert to authenticated
  with check (
    coach_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'coach')
  );
create policy "Grupper – ändra" on public.groups
  for update to authenticated
  using (coach_id = (select auth.uid())) with check (coach_id = (select auth.uid()));
create policy "Grupper – radera" on public.groups
  for delete to authenticated
  using (coach_id = (select auth.uid()));

grant select, delete on public.group_members to authenticated;
grant update (display_name, share_sessions, share_focus) on public.group_members to authenticated;
alter table public.group_members enable row level security;
create policy "Medlemskap – läsa" on public.group_members
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_group_coach(group_id));
create policy "Medlemskap – ändra egna val" on public.group_members
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Medlemskap – lämna eller ta bort" on public.group_members
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_group_coach(group_id));

-- Gå med i en grupp med kod. Spelaren väljer själv vad som delas.
create or replace function public.join_group(
  code text,
  member_name text default null,
  sessions boolean default true,
  focus boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean text := upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  shown text := btrim(coalesce(member_name, ''));
  gid uuid;
  owner uuid;
begin
  if uid is null then
    raise exception 'Inte inloggad.' using errcode = '42501';
  end if;
  select g.id, g.coach_id into gid, owner from public.groups g where g.invite_code = clean;
  if gid is null then
    raise exception 'Ingen grupp har den koden.' using errcode = 'P0002';
  end if;
  if owner = uid then
    raise exception 'Du är tränare för den här gruppen.' using errcode = 'P0001';
  end if;
  if shown = '' then
    select btrim(p.display_name) into shown from public.profiles p where p.id = uid;
  end if;
  shown := left(coalesce(nullif(shown, ''), 'Spelare'), 40);

  insert into public.group_members as m (group_id, user_id, display_name, share_sessions, share_focus)
  values (gid, uid, shown, coalesce(sessions, true), coalesce(focus, false))
  on conflict (group_id, user_id) do update
    set display_name = excluded.display_name,
        share_sessions = excluded.share_sessions,
        share_focus = excluded.share_focus;
  return gid;
end;
$$;

-- Tränarens översikt. Tom om anroparen inte är gruppens tränare. Varje del
-- är null om spelaren inte delar den. Mående, anteckningar, vikter och
-- övningar returneras aldrig.
create or replace function public.group_overview(gid uuid)
returns table (
  user_id uuid,
  display_name text,
  joined_at timestamptz,
  share_sessions boolean,
  share_focus boolean,
  sessions_this_week integer,
  sessions_last_week integer,
  last_session date,
  main_focus text,
  complement_focuses text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  with week as (
    select d as today, d - (extract(isodow from d)::int - 1) as monday
      from (select (now() at time zone 'Europe/Stockholm')::date as d) x
  )
  select
    m.user_id,
    m.display_name,
    m.joined_at,
    m.share_sessions,
    m.share_focus,
    case when m.share_sessions then (
      select count(*)::int from public.workouts w
       where w.user_id = m.user_id and w.status = 'done' and w.workout_date between wk.monday and wk.today
    ) end,
    case when m.share_sessions then (
      select count(*)::int from public.workouts w
       where w.user_id = m.user_id and w.status = 'done' and w.workout_date between wk.monday - 7 and wk.monday - 1
    ) end,
    case when m.share_sessions then (
      select max(w.workout_date) from public.workouts w
       where w.user_id = m.user_id and w.status = 'done' and w.workout_date <= wk.today
    ) end,
    case when m.share_focus then (select p.main_focus from public.profiles p where p.id = m.user_id) end,
    case when m.share_focus then (select p.complement_focuses from public.profiles p where p.id = m.user_id) end
  from public.group_members m
  cross join week wk
  where m.group_id = gid
    and exists (select 1 from public.groups g where g.id = gid and g.coach_id = (select auth.uid()))
  order by lower(m.display_name);
$$;

-- =====================================================================
-- Export och radering
-- =====================================================================
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'matches', coalesce((select jsonb_agg(to_jsonb(m) order by m.match_date) from public.matches m where m.user_id = auth.uid()), '[]'::jsonb),
    'field_sessions', coalesce((select jsonb_agg(to_jsonb(f) order by f.session_date) from public.field_sessions f where f.user_id = auth.uid()), '[]'::jsonb),
    'workouts', coalesce((select jsonb_agg(to_jsonb(w) || jsonb_build_object('exercises',
        coalesce((select jsonb_agg(to_jsonb(e) || jsonb_build_object('sets',
            coalesce((select jsonb_agg(to_jsonb(s) order by s.set_index) from public.workout_sets s where s.workout_exercise_id = e.id), '[]'::jsonb))
          order by e.position) from public.workout_exercises e where e.workout_id = w.id), '[]'::jsonb))
        order by w.workout_date, w.started_at) from public.workouts w where w.user_id = auth.uid()), '[]'::jsonb),
    'wellness_checks', coalesce((select jsonb_agg(to_jsonb(c) order by c.check_date) from public.wellness_checks c where c.user_id = auth.uid()), '[]'::jsonb),
    'group_memberships', coalesce((select jsonb_agg(to_jsonb(gm) || jsonb_build_object(
        'group_name', (select g.name from public.groups g where g.id = gm.group_id))
        order by gm.joined_at) from public.group_members gm where gm.user_id = auth.uid()), '[]'::jsonb),
    'groups_coached', coalesce((select jsonb_agg(to_jsonb(g) order by g.created_at) from public.groups g where g.coach_id = auth.uid()), '[]'::jsonb)
  );
$$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Inte inloggad' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end;
$$;

-- Ingen funktion får köras av anonyma. Interna triggerfunktioner kan inte
-- anropas av någon via API:t.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_group_coach(uuid) from public, anon;
revoke all on function public.is_group_member(uuid) from public, anon;
revoke all on function public.join_group(text, text, boolean, boolean) from public, anon;
revoke all on function public.group_overview(uuid) from public, anon;
revoke all on function public.export_my_data() from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.is_group_coach(uuid) to authenticated;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.join_group(text, text, boolean, boolean) to authenticated;
grant execute on function public.group_overview(uuid) to authenticated;
grant execute on function public.export_my_data() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
