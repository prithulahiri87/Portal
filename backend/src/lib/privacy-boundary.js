export class PrivacyReleaseBlocked extends Error {
  constructor() {
    super('Bulk export is disabled pending privacy validation and approval.');
  }
}

export function requirePrivacyRelease() {
  throw new PrivacyReleaseBlocked();
}
