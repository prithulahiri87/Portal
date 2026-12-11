function dateOnly(value) {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function stamp(value) {
  if (!value) return null;
  return new Date(value).toISOString();
}

function num(value) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export function studentColumns(alias) {
  const columns = [
    'id', 'account_id', 'first_name', 'last_name', 'email', 'phone', 'program_name',
    'grade_level', 'enrollment_status', 'student_number', 'start_date', 'created_at',
    'updated_at', 'username', 'learner_type', 'board_id', 'school_class_id',
  ];
  return `${columns.map((column) => `${alias}.${column}`).join(', ')}, ${alias}.photo IS NOT NULL AS photo`;
}

export function mapAccount(row) {
  return {
    id: row.id,
    name: row.name,
    accountType: row.account_type,
    website: row.website,
    phone: row.phone,
    billingCity: row.billing_city,
    billingState: row.billing_state,
    billingCountry: row.billing_country,
    annualEnrollment: row.annual_enrollment,
    status: row.status,
    description: row.description,
    createdAt: stamp(row.created_at),
    updatedAt: stamp(row.updated_at),
  };
}

export function mapContact(row) {
  return {
    id: row.id,
    accountId: row.account_id,
    accountName: row.account_name ?? null,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    title: row.title,
    role: row.role,
    isPrimary: row.is_primary,
    createdAt: stamp(row.created_at),
    updatedAt: stamp(row.updated_at),
  };
}

export function mapLead(row) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization,
    programInterest: row.program_interest,
    leadSource: row.lead_source,
    status: row.status,
    rating: row.rating,
    notes: row.notes,
    convertedAccountId: row.converted_account_id,
    convertedContactId: row.converted_contact_id,
    convertedOpportunityId: row.converted_opportunity_id,
    convertedAt: stamp(row.converted_at),
    createdAt: stamp(row.created_at),
    updatedAt: stamp(row.updated_at),
  };
}

export function mapOpportunity(row) {
  return {
    id: row.id,
    accountId: row.account_id,
    accountName: row.account_name ?? null,
    primaryContactId: row.primary_contact_id,
    primaryContactName: row.primary_contact_name ?? null,
    name: row.name,
    stage: row.stage,
    programName: row.program_name,
    amount: num(row.amount),
    probability: row.probability,
    closeDate: dateOnly(row.close_date),
    leadSource: row.lead_source,
    description: row.description,
    createdAt: stamp(row.created_at),
    updatedAt: stamp(row.updated_at),
  };
}

export function mapQuote(row) {
  return {
    id: row.id,
    opportunityId: row.opportunity_id,
    opportunityName: row.opportunity_name ?? null,
    quoteNumber: row.quote_number,
    name: row.name,
    status: row.status,
    expirationDate: dateOnly(row.expiration_date),
    subtotal: num(row.subtotal),
    discountAmount: num(row.discount_amount),
    taxAmount: num(row.tax_amount),
    total: num(row.total),
    notes: row.notes,
    createdAt: stamp(row.created_at),
    updatedAt: stamp(row.updated_at),
  };
}

export function mapLine(row) {
  return {
    id: row.id,
    quoteId: row.quote_id,
    lineNumber: row.line_number,
    productName: row.product_name,
    description: row.description,
    quantity: num(row.quantity),
    unitPrice: num(row.unit_price),
    discountPercent: num(row.discount_percent),
    lineTotal: num(row.line_total),
  };
}

export function mapStudent(row) {
  return {
    id: row.id,
    accountId: row.account_id,
    accountName: row.account_name ?? null,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    programName: row.program_name,
    gradeLevel: row.grade_level,
    board: row.board_code ?? null,
    username: row.username ?? null,
    learnerType: row.learner_type ?? null,
    enrollmentStatus: row.enrollment_status,
    studentNumber: row.student_number,
    hasPhoto: Boolean(row.photo),
    startDate: dateOnly(row.start_date),
    createdAt: stamp(row.created_at),
    updatedAt: stamp(row.updated_at),
  };
}

export function mapDocument(row) {
  return {
    id: row.id,
    relatedType: row.related_type,
    relatedId: row.related_id,
    fileName: row.file_name,
    contentType: row.content_type,
    lakeUri: row.lake_uri,
    classification: row.classification,
    createdAt: stamp(row.created_at),
  };
}
