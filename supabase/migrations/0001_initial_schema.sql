-- EXAMHUB PostgreSQL / Supabase Initial Schema
-- Migration 0001: Tables, Constraints, Indexes, and Triggers

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_code TEXT UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('ADMIN', 'STUDENT')),
  class_name TEXT,
  grade TEXT,
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LOCKED', 'DISABLED')),
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.auth_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  ip_address TEXT,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  brand_name TEXT NOT NULL DEFAULT 'EXAMHUB',
  tagline TEXT NOT NULL DEFAULT 'Nền tảng thi trực tuyến đa môn dành cho học sinh',
  primary_color TEXT NOT NULL DEFAULT '#DC2626',
  logo_url TEXT,
  favicon_url TEXT,
  allow_registration BOOLEAN NOT NULL DEFAULT TRUE,
  default_late_join_policy TEXT NOT NULL DEFAULT 'CLAMP_TO_END' CHECK (default_late_join_policy IN ('CLAMP_TO_END', 'FULL_DURATION_CAPPED')),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'book',
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.question_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  grade TEXT,
  description TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  question_bank_id UUID REFERENCES public.question_banks(id) ON DELETE SET NULL,
  grade TEXT NOT NULL DEFAULT '12',
  chapter TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT '',
  question_type TEXT NOT NULL CHECK (question_type IN (
    'SINGLE_CHOICE',
    'MULTIPLE_CHOICE',
    'TRUE_FALSE',
    'SHORT_ANSWER',
    'FILL_IN_BLANK',
    'MATCHING',
    'ESSAY'
  )),
  difficulty TEXT NOT NULL CHECK (difficulty IN (
    'RECOGNITION',
    'COMPREHENSION',
    'APPLICATION',
    'HIGH_APPLICATION'
  )),
  content TEXT NOT NULL,
  media JSONB,
  code_snippet JSONB,
  options JSONB,
  correct_answer JSONB,
  grading_config JSONB,
  explanation TEXT,
  default_points NUMERIC(6,2) NOT NULL DEFAULT 1.0 CHECK (default_points > 0),
  group_key TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DRAFT', 'ARCHIVED')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  grade TEXT NOT NULL DEFAULT '12',
  exam_type TEXT NOT NULL DEFAULT 'Kiểm tra định kỳ',
  description TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  total_points NUMERIC(8,2) NOT NULL DEFAULT 10.0 CHECK (total_points > 0),
  rounding_precision INTEGER NOT NULL DEFAULT 2 CHECK (rounding_precision BETWEEN 0 AND 4),
  attempt_limit INTEGER NOT NULL DEFAULT 1 CHECK (attempt_limit >= 1),
  shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE,
  shuffle_options BOOLEAN NOT NULL DEFAULT FALSE,
  show_question_points BOOLEAN NOT NULL DEFAULT TRUE,
  result_policy TEXT NOT NULL DEFAULT 'IMMEDIATE' CHECK (result_policy IN ('IMMEDIATE', 'AFTER_EXAM_END', 'AFTER_MANUAL_GRADING', 'HIDDEN')),
  answer_review_policy TEXT NOT NULL DEFAULT 'WITH_EXPLANATION' CHECK (answer_review_policy IN ('NONE', 'SELECTED_ONLY', 'WITH_CORRECT_ANSWER', 'WITH_EXPLANATION')),
  late_join_policy TEXT NOT NULL DEFAULT 'CLAMP_TO_END' CHECK (late_join_policy IN ('CLAMP_TO_END', 'FULL_DURATION_CAPPED')),
  access_mode TEXT NOT NULL DEFAULT 'PUBLIC' CHECK (access_mode IN ('PUBLIC', 'ASSIGNED', 'ACCESS_CODE')),
  exam_start_at TIMESTAMPTZ,
  exam_end_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SCHEDULED', 'OPEN', 'ENDED', 'CLOSED', 'CANCELLED')),
  generation_mode TEXT NOT NULL DEFAULT 'MANUAL' CHECK (generation_mode IN ('MANUAL', 'AUTO')),
  generation_config JSONB,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE SET NULL,
  order_index INTEGER NOT NULL,
  points NUMERIC(6,2) NOT NULL CHECK (points > 0),
  question_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_name TEXT,
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_access_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  code_hint TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  max_uses INTEGER,
  current_uses INTEGER NOT NULL DEFAULT 0 CHECK (current_uses >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  attempt_number INTEGER NOT NULL CHECK (attempt_number >= 1),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'SUBMITTED', 'EXPIRED', 'AUTO_SUBMITTED')),
  assigned_exam_snapshot JSONB NOT NULL,
  submit_idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(exam_id, student_id, attempt_number)
);

CREATE TABLE IF NOT EXISTS public.answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  answer_data JSONB,
  is_marked BOOLEAN NOT NULL DEFAULT FALSE,
  client_seq INTEGER NOT NULL DEFAULT 0,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL UNIQUE REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE RESTRICT,
  automatic_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  manual_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  total_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(8,2) NOT NULL DEFAULT 10,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  partial_count INTEGER NOT NULL DEFAULT 0,
  unanswered_count INTEGER NOT NULL DEFAULT 0,
  essay_count INTEGER NOT NULL DEFAULT 0,
  question_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  grading_status TEXT NOT NULL DEFAULT 'AUTO_GRADED' CHECK (grading_status IN ('AUTO_GRADED', 'PENDING_MANUAL', 'GRADED')),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  graded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.manual_grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  grader_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  score NUMERIC(6,2) NOT NULL CHECK (score >= 0),
  max_score NUMERIC(6,2) NOT NULL CHECK (max_score > 0),
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.manual_grade_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  manual_grade_id UUID NOT NULL REFERENCES public.manual_grades(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  question_id TEXT NOT NULL,
  grader_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_score NUMERIC(6,2),
  new_score NUMERIC(6,2) NOT NULL,
  previous_feedback TEXT,
  new_feedback TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'SYSTEM',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  link_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON public.profiles(role, status);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON public.auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON public.password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_site_settings_updated_by ON public.site_settings(updated_by);
CREATE INDEX IF NOT EXISTS idx_question_banks_subject ON public.question_banks(subject_id);
CREATE INDEX IF NOT EXISTS idx_question_banks_created_by ON public.question_banks(created_by);
CREATE INDEX IF NOT EXISTS idx_questions_filter ON public.questions(subject_id, grade, difficulty, question_type, status);
CREATE INDEX IF NOT EXISTS idx_questions_bank ON public.questions(question_bank_id);
CREATE INDEX IF NOT EXISTS idx_questions_created_by ON public.questions(created_by);
CREATE INDEX IF NOT EXISTS idx_exams_subject_status ON public.exams(subject_id, status);
CREATE INDEX IF NOT EXISTS idx_exams_created_by ON public.exams(created_by);
CREATE INDEX IF NOT EXISTS idx_exam_questions_exam ON public.exam_questions(exam_id, order_index);
CREATE INDEX IF NOT EXISTS idx_exam_questions_question ON public.exam_questions(question_id);
CREATE INDEX IF NOT EXISTS idx_exam_enrollments_exam ON public.exam_enrollments(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_enrollments_student ON public.exam_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_exam_enrollments_granted_by ON public.exam_enrollments(granted_by);
CREATE INDEX IF NOT EXISTS idx_exam_access_codes_exam ON public.exam_access_codes(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_access_codes_created_by ON public.exam_access_codes(created_by);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_student ON public.exam_sessions(student_id, exam_id, status);
CREATE INDEX IF NOT EXISTS idx_answers_session ON public.answers(session_id);
CREATE INDEX IF NOT EXISTS idx_results_student_exam ON public.results(student_id, exam_id, grading_status);
CREATE INDEX IF NOT EXISTS idx_results_exam ON public.results(exam_id);
CREATE INDEX IF NOT EXISTS idx_manual_grades_grader ON public.manual_grades(grader_id);
CREATE INDEX IF NOT EXISTS idx_manual_grade_history_grade ON public.manual_grade_history(manual_grade_id);
CREATE INDEX IF NOT EXISTS idx_manual_grade_history_grader ON public.manual_grade_history(grader_id);
CREATE INDEX IF NOT EXISTS idx_exam_events_session ON public.exam_events(session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id);

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','subjects','questions','exams','answers','results','manual_grades']
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_' || t || '_updated_at') THEN
      EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', t, t);
    END IF;
  END LOOP;
END $$;
