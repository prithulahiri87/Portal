import { PrivacyReleaseBlocked, requirePrivacyRelease } from '../backend/src/lib/privacy-boundary.js';

try {
  requirePrivacyRelease();
} catch (error) {
  if (!(error instanceof PrivacyReleaseBlocked)) throw error;
  console.error(error.message);
  process.exit(1);
}

const crm = process.env.CRM_URL || 'http://localhost:4000';
const lake = process.env.LAKE_URL || 'http://localhost:4100';

const snapshotResponse = await fetch(`${crm}/api/export/snapshot`);
if (!snapshotResponse.ok) {
  console.error('CRM snapshot failed', snapshotResponse.status);
  process.exit(1);
}
const snapshot = await snapshotResponse.json();
const lakeResponse = await fetch(`${lake}/api/imports/crm-snapshot`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(snapshot),
});
const body = await lakeResponse.json().catch(() => ({}));
if (!lakeResponse.ok) {
  console.error(body.error || 'Lake import failed');
  process.exit(1);
}
console.log(`Stored ${body.uri}`);
