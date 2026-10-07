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

CREATE UNIQUE INDEX IF NOT EXISTS students_portal_email_idx
  ON students (lower(email))
  WHERE password_hash IS NOT NULL AND email IS NOT NULL;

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
