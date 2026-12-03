-- ===========================================
-- MIGRATION: 005_study_rooms
-- ===========================================
-- v1 study room: one owner, a pomodoro timer and a task checklist.
-- Timer state is stored on the room row so a refresh resumes it:
--   idle    -> remaining = full phase length
--   running -> remaining = timer_remaining_sec - (now - timer_started_at)
--   paused  -> remaining = timer_remaining_sec

CREATE TABLE IF NOT EXISTS public.study_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  focus_minutes INTEGER NOT NULL DEFAULT 25 CHECK (focus_minutes BETWEEN 1 AND 180),
  break_minutes INTEGER NOT NULL DEFAULT 5 CHECK (break_minutes BETWEEN 1 AND 60),
  timer_phase TEXT NOT NULL DEFAULT 'focus' CHECK (timer_phase IN ('focus', 'break')),
  timer_status TEXT NOT NULL DEFAULT 'idle' CHECK (timer_status IN ('idle', 'running', 'paused')),
  timer_started_at TIMESTAMPTZ,
  timer_remaining_sec INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.room_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.study_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  done BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- one row per finished focus session (powers "pomodoros done")
CREATE TABLE IF NOT EXISTS public.room_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.study_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  focus_minutes INTEGER NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_study_rooms_owner ON public.study_rooms(owner_id);
CREATE INDEX IF NOT EXISTS idx_room_tasks_room ON public.room_tasks(room_id, created_at);
CREATE INDEX IF NOT EXISTS idx_room_sessions_room ON public.room_sessions(room_id, completed_at DESC);

ALTER TABLE public.study_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_sessions ENABLE ROW LEVEL SECURITY;

-- v1: only the owner touches a room and its rows (shared rooms come in v2)
CREATE POLICY "Own rooms" ON public.study_rooms FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Own room tasks" ON public.room_tasks FOR ALL TO authenticated
  USING (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.study_rooms r WHERE r.id = room_id AND r.owner_id = auth.uid()))
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.study_rooms r WHERE r.id = room_id AND r.owner_id = auth.uid()));

CREATE POLICY "Own room sessions" ON public.room_sessions FOR ALL TO authenticated
  USING (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.study_rooms r WHERE r.id = room_id AND r.owner_id = auth.uid()))
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.study_rooms r WHERE r.id = room_id AND r.owner_id = auth.uid()));
