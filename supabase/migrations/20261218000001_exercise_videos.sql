-- CoachConnect: the exercise video catalog.
--
-- One row per exercise, keyed by a normalised name ("Goblet Squat" and
-- "goblet squat" share the row "goblet-squat"). A row holds what the app
-- needs to animate a demo with Remotion: which movement the character
-- performs, which muscles light up, what it holds, and the coaching text.
-- Exercises that match none of the built-in movements get movement 'custom'
-- and their own `motion`: the start and end poses as joint angles, designed
-- by the AI and checked by the Edge Function.
-- Each exercise is written by the AI once and then reused by every workout.
--
-- Rows are only written by the `exercise-videos` Edge Function (service role),
-- which checks the catalog first and only asks the AI for missing exercises.
--
-- Keep these lists in step with src/lib/exercise-video.ts and
-- supabase/functions/exercise-videos/catalog.ts.

create table public.exercise_videos (
  slug text primary key
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name text not null check (char_length(name) between 1 and 80),
  movement text not null check (movement in (
    'squat', 'hinge', 'lunge', 'bench_press', 'push_up', 'overhead_press',
    'row', 'pull_up', 'curl', 'triceps_extension', 'lateral_raise',
    'chest_fly', 'crunch', 'plank', 'hip_thrust', 'calf_raise', 'carry',
    'custom'
  )),
  motion jsonb check (motion is null or octet_length(motion::text) <= 4000),
  muscles text[] not null default '{}' check (
    cardinality(muscles) <= 5
    and muscles <@ array[
      'chest', 'shoulders', 'triceps', 'biceps', 'forearms', 'upper_back',
      'lats', 'lower_back', 'abs', 'glutes', 'quads', 'hamstrings', 'calves'
    ]::text[]
  ),
  equipment text not null default 'bodyweight' check (equipment in (
    'barbell', 'dumbbell', 'kettlebell', 'cable', 'machine', 'band', 'bodyweight'
  )),
  steps text[] not null check (cardinality(steps) between 2 and 5),
  mistakes text[] not null default '{}' check (cardinality(mistakes) <= 3),
  breathing text check (char_length(breathing) <= 160),
  created_at timestamptz not null default now(),
  check ((movement = 'custom') = (motion is not null))
);

alter table public.exercise_videos enable row level security;

revoke all on public.exercise_videos from anon, authenticated;
grant all on public.exercise_videos to service_role;
grant select on public.exercise_videos to authenticated;

-- The catalog is generic coaching content with nothing private in it, so every
-- signed-in user may read it. There are no write policies: only the service
-- role (which bypasses RLS) adds rows.
create policy "Signed-in users view the exercise video catalog"
  on public.exercise_videos for select to authenticated
  using (true);
