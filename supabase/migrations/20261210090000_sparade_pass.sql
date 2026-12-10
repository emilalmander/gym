-- =====================================================================
-- Sparade pass (egna och från tränaren)
--
-- Spelare och tränare sparar egna pass med kategori. Tränaren kan dela ett
-- pass med hela gruppen eller med enskilda spelare i gruppen. Spelaren ser
-- delade pass via funktionen shared_templates() och kan köra dem, ändra
-- övningar innan start eller spara en egen kopia. Tränaren läser fortfarande
-- inga spelartabeller, och spelaren läser inte tränarens tabeller direkt.
-- =====================================================================

create table public.session_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  category text not null check (category in ('styrka', 'power', 'explosivt', 'priming', 'bal', 'skadeforebyggande', 'rorlighet', 'eget')),
  note text check (char_length(note) <= 500),
  -- [{slug, sets, reps, rir}], valideras i appen (Zod) och här i grova drag.
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index session_templates_user_idx on public.session_templates (user_id, category);

create trigger session_templates_updated_at
  before update on public.session_templates
  for each row execute function public.set_updated_at();

-- Tränarens delning: member_id null = hela gruppen, annars en spelare.
create table public.template_shares (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  member_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  foreign key (template_id, user_id) references public.session_templates (id, user_id) on delete cascade,
  unique nulls not distinct (template_id, group_id, member_id)
);
create index template_shares_group_idx on public.template_shares (group_id);

-- ---------------------------------------------------------------- RLS
grant select, insert, update, delete on public.session_templates to authenticated;
alter table public.session_templates enable row level security;
create policy "Endast ägaren" on public.session_templates for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, delete on public.template_shares to authenticated;
alter table public.template_shares enable row level security;
create policy "Delning – läsa egna" on public.template_shares for select to authenticated
  using (user_id = (select auth.uid()));
-- Bara gruppens tränare, och bara till spelare som är med i gruppen.
create policy "Delning – skapa (tränaren)" on public.template_shares for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_group_coach(group_id)
    and (
      member_id is null
      or exists (select 1 from public.group_members gm where gm.group_id = template_shares.group_id and gm.user_id = template_shares.member_id)
    )
  );
create policy "Delning – ta bort egna" on public.template_shares for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- Delade pass
-- Passen som delats med den inloggade spelaren, via grupper hen är med i.
create or replace function public.shared_templates()
returns table (
  id uuid,
  name text,
  category text,
  note text,
  items jsonb,
  group_name text,
  personal boolean,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (t.id)
    t.id, t.name, t.category, t.note, t.items, g.name, (s.member_id is not null), t.updated_at
  from public.template_shares s
  join public.group_members gm on gm.group_id = s.group_id and gm.user_id = auth.uid()
  join public.groups g on g.id = s.group_id
  join public.session_templates t on t.id = s.template_id and t.user_id = s.user_id and t.user_id = g.coach_id
  where s.member_id is null or s.member_id = auth.uid()
  order by t.id, (s.member_id is not null) desc;
$$;

-- ---------------------------------------------------------------- Export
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
    'session_templates', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at) from public.session_templates t where t.user_id = auth.uid()), '[]'::jsonb),
    'template_shares', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at) from public.template_shares s where s.user_id = auth.uid()), '[]'::jsonb),
    'group_memberships', coalesce((select jsonb_agg(to_jsonb(gm) || jsonb_build_object(
        'group_name', (select g.name from public.groups g where g.id = gm.group_id))
        order by gm.joined_at) from public.group_members gm where gm.user_id = auth.uid()), '[]'::jsonb),
    'groups_coached', coalesce((select jsonb_agg(to_jsonb(g) order by g.created_at) from public.groups g where g.coach_id = auth.uid()), '[]'::jsonb)
  );
$$;

revoke all on function public.shared_templates() from public, anon;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.shared_templates() to authenticated;
grant execute on function public.export_my_data() to authenticated;
