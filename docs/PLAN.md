# Build plan — Atrium CRM and EduLake

Two projects, on purpose.

**Current restriction:** Portal-to-lake uploads and bulk snapshot exports are
disabled pending privacy validation and approval. The lake service is separate
and its server-side enforcement has not been verified. The descriptions below
are the intended architecture, not permission to process or export real data.

| Project | Path | Owns |
| --- | --- | --- |
| Atrium CRM | `/Users/prilahir/Desktop/CRM` | Structured admissions records |
| EduLake | `/Users/prilahir/Desktop/EduLake` | Unstructured files and CRM snapshots |

The CRM database is the only place that can create or change a Lead, Account, Contact, Opportunity, Quote, or Quote Line Item. The lake never becomes a second CRM. It stores bytes, a catalog of those bytes, and JSON snapshots exported from Atrium.

## Object model

- **Lead** — an inquiry that is not yet an account. Status moves New → Working → Qualified, or Unqualified. Convert creates the next three records in one database transaction.
- **Account** — School, District, University, Corporate, or Family.
- **Contact** — a person on an account: student, parent, counselor, admissions officer, decision maker, or billing contact. One primary contact per account.
- **Opportunity** — an enrollment or partnership. Stage is Inquiry, Counseling, Application, Proposal, Commitment, Enrolled, or Lost. `amount` is expected tuition in USD.
- **Quote** — a priced offer on one opportunity. Status is Draft, Presented, Accepted, Rejected, or Expired.
- **Quote Line Item** — a tuition, fee, or scholarship row. `line_total = quantity × unit_price × (1 − discount_percent / 100)`. A scholarship is a negative unit price. The quote total cannot go below zero.

A document row on any CRM record stores `lake://edulake/...`. The file bytes stay in EduLake.

## How the lake is shaped

One bucket, three zones:

| Zone | What lands there | Mutable? |
| --- | --- | --- |
| `raw` | Uploads: transcripts, brochures, applications, recordings | No. New file, new key. |
| `curated` | Later processing: extracted text, classified copies | Written by jobs, not by the desk |
| `crm-exports` | JSON snapshots from `GET /api/export/snapshot` | One object per export |

The lake catalog (its own Postgres database) records zone, key, SHA-256, size, source system, source object, and source record id. Checksums use SHA-256.

## Phase 0 — this build

- CRM Postgres schema, sample cycle, and API for all six objects.
- Lead conversion, quote math, and accept → Commitment.
- Admissions desk for every object.
- Document link that uploads to the lake and stores the URI.
- EduLake ingest API, catalog, filesystem storage, and MinIO option.
- Snapshot export script.
- Docker Compose for each project.

## Phase 1 — access

Add counselors as users. Role examples: counselor (own leads), admissions lead (all records), read-only finance (quotes). Put passwords in a secrets manager. Session cookies on the API. Do not add a second user table inside the lake; the lake trusts a service credential held outside the repo.

## Phase 2 — desk work

Activities on leads and opportunities: calls, campus visits, tasks. Email stays an integration, not a table of message bodies. Message files, if retained, are lake objects.

## Phase 3 — curation

A lake job reads `raw`, extracts text, and writes a sibling object under `curated`. The catalog row points at the raw parent. The CRM is not involved.

## Phase 4 — insight

A warehouse (start with a separate Postgres schema, move to a columnar store when volume requires it) reads `crm-exports` plus curated text. Reports: yield by program, quote acceptance, source of inquiry. The warehouse does not take writes from the desk.

## Phase 5 — production

- Managed Postgres for `edcrm` and a separate managed Postgres for the lake catalog.
- Object storage on S3 or the MinIO service already described in EduLake. Set `LAKE_STORAGE=s3` and supply keys only through the environment.
- TLS 1.3 at the load balancer. Do not commit certificate files. If a certificate is added later, check expiration, a 2048-bit or stronger RSA key (or P-256), a SHA-2 signature, and that a self-signed certificate is only used inside a network that trusts it on purpose.
- Backups: nightly CRM dumps, lake catalog dumps, and object-store versioning on `raw`.

## Run order for a demo

1. Start CRM Postgres and the Atrium API, then the desk.
2. Start EduLake Postgres and the ingest API, then the catalog UI.
3. Lake upload and snapshot export are unavailable until the privacy and
   deployment blockers are resolved and approved.
