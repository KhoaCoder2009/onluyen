-- EXAMHUB PostgreSQL / Supabase Row Level Security Policies
-- Migration 0002: Strict RBAC, Single-Policy-Per-Action, & Anti-Answer-Leakage Protection

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'ADMIN'
      AND status = 'ACTIVE'
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.is_same_role_and_status(p_role TEXT, p_status TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = p_role
      AND status = p_status
  );
$$;

REVOKE ALL ON FUNCTION private.is_same_role_and_status(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_same_role_and_status(TEXT, TEXT) TO authenticated;

-- Enable RLS on ALL 19 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_grade_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. profiles (single permissive policy per action)
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR id = (SELECT auth.uid()));

CREATE POLICY "profiles_insert" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "profiles_update" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()) OR id = (SELECT auth.uid()))
  WITH CHECK (
    (SELECT private.is_admin())
    OR (
      id = (SELECT auth.uid())
      AND (SELECT private.is_same_role_and_status(role, status))
    )
  );

CREATE POLICY "profiles_delete" ON public.profiles
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 2. auth_sessions & password_reset_tokens (server / service_role handles mutations)
CREATE POLICY "auth_sessions_select" ON public.auth_sessions
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR user_id = (SELECT auth.uid()));

CREATE POLICY "password_reset_tokens_deny_all" ON public.password_reset_tokens
  FOR SELECT TO authenticated
  USING (FALSE);

-- 3. site_settings (public read, admin write)
CREATE POLICY "site_settings_select" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (TRUE);

CREATE POLICY "site_settings_insert" ON public.site_settings
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "site_settings_update" ON public.site_settings
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "site_settings_delete" ON public.site_settings
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 4. subjects (public read active, admin full)
CREATE POLICY "subjects_select" ON public.subjects
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR (SELECT private.is_admin()));

CREATE POLICY "subjects_insert" ON public.subjects
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "subjects_update" ON public.subjects
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "subjects_delete" ON public.subjects
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 5. question_banks, questions, exam_questions (ADMIN ONLY - NEVER expose correct_answer)
CREATE POLICY "question_banks_admin_all" ON public.question_banks
  FOR ALL TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "questions_admin_all" ON public.questions
  FOR ALL TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "exam_questions_admin_all" ON public.exam_questions
  FOR ALL TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- 6. exams
CREATE POLICY "exams_select" ON public.exams
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR status IN ('SCHEDULED', 'OPEN', 'ENDED', 'CLOSED'));

CREATE POLICY "exams_insert" ON public.exams
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "exams_update" ON public.exams
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "exams_delete" ON public.exams
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 7. exam_enrollments & exam_access_codes
CREATE POLICY "exam_enrollments_select" ON public.exam_enrollments
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR student_id = (SELECT auth.uid()));

CREATE POLICY "exam_enrollments_insert" ON public.exam_enrollments
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "exam_enrollments_update" ON public.exam_enrollments
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "exam_enrollments_delete" ON public.exam_enrollments
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "exam_access_codes_admin_all" ON public.exam_access_codes
  FOR ALL TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- 8. exam_sessions (Student reads own only; server handles mutations)
CREATE POLICY "exam_sessions_select" ON public.exam_sessions
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR student_id = (SELECT auth.uid()));

CREATE POLICY "exam_sessions_insert" ON public.exam_sessions
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "exam_sessions_update" ON public.exam_sessions
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "exam_sessions_delete" ON public.exam_sessions
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 9. answers (Student reads/writes own ONLY while session is IN_PROGRESS and unexpired)
CREATE POLICY "answers_select" ON public.answers
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_admin())
    OR EXISTS (
      SELECT 1 FROM public.exam_sessions s
      WHERE s.id = session_id AND s.student_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "answers_insert" ON public.answers
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.is_admin())
    OR EXISTS (
      SELECT 1 FROM public.exam_sessions s
      WHERE s.id = session_id
        AND s.student_id = (SELECT auth.uid())
        AND s.status = 'IN_PROGRESS'
        AND NOW() <= s.expires_at
    )
  );

CREATE POLICY "answers_update" ON public.answers
  FOR UPDATE TO authenticated
  USING (
    (SELECT private.is_admin())
    OR EXISTS (
      SELECT 1 FROM public.exam_sessions s
      WHERE s.id = session_id
        AND s.student_id = (SELECT auth.uid())
        AND s.status = 'IN_PROGRESS'
        AND NOW() <= s.expires_at
    )
  )
  WITH CHECK (
    (SELECT private.is_admin())
    OR EXISTS (
      SELECT 1 FROM public.exam_sessions s
      WHERE s.id = session_id
        AND s.student_id = (SELECT auth.uid())
        AND s.status = 'IN_PROGRESS'
        AND NOW() <= s.expires_at
    )
  );

CREATE POLICY "answers_delete" ON public.answers
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 10. results (Student reads own ONLY if published; NEVER updates scores)
CREATE POLICY "results_select" ON public.results
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR (student_id = (SELECT auth.uid()) AND is_published = TRUE));

CREATE POLICY "results_insert" ON public.results
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "results_update" ON public.results
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "results_delete" ON public.results
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 11. manual_grades & manual_grade_history (ADMIN ONLY)
CREATE POLICY "manual_grades_admin_all" ON public.manual_grades
  FOR ALL TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "manual_grade_history_admin_all" ON public.manual_grade_history
  FOR ALL TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- 12. exam_events
CREATE POLICY "exam_events_select" ON public.exam_events
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "exam_events_insert" ON public.exam_events
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.is_admin())
    OR EXISTS (
      SELECT 1 FROM public.exam_sessions s
      WHERE s.id = session_id AND s.student_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "exam_events_update" ON public.exam_events
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "exam_events_delete" ON public.exam_events
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 13. notifications
CREATE POLICY "notifications_select" ON public.notifications
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR user_id = (SELECT auth.uid()));

CREATE POLICY "notifications_insert" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "notifications_update" ON public.notifications
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()) OR user_id = (SELECT auth.uid()))
  WITH CHECK ((SELECT private.is_admin()) OR user_id = (SELECT auth.uid()));

CREATE POLICY "notifications_delete" ON public.notifications
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- 14. audit_logs (ADMIN READ ONLY)
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()));
