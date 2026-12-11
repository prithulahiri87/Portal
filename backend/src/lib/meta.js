export const META = {
  accountTypes: ['School', 'District', 'University', 'Corporate', 'Family'],
  accountStatuses: ['Active', 'Inactive'],
  contactRoles: ['Student', 'Parent', 'Counselor', 'Admissions Officer', 'Decision Maker', 'Billing Contact'],
  leadSources: ['Web', 'Referral', 'Event', 'Campaign', 'Partner'],
  leadStatuses: ['New', 'Working', 'Qualified', 'Unqualified', 'Converted'],
  ratings: ['Hot', 'Warm', 'Cold'],
  stages: ['Inquiry', 'Counseling', 'Application', 'Proposal', 'Commitment', 'Enrolled', 'Lost'],
  quoteStatuses: ['Draft', 'Presented', 'Accepted', 'Rejected', 'Expired'],
  documentTypes: ['Lead', 'Account', 'Contact', 'Opportunity', 'Quote', 'Student'],
  enrollmentStatuses: ['Applicant', 'Enrolled', 'Waitlisted', 'Withdrawn'],
  classifications: ['transcript', 'brochure', 'application', 'recording', 'correspondence', 'other'],
  currency: 'USD',
};

export const STAGE_PROBABILITY = {
  Inquiry: 10,
  Counseling: 25,
  Application: 40,
  Proposal: 60,
  Commitment: 80,
  Enrolled: 100,
  Lost: 0,
};
