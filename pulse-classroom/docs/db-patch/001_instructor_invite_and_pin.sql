-- =====================================================================
-- CPR Sync · Patch 001 — Instructor invite code + 6-digit room PIN
-- วิธีใช้: ส่งไฟล์นี้ให้ Lovable ("run this migration") หรือรันใน Cloud → Database → SQL
-- (โปรเจกต์นี้ให้ Lovable เป็นผู้จัดการสคีมา จึงไม่ได้ใส่ไว้ใน supabase/migrations/ หรือ drizzle/)
-- =====================================================================

-- 1) ปิดช่องโหว่: trigger เดิมเชื่อ metadata `role` จาก client ทำให้ใครก็สมัครเป็นผู้สอนได้
--    ตอนนี้ทุกคนที่สมัครใหม่จะเป็น 'trainee' เสมอ แล้วค่อยยกระดับด้วย claim_instructor_role()
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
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
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'trainee') ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

-- 2) ตารางรหัสเชิญผู้สอน (เก็บเป็น SHA-256 เท่านั้น; เปิด RLS และไม่มี policy/grant = client อ่านไม่ได้เลย)
CREATE TABLE IF NOT EXISTS public.instructor_invite_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL DEFAULT '',
  code_hash text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  max_uses integer,
  used_count integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.instructor_invite_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.instructor_invite_codes FROM anon, authenticated;
GRANT ALL ON public.instructor_invite_codes TO service_role;

-- บันทึกความพยายามใส่รหัสผิด (กันเดารหัส)
CREATE TABLE IF NOT EXISTS public.instructor_code_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.instructor_code_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.instructor_code_attempts FROM anon, authenticated;
GRANT ALL ON public.instructor_code_attempts TO service_role;

-- รหัสตั้งต้น = CPR-INSTRUCTOR-2026  ⚠️ ต้องเปลี่ยนก่อนใช้งานจริง (ดูท้ายไฟล์)
INSERT INTO public.instructor_invite_codes (label, code_hash)
VALUES ('default', encode(sha256(convert_to('CPR-INSTRUCTOR-2026', 'UTF8')), 'hex'))
ON CONFLICT (code_hash) DO NOTHING;

-- 3) ฟังก์ชันรับสิทธิ์ผู้สอน: ตรวจรหัสฝั่งฐานข้อมูล (ไม่มีรหัสอยู่ใน client)
CREATE OR REPLACE FUNCTION public.claim_instructor_role(_code text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _row public.instructor_invite_codes;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF public.has_role(_uid, 'instructor') THEN RETURN true; END IF;

  -- ผิดเกิน 5 ครั้งใน 10 นาที → ล็อกชั่วคราว
  IF (SELECT count(*) FROM public.instructor_code_attempts
      WHERE user_id = _uid AND attempted_at > now() - interval '10 minutes') >= 5 THEN
    RAISE EXCEPTION 'too_many_attempts';
  END IF;

  SELECT * INTO _row FROM public.instructor_invite_codes
  WHERE code_hash = encode(sha256(convert_to(upper(trim(_code)), 'UTF8')), 'hex')
    AND active
    AND (max_uses IS NULL OR used_count < max_uses)
    AND (expires_at IS NULL OR expires_at > now())
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.instructor_code_attempts (user_id) VALUES (_uid);
    RETURN false;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (_uid, 'instructor') ON CONFLICT DO NOTHING;
  UPDATE public.instructor_invite_codes SET used_count = used_count + 1 WHERE id = _row.id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_instructor_role(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.claim_instructor_role(text) TO authenticated;

-- 4) สร้างห้อง: รหัสห้องเป็นตัวเลข 6 หลัก (Room PIN แบบ Kahoot) — ห้องเก่ายังใช้รหัสเดิมได้
CREATE OR REPLACE FUNCTION public.create_classroom(_name text, _rhythm integer, _duration_sec integer)
RETURNS public.classrooms LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _code text;
  _row public.classrooms;
BEGIN
  IF _uid IS NULL OR NOT public.has_role(_uid, 'instructor') THEN
    RAISE EXCEPTION 'Only instructors can create classrooms';
  END IF;
  IF _rhythm NOT IN (100, 110, 120) THEN RAISE EXCEPTION 'Rhythm must be 100, 110 or 120'; END IF;
  IF _duration_sec < 30 OR _duration_sec > 1800 THEN RAISE EXCEPTION 'Duration must be between 30 seconds and 30 minutes'; END IF;
  IF length(trim(_name)) = 0 OR length(_name) > 80 THEN RAISE EXCEPTION 'Room name is required (max 80 characters)'; END IF;
  LOOP
    _code := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');  -- 100000–999999
    -- คอลัมน์ code เป็น UNIQUE ทั้งตาราง (รวมห้องที่จบแล้ว) จึงเช็กซ้ำทั้งหมด
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.classrooms WHERE code = _code);
  END LOOP;
  INSERT INTO public.classrooms (instructor_id, instructor_name, name, code, rhythm, duration_sec)
  VALUES (_uid, COALESCE((SELECT full_name FROM public.profiles WHERE id = _uid), ''), trim(_name), _code, _rhythm, _duration_sec)
  RETURNING * INTO _row;
  RETURN _row;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_classroom(text, integer, integer) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.create_classroom(text, integer, integer) TO authenticated;

-- =====================================================================
-- ⚠️ เปลี่ยนรหัสผู้สอนก่อนแจกจริง (รหัสตั้งต้นอยู่ในไฟล์นี้ ใครเห็นไฟล์ก็รู้):
--   UPDATE public.instructor_invite_codes
--   SET code_hash = encode(sha256(convert_to(upper('รหัสใหม่ของคุณ'), 'UTF8')), 'hex')
--   WHERE label = 'default';
-- จำกัดจำนวนครั้ง/วันหมดอายุ:
--   UPDATE public.instructor_invite_codes SET max_uses = 30, expires_at = now() + interval '30 days' WHERE label = 'default';
-- ผู้ที่สมัครไปแล้วด้วย metadata เดิม (ก่อนแพตช์นี้) อาจมี role instructor ค้างอยู่ ให้ตรวจ:
--   SELECT u.email FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id WHERE r.role = 'instructor';
-- =====================================================================
