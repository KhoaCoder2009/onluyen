PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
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
  locked_until TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  ip_address TEXT,
  user_agent TEXT,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS site_settings (
  id TEXT PRIMARY KEY,
  brand_name TEXT NOT NULL DEFAULT 'EXAMHUB',
  tagline TEXT NOT NULL DEFAULT 'Nền tảng thi trực tuyến đa môn dành cho học sinh',
  primary_color TEXT NOT NULL DEFAULT '#DC2626',
  logo_url TEXT,
  favicon_url TEXT,
  allow_registration INTEGER NOT NULL DEFAULT 1,
  default_late_join_policy TEXT NOT NULL DEFAULT 'CLAMP_TO_END' CHECK (default_late_join_policy IN ('CLAMP_TO_END', 'FULL_DURATION_CAPPED')),
  updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'book',
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS question_banks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  grade TEXT,
  description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  question_bank_id TEXT REFERENCES question_banks(id) ON DELETE SET NULL,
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
  media TEXT,
  code_snippet TEXT,
  options TEXT,
  correct_answer TEXT,
  grading_config TEXT,
  explanation TEXT,
  default_points REAL NOT NULL DEFAULT 1.0 CHECK (default_points > 0),
  group_key TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DRAFT', 'ARCHIVED')),
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exams (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  grade TEXT NOT NULL DEFAULT '12',
  exam_type TEXT NOT NULL DEFAULT 'Kiểm tra định kỳ',
  description TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  total_points REAL NOT NULL DEFAULT 10.0 CHECK (total_points > 0),
  rounding_precision INTEGER NOT NULL DEFAULT 2 CHECK (rounding_precision >= 0 AND rounding_precision <= 4),
  attempt_limit INTEGER NOT NULL DEFAULT 1 CHECK (attempt_limit >= 1),
  shuffle_questions INTEGER NOT NULL DEFAULT 0,
  shuffle_options INTEGER NOT NULL DEFAULT 0,
  show_question_points INTEGER NOT NULL DEFAULT 1,
  result_policy TEXT NOT NULL DEFAULT 'IMMEDIATE' CHECK (result_policy IN ('IMMEDIATE', 'AFTER_EXAM_END', 'AFTER_MANUAL_GRADING', 'HIDDEN')),
  answer_review_policy TEXT NOT NULL DEFAULT 'WITH_EXPLANATION' CHECK (answer_review_policy IN ('NONE', 'SELECTED_ONLY', 'WITH_CORRECT_ANSWER', 'WITH_EXPLANATION')),
  late_join_policy TEXT NOT NULL DEFAULT 'CLAMP_TO_END' CHECK (late_join_policy IN ('CLAMP_TO_END', 'FULL_DURATION_CAPPED')),
  access_mode TEXT NOT NULL DEFAULT 'PUBLIC' CHECK (access_mode IN ('PUBLIC', 'ASSIGNED', 'ACCESS_CODE')),
  exam_start_at TEXT,
  exam_end_at TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SCHEDULED', 'OPEN', 'ENDED', 'CLOSED', 'CANCELLED')),
  generation_mode TEXT NOT NULL DEFAULT 'MANUAL' CHECK (generation_mode IN ('MANUAL', 'AUTO')),
  generation_config TEXT,
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_questions (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  question_id TEXT REFERENCES questions(id) ON DELETE SET NULL,
  order_index INTEGER NOT NULL,
  points REAL NOT NULL CHECK (points > 0),
  question_snapshot TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_enrollments (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  class_name TEXT,
  granted_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_access_codes (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  code_hint TEXT NOT NULL,
  expires_at TEXT,
  max_uses INTEGER,
  current_uses INTEGER NOT NULL DEFAULT 0 CHECK (current_uses >= 0),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_sessions (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  attempt_number INTEGER NOT NULL CHECK (attempt_number >= 1),
  started_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  submitted_at TEXT,
  last_heartbeat_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'SUBMITTED', 'EXPIRED', 'AUTO_SUBMITTED')),
  assigned_exam_snapshot TEXT NOT NULL,
  submit_idempotency_key TEXT UNIQUE,
  created_at TEXT NOT NULL,
  UNIQUE(exam_id, student_id, attempt_number)
);

CREATE TABLE IF NOT EXISTS answers (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  answer_data TEXT,
  is_marked INTEGER NOT NULL DEFAULT 0,
  client_seq INTEGER NOT NULL DEFAULT 0,
  saved_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(session_id, question_id)
);

CREATE TABLE IF NOT EXISTS results (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE REFERENCES exam_sessions(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE RESTRICT,
  automatic_score REAL NOT NULL DEFAULT 0,
  manual_score REAL NOT NULL DEFAULT 0,
  total_score REAL NOT NULL DEFAULT 0,
  max_score REAL NOT NULL DEFAULT 10,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  partial_count INTEGER NOT NULL DEFAULT 0,
  unanswered_count INTEGER NOT NULL DEFAULT 0,
  essay_count INTEGER NOT NULL DEFAULT 0,
  question_breakdown TEXT NOT NULL DEFAULT '[]',
  grading_status TEXT NOT NULL DEFAULT 'AUTO_GRADED' CHECK (grading_status IN ('AUTO_GRADED', 'PENDING_MANUAL', 'GRADED')),
  is_published INTEGER NOT NULL DEFAULT 1,
  graded_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS manual_grades (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  grader_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  score REAL NOT NULL CHECK (score >= 0),
  max_score REAL NOT NULL CHECK (max_score > 0),
  feedback TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(session_id, question_id)
);

CREATE TABLE IF NOT EXISTS manual_grade_history (
  id TEXT PRIMARY KEY,
  manual_grade_id TEXT NOT NULL REFERENCES manual_grades(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  grader_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  previous_score REAL,
  new_score REAL NOT NULL,
  previous_feedback TEXT,
  new_feedback TEXT,
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  metadata TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'SYSTEM',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  link_url TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON profiles(role, status);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_questions_filter ON questions(subject_id, grade, difficulty, question_type, status);
CREATE INDEX IF NOT EXISTS idx_exams_subject_status ON exams(subject_id, status);
CREATE INDEX IF NOT EXISTS idx_exam_questions_exam ON exam_questions(exam_id, order_index);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_student ON exam_sessions(student_id, exam_id, status);
CREATE INDEX IF NOT EXISTS idx_answers_session ON answers(session_id);
CREATE INDEX IF NOT EXISTS idx_results_student_exam ON results(student_id, exam_id, grading_status);
CREATE INDEX IF NOT EXISTS idx_exam_events_session ON exam_events(session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
