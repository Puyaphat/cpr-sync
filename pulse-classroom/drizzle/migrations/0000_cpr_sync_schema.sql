
CREATE TYPE public.app_role AS ENUM ('instructor', 'trainee');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  institution text NOT NULL DEFAULT '',
  student_id text,
  position text,
  certificate_no text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- Signup: create profile and assign the chosen role (only instructor or trainee; default trainee)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  _role public.app_role := CASE WHEN _meta->>'role' = 'instructor' THEN 'instructor'::public.app_role ELSE 'trainee'::public.app_role END;
BEGIN
  INSERT INTO public.profiles (id, full_name, institution, student_id, position, certificate_no)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(_meta->>'full_name', ''), NULLIF(_meta->>'name', ''), split_part(COALESCE(NEW.email, ''), '@', 1)),
    COALESCE(_meta->>'institution', ''),
    NULLIF(_meta->>'student_id', ''),
    NULLIF(_meta->>'position', ''),
    NULLIF(_meta->>'certificate_no', '')
  )
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, _role) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Classrooms
CREATE TABLE public.classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id uuid NOT NULL,
  instructor_name text NOT NULL DEFAULT '',
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  rhythm integer NOT NULL DEFAULT 110,
  duration_sec integer NOT NULL DEFAULT 120,
  status text NOT NULL DEFAULT 'waiting',
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.classrooms TO authenticated;
GRANT ALL ON public.classrooms TO service_role;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.classroom_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  display_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'waiting',
  compressions integer NOT NULL DEFAULT 0,
  rate integer NOT NULL DEFAULT 0,
  depth numeric(4,1) NOT NULL DEFAULT 0,
  correct_pct integer NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (classroom_id, user_id)
);
GRANT SELECT, UPDATE, DELETE ON public.classroom_members TO authenticated;
GRANT ALL ON public.classroom_members TO service_role;
ALTER TABLE public.classroom_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_classroom_instructor(_classroom_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.classrooms WHERE id = _classroom_id AND instructor_id = _user_id)
$$;
CREATE OR REPLACE FUNCTION public.is_classroom_member(_classroom_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.classroom_members WHERE classroom_id = _classroom_id AND user_id = _user_id)
$$;

CREATE POLICY "Instructor reads own classrooms" ON public.classrooms FOR SELECT TO authenticated
  USING (instructor_id = auth.uid() OR public.is_classroom_member(id, auth.uid()));
CREATE POLICY "Instructor updates own classrooms" ON public.classrooms FOR UPDATE TO authenticated
  USING (instructor_id = auth.uid()) WITH CHECK (instructor_id = auth.uid());
CREATE POLICY "Instructor deletes own classrooms" ON public.classrooms FOR DELETE TO authenticated
  USING (instructor_id = auth.uid());

CREATE POLICY "Members and instructor read roster" ON public.classroom_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_classroom_instructor(classroom_id, auth.uid()) OR public.is_classroom_member(classroom_id, auth.uid()));
CREATE POLICY "Member updates own live stats" ON public.classroom_members FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Instructor removes members" ON public.classroom_members FOR DELETE TO authenticated
  USING (public.is_classroom_instructor(classroom_id, auth.uid()) OR user_id = auth.uid());

-- Create classroom (instructors only) with a unique 6-character code
CREATE OR REPLACE FUNCTION public.create_classroom(_name text, _rhythm integer, _duration_sec integer)
RETURNS public.classrooms LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _code text;
  _row public.classrooms;
  _chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
BEGIN
  IF _uid IS NULL OR NOT public.has_role(_uid, 'instructor') THEN
    RAISE EXCEPTION 'Only instructors can create classrooms';
  END IF;
  IF _rhythm NOT IN (100, 110, 120) THEN RAISE EXCEPTION 'Rhythm must be 100, 110 or 120'; END IF;
  IF _duration_sec < 30 OR _duration_sec > 1800 THEN RAISE EXCEPTION 'Duration must be between 30 seconds and 30 minutes'; END IF;
  IF length(trim(_name)) = 0 OR length(_name) > 80 THEN RAISE EXCEPTION 'Room name is required (max 80 characters)'; END IF;
  LOOP
    _code := '';
    FOR i IN 1..6 LOOP
      _code := _code || substr(_chars, 1 + floor(random() * length(_chars))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.classrooms WHERE code = _code);
  END LOOP;
  INSERT INTO public.classrooms (instructor_id, instructor_name, name, code, rhythm, duration_sec)
  VALUES (_uid, COALESCE((SELECT full_name FROM public.profiles WHERE id = _uid), ''), trim(_name), _code, _rhythm, _duration_sec)
  RETURNING * INTO _row;
  RETURN _row;
END;
$$;

-- Join classroom by code
CREATE OR REPLACE FUNCTION public.join_classroom(_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _room public.classrooms;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Sign in to join a classroom'; END IF;
  SELECT * INTO _room FROM public.classrooms WHERE code = upper(trim(_code));
  IF NOT FOUND THEN RAISE EXCEPTION 'Room code not found'; END IF;
  IF _room.status = 'ended' THEN RAISE EXCEPTION 'This session has already ended'; END IF;
  INSERT INTO public.classroom_members (classroom_id, user_id, display_name)
  VALUES (_room.id, _uid, COALESCE((SELECT full_name FROM public.profiles WHERE id = _uid), 'Trainee'))
  ON CONFLICT (classroom_id, user_id) DO NOTHING;
  RETURN _room.id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_classroom(text, integer, integer) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.join_classroom(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.create_classroom(text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_classroom(text) TO authenticated;

-- Practice sessions
CREATE TABLE public.cpr_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  trainee_name text NOT NULL DEFAULT '',
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  mode text NOT NULL DEFAULT 'individual',
  rhythm integer NOT NULL DEFAULT 110,
  duration_sec integer NOT NULL DEFAULT 0,
  compression_count integer NOT NULL DEFAULT 0,
  avg_rate integer NOT NULL DEFAULT 0,
  avg_depth numeric(4,1) NOT NULL DEFAULT 0,
  rate_accuracy integer NOT NULL DEFAULT 0,
  depth_accuracy integer NOT NULL DEFAULT 0,
  hand_accuracy integer NOT NULL DEFAULT 0,
  recoil_accuracy integer NOT NULL DEFAULT 0,
  correct_percentage integer NOT NULL DEFAULT 0,
  consistency integer NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  session_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.cpr_sessions TO authenticated;
GRANT ALL ON public.cpr_sessions TO service_role;
ALTER TABLE public.cpr_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users insert own sessions" ON public.cpr_sessions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND (classroom_id IS NULL OR public.is_classroom_member(classroom_id, auth.uid())));
CREATE POLICY "Users and instructors read sessions" ON public.cpr_sessions FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (classroom_id IS NOT NULL AND public.is_classroom_instructor(classroom_id, auth.uid())));

ALTER PUBLICATION supabase_realtime ADD TABLE public.classrooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.classroom_members;
ALTER TABLE public.classroom_members REPLICA IDENTITY FULL;
