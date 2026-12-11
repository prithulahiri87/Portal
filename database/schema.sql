-- Atrium educational CRM. Structured system of record.
-- Unstructured files live in the EduLake project; this database stores lake URIs only.

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  account_type text NOT NULL CHECK (account_type IN ('School', 'District', 'University', 'Corporate', 'Family')),
  website text,
  phone text,
  billing_city text,
  billing_state text,
  billing_country text,
  annual_enrollment integer CHECK (annual_enrollment IS NULL OR annual_enrollment >= 0),
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts (id),
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  title text,
  role text NOT NULL CHECK (role IN ('Student', 'Parent', 'Counselor', 'Admissions Officer', 'Decision Maker', 'Billing Contact')),
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts (id),
  primary_contact_id uuid REFERENCES contacts (id) ON DELETE SET NULL,
  name text NOT NULL,
  stage text NOT NULL CHECK (stage IN ('Inquiry', 'Counseling', 'Application', 'Proposal', 'Commitment', 'Enrolled', 'Lost')),
  program_name text,
  amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  probability integer NOT NULL CHECK (probability >= 0 AND probability <= 100),
  close_date date,
  lead_source text CHECK (lead_source IS NULL OR lead_source IN ('Web', 'Referral', 'Event', 'Campaign', 'Partner')),
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  organization text,
  program_interest text,
  lead_source text NOT NULL CHECK (lead_source IN ('Web', 'Referral', 'Event', 'Campaign', 'Partner')),
  status text NOT NULL CHECK (status IN ('New', 'Working', 'Qualified', 'Unqualified', 'Converted')),
  rating text NOT NULL CHECK (rating IN ('Hot', 'Warm', 'Cold')),
  notes text,
  converted_account_id uuid REFERENCES accounts (id) ON DELETE SET NULL,
  converted_contact_id uuid REFERENCES contacts (id) ON DELETE SET NULL,
  converted_opportunity_id uuid REFERENCES opportunities (id) ON DELETE SET NULL,
  converted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS quote_number_seq START 1001;

CREATE TABLE IF NOT EXISTS quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL REFERENCES opportunities (id),
  quote_number text NOT NULL UNIQUE,
  name text NOT NULL,
  status text NOT NULL CHECK (status IN ('Draft', 'Presented', 'Accepted', 'Rejected', 'Expired')),
  expiration_date date,
  subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  discount_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total numeric(12, 2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quote_line_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES quotes (id) ON DELETE CASCADE,
  line_number integer NOT NULL CHECK (line_number > 0),
  product_name text NOT NULL,
  description text,
  quantity numeric(12, 2) NOT NULL CHECK (quantity > 0),
  unit_price numeric(12, 2) NOT NULL,
  discount_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  line_total numeric(12, 2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quote_id, line_number)
);

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  related_type text NOT NULL CHECK (related_type IN ('Lead', 'Account', 'Contact', 'Opportunity', 'Quote')),
  related_id uuid NOT NULL,
  file_name text NOT NULL,
  content_type text,
  lake_uri text NOT NULL,
  classification text NOT NULL CHECK (classification IN ('transcript', 'brochure', 'application', 'recording', 'correspondence', 'other')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts (id),
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  program_name text,
  grade_level text,
  enrollment_status text NOT NULL CHECK (enrollment_status IN ('Applicant', 'Enrolled', 'Waitlisted', 'Withdrawn')),
  student_number text NOT NULL UNIQUE,
  start_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_related_type_check;
ALTER TABLE documents ADD CONSTRAINT documents_related_type_check
  CHECK (related_type IN ('Lead', 'Account', 'Contact', 'Opportunity', 'Quote', 'Student'));

CREATE INDEX IF NOT EXISTS contacts_account_idx ON contacts (account_id);
CREATE INDEX IF NOT EXISTS students_account_idx ON students (account_id);
CREATE INDEX IF NOT EXISTS opportunities_account_idx ON opportunities (account_id);
CREATE INDEX IF NOT EXISTS opportunities_stage_idx ON opportunities (stage);
CREATE INDEX IF NOT EXISTS leads_status_idx ON leads (status);
CREATE INDEX IF NOT EXISTS quotes_opportunity_idx ON quotes (opportunity_id);
CREATE INDEX IF NOT EXISTS quote_line_items_quote_idx ON quote_line_items (quote_id);
CREATE INDEX IF NOT EXISTS documents_related_idx ON documents (related_type, related_id);

DROP TRIGGER IF EXISTS accounts_updated_at ON accounts;
CREATE TRIGGER accounts_updated_at BEFORE UPDATE ON accounts
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS contacts_updated_at ON contacts;
CREATE TRIGGER contacts_updated_at BEFORE UPDATE ON contacts
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS leads_updated_at ON leads;
CREATE TRIGGER leads_updated_at BEFORE UPDATE ON leads
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS opportunities_updated_at ON opportunities;
CREATE TRIGGER opportunities_updated_at BEFORE UPDATE ON opportunities
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS quotes_updated_at ON quotes;
CREATE TRIGGER quotes_updated_at BEFORE UPDATE ON quotes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS quote_line_items_updated_at ON quote_line_items;
CREATE TRIGGER quote_line_items_updated_at BEFORE UPDATE ON quote_line_items
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS students_updated_at ON students;
CREATE TRIGGER students_updated_at BEFORE UPDATE ON students
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE students ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE students ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE students ADD COLUMN IF NOT EXISTS learner_type text;
ALTER TABLE students ADD COLUMN IF NOT EXISTS photo bytea;
ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_content_type text;

ALTER TABLE students DROP CONSTRAINT IF EXISTS students_photo_check;
ALTER TABLE students ADD CONSTRAINT students_photo_check CHECK (
  (photo IS NULL AND photo_content_type IS NULL)
  OR (
    photo IS NOT NULL
    AND photo_content_type IN ('image/jpeg', 'image/png', 'image/webp')
    AND octet_length(photo) BETWEEN 1 AND 100000
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS students_portal_email_idx
  ON students (lower(email))
  WHERE password_hash IS NOT NULL AND email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS students_username_idx
  ON students (lower(username))
  WHERE username IS NOT NULL;

CREATE TABLE IF NOT EXISTS portal_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portal_sessions_student_idx ON portal_sessions (student_id);

CREATE TABLE IF NOT EXISTS portal_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  content_type text NOT NULL,
  bytes bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  summary text NOT NULL,
  price_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (price_inr >= 0),
  rating numeric(2, 1) NOT NULL DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
  duration_weeks integer CHECK (duration_weeks IS NULL OR duration_weeks > 0),
  learner_label text,
  study_hours integer CHECK (study_hours IS NULL OR study_hours > 0),
  category_slug text,
  popular boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  artwork_media_id uuid REFERENCES portal_media (id) ON DELETE SET NULL,
  artwork_style text NOT NULL DEFAULT 'cover' CHECK (artwork_style IN ('cover', 'python')),
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS course_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  sort_order integer NOT NULL CHECK (sort_order > 0),
  title text NOT NULL,
  body text NOT NULL,
  media_id uuid REFERENCES portal_media (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, sort_order)
);

CREATE TABLE IF NOT EXISTS portal_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  title text,
  subtitle text,
  body text,
  media_id uuid REFERENCES portal_media (id) ON DELETE SET NULL,
  link_slug text,
  extra jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'Enrolled' CHECK (status IN ('Enrolled', 'Completed', 'Withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, course_id)
);

CREATE INDEX IF NOT EXISTS courses_popular_idx ON courses (popular, sort_order);
CREATE INDEX IF NOT EXISTS course_lessons_course_idx ON course_lessons (course_id, sort_order);
CREATE INDEX IF NOT EXISTS portal_blocks_section_idx ON portal_blocks (section, sort_order);
CREATE INDEX IF NOT EXISTS enrollments_student_idx ON enrollments (student_id);

DROP TRIGGER IF EXISTS courses_updated_at ON courses;
CREATE TRIGGER courses_updated_at BEFORE UPDATE ON courses
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS course_lessons_updated_at ON course_lessons;
CREATE TRIGGER course_lessons_updated_at BEFORE UPDATE ON course_lessons
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS portal_blocks_updated_at ON portal_blocks;
CREATE TRIGGER portal_blocks_updated_at BEFORE UPDATE ON portal_blocks
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS course_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  week_number integer NOT NULL CHECK (week_number > 0),
  title text NOT NULL,
  details text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, week_number)
);

CREATE TABLE IF NOT EXISTS course_module_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES course_modules (id) ON DELETE CASCADE,
  file_name text NOT NULL,
  content_type text,
  lake_uri text,
  media_id uuid REFERENCES portal_media (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (lake_uri IS NOT NULL OR media_id IS NOT NULL),
  CHECK (lake_uri IS NULL OR lake_uri LIKE 'lake://%')
);

CREATE INDEX IF NOT EXISTS course_modules_course_idx ON course_modules (course_id, week_number);
CREATE INDEX IF NOT EXISTS course_module_files_module_idx ON course_module_files (module_id);

DROP TRIGGER IF EXISTS course_modules_updated_at ON course_modules;
CREATE TRIGGER course_modules_updated_at BEFORE UPDATE ON course_modules
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE VIEW course_catalog AS
SELECT
  c.id,
  c.slug,
  c.title,
  c.summary,
  c.price_inr,
  c.rating,
  c.duration_weeks,
  c.learner_label,
  c.study_hours,
  c.category_slug,
  c.popular,
  c.sort_order,
  c.published,
  c.created_at,
  c.updated_at,
  (SELECT COUNT(*)::int FROM course_lessons AS lesson WHERE lesson.course_id = c.id) AS lesson_count,
  (SELECT COUNT(*)::int FROM course_modules AS module WHERE module.course_id = c.id) AS module_count
FROM courses AS c;

CREATE TABLE IF NOT EXISTS teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  teacher_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS teachers_course_idx ON teachers (course_id);
CREATE UNIQUE INDEX IF NOT EXISTS teachers_one_active_course_idx
  ON teachers (course_id)
  WHERE status = 'Active';

ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS teacher_id uuid REFERENCES teachers (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS enrollments_teacher_idx ON enrollments (teacher_id);

DROP TRIGGER IF EXISTS teachers_updated_at ON teachers;
CREATE TRIGGER teachers_updated_at BEFORE UPDATE ON teachers
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION teacher_for_course(target uuid)
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT id
  FROM teachers
  WHERE course_id = target AND status = 'Active'
  ORDER BY created_at
  LIMIT 1
$$;

ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS weeks_completed integer NOT NULL DEFAULT 0;
ALTER TABLE enrollments DROP CONSTRAINT IF EXISTS enrollments_weeks_completed_check;
ALTER TABLE enrollments ADD CONSTRAINT enrollments_weeks_completed_check CHECK (weeks_completed >= 0);

CREATE TABLE IF NOT EXISTS assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('interval', 'completion')),
  after_week integer NOT NULL CHECK (after_week > 0),
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, kind, after_week)
);

CREATE TABLE IF NOT EXISTS assignment_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
  sort_order integer NOT NULL CHECK (sort_order > 0),
  question text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, sort_order)
);

CREATE TABLE IF NOT EXISTS student_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
  enrollment_id uuid REFERENCES enrollments (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'Assigned' CHECK (status IN ('Assigned', 'Submitted')),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  UNIQUE (student_id, assignment_id)
);

CREATE TABLE IF NOT EXISTS student_assignment_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_assignment_id uuid NOT NULL REFERENCES student_assignments (id) ON DELETE CASCADE,
  question_id uuid REFERENCES assignment_questions (id) ON DELETE SET NULL,
  sort_order integer NOT NULL CHECK (sort_order > 0),
  question text NOT NULL,
  answer text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_assignment_id, sort_order)
);

CREATE INDEX IF NOT EXISTS assignments_course_idx ON assignments (course_id, after_week);
CREATE INDEX IF NOT EXISTS assignment_questions_assignment_idx ON assignment_questions (assignment_id, sort_order);
CREATE INDEX IF NOT EXISTS student_assignments_student_idx ON student_assignments (student_id, course_id);
CREATE INDEX IF NOT EXISTS student_assignment_answers_parent_idx ON student_assignment_answers (student_assignment_id);

DROP TRIGGER IF EXISTS assignments_updated_at ON assignments;
CREATE TRIGGER assignments_updated_at BEFORE UPDATE ON assignments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION issue_student_assignments(target_enrollment uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  rec record;
BEGIN
  SELECT e.student_id, e.course_id, e.weeks_completed, COALESCE(c.duration_weeks, 0) AS duration_weeks
  INTO rec
  FROM enrollments AS e
  JOIN courses AS c ON c.id = e.course_id
  WHERE e.id = target_enrollment;
  IF rec.student_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO student_assignments (student_id, course_id, assignment_id, enrollment_id)
  SELECT rec.student_id, rec.course_id, assignment.id, target_enrollment
  FROM assignments AS assignment
  WHERE assignment.course_id = rec.course_id
    AND assignment.kind = 'interval'
    AND assignment.after_week <= rec.weeks_completed
  ON CONFLICT (student_id, assignment_id) DO NOTHING;

  IF rec.duration_weeks > 0 AND rec.weeks_completed >= rec.duration_weeks THEN
    UPDATE enrollments SET status = 'Completed' WHERE id = target_enrollment AND status = 'Enrolled';
    INSERT INTO student_assignments (student_id, course_id, assignment_id, enrollment_id)
    SELECT rec.student_id, rec.course_id, assignment.id, target_enrollment
    FROM assignments AS assignment
    WHERE assignment.course_id = rec.course_id
      AND assignment.kind = 'completion'
    ON CONFLICT (student_id, assignment_id) DO NOTHING;
  END IF;
END;
$$;

-- Class-wise Computer Science and Artificial Intelligence curriculum.
-- Relationships match the board, subject, module, class, progress, and teacher model.
-- Identifiers stay UUIDs so they can link to the existing student and teacher records.

ALTER TABLE teachers ALTER COLUMN course_id DROP NOT NULL;
ALTER TABLE teachers DROP CONSTRAINT IF EXISTS teachers_course_id_fkey;
ALTER TABLE teachers
  ADD CONSTRAINT teachers_course_id_fkey
  FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS boards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL
);
ALTER TABLE boards ADD COLUMN IF NOT EXISTS short_name text;
UPDATE boards SET short_name = code WHERE short_name IS NULL OR btrim(short_name) = '';

CREATE TABLE IF NOT EXISTS subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (name IN ('Computer Science', 'Artificial Intelligence')),
  UNIQUE (board_id, name)
);

CREATE TABLE IF NOT EXISTS learning_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES subjects (id) ON DELETE CASCADE,
  board_id uuid NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  title text NOT NULL,
  sequence_no integer NOT NULL CHECK (sequence_no > 0),
  topics text NOT NULL DEFAULT '',
  outcome text NOT NULL DEFAULT '',
  activity text NOT NULL DEFAULT '',
  hours_label text NOT NULL DEFAULT '',
  assessment text NOT NULL DEFAULT '',
  track text NOT NULL DEFAULT 'official' CHECK (track IN ('official', 'enrichment'))
);
ALTER TABLE learning_modules ADD COLUMN IF NOT EXISTS hours_label text NOT NULL DEFAULT '';
ALTER TABLE learning_modules ADD COLUMN IF NOT EXISTS assessment text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS module_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES learning_modules (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('lesson', 'lab')),
  sequence_no integer NOT NULL CHECK (sequence_no > 0),
  title text NOT NULL,
  details text NOT NULL DEFAULT '',
  UNIQUE (module_id, kind, sequence_no)
);

ALTER TABLE learning_modules DROP CONSTRAINT IF EXISTS learning_modules_subject_id_sequence_no_track_key;

CREATE TABLE IF NOT EXISTS school_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  name text NOT NULL,
  grade integer NOT NULL CHECK (grade BETWEEN 7 AND 10),
  verb text NOT NULL,
  summary text NOT NULL,
  goal text NOT NULL DEFAULT '',
  final_project text NOT NULL DEFAULT '',
  annual_hours text NOT NULL DEFAULT '',
  UNIQUE (board_id, grade)
);

CREATE TABLE IF NOT EXISTS class_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES school_classes (id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES learning_modules (id) ON DELETE CASCADE,
  UNIQUE (class_id, module_id)
);

ALTER TABLE students ADD COLUMN IF NOT EXISTS board_id uuid REFERENCES boards (id) ON DELETE SET NULL;
ALTER TABLE students ADD COLUMN IF NOT EXISTS school_class_id uuid REFERENCES school_classes (id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS student_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES school_classes (id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES learning_modules (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'submitted', 'completed')),
  score integer CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  UNIQUE (student_id, module_id)
);

CREATE TABLE IF NOT EXISTS teacher_expertise (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES teachers (id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects (id) ON DELETE CASCADE,
  UNIQUE (teacher_id, subject_id)
);

CREATE TABLE IF NOT EXISTS student_teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES school_classes (id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects (id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES teachers (id) ON DELETE CASCADE,
  UNIQUE (student_id, class_id, subject_id)
);

CREATE INDEX IF NOT EXISTS learning_modules_subject_idx ON learning_modules (subject_id, sequence_no);
CREATE INDEX IF NOT EXISTS class_modules_class_idx ON class_modules (class_id);
CREATE INDEX IF NOT EXISTS student_progress_student_idx ON student_progress (student_id, class_id);
CREATE INDEX IF NOT EXISTS student_teachers_student_idx ON student_teachers (student_id, class_id);
