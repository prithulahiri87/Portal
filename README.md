# Atrium — educational CRM

Atrium is the system of record for an admissions portal: Lead, Account, Contact, Opportunity, Quote, and Quote Line Item.

The database can store `lake://` references to files in the separate EduLake
project. Portal-to-lake uploads and bulk snapshot exports are disabled pending
privacy validation and approval.

## Run it locally

1. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD` to a password you choose. Leave that file uncommitted.
2. Start the database:

```bash
docker compose up -d db
```

3. Start the API (it creates the schema and sample admissions data on first launch):

```bash
cd backend
npm install
npm test
npm run dev
```

4. Start the desk UI:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The API is http://localhost:4000.

To run the API, web, and database together: `docker compose up --build`. The UI is then on http://localhost:8080.

### Browser origins and HTTPS

The API accepts browser requests only from exact origins in the comma-separated
`PORTAL_TRUSTED_ORIGINS` setting (scheme, hostname and optional port; no paths or
trailing slash). The first origin is the production root redirect. In local
development, when unset, it allows the localhost and 127.0.0.1 frontend origins
on ports 5173 and 8080. Set the variable explicitly for other development origins.

Production requires `NODE_ENV=production` and at least one configured HTTPS
origin; the API refuses to start otherwise. It rejects requests not identified
as HTTPS and sets `Secure` on session and logout cookies. The API itself listens
over HTTP, so deploy it behind an HTTPS-only reverse proxy and set
`PORTAL_TRUSTED_PROXIES` to a comma-separated list of the proxy's exact IP
addresses. The proxy must overwrite `X-Forwarded-Proto` with the actual client
protocol, and the API listener must be reachable only from trusted proxies.
Without that network restriction, clients reaching a trusted proxy address
directly may spoof HTTPS. Terminate or secure the proxy-to-API connection as
appropriate for the deployment. The local Docker configuration is not a
production HTTPS deployment.

### Build-context and source exclusions

The sanitized development snapshot replaces unverified portraits, artwork
and screenshot pixels with original geometric placeholders. All 82 image
paths remain available, including purpose-built atlases at the existing crop
coordinates. No screenshot/contact/browser pixels or external font glyphs
were reused. `deployment-assets.json` records hashes, dimensions and formats;
the companion Chatai `scripts/generate_deployment_assets.py` retains the source
geometry. Run `node --test src/seedPortal-assets.test.js` from `backend` for
the media MIME/provenance regression. Older branches/history retain the
unverified assets and are not cleared by this sanitized snapshot.

The root `.dockerignore` applies to both Compose builds. It excludes local
environment files, private keys, database files and exports, model caches,
Git metadata and installed dependencies before context transfer. Dependency
manifests and lockfiles, SQL migrations and application assets remain available.
The matching Git exclusions prevent accidental additions, not force-adds or
exposure already present in tracked files or history.

Keep real data outside the repository. Supply runtime credentials and TLS
files through protected runtime mounts or a secret manager, never build
arguments or image layers. Before an approved build, verify the effective
context, including any Dockerfile-specific ignore override. If an earlier
context was sent to a remote builder with credentials, rotate them privately
and review retained builder/cache artifacts. Do not build, deploy or publish
until the security review passes and the owner approves. Existing HTTPS,
authorization, privacy and migration gates remain unchanged.

Cookie-authenticated unsafe requests without an `Origin` must include
`X-Portal-Request: 1`; the frontend sends it automatically, and non-browser
session clients must send it too. The header is not an authentication credential.
Requests with an untrusted `Origin` are denied even if it is present. Non-browser
clients without a session cookie and safe requests do not need the header.

EduLake is a separate service. Its own server-side access and privacy controls
must be verified independently; disabling Portal's browser upload does not
prevent a client from contacting EduLake directly.

## What you can do

- Track inquiries as leads and convert a qualified lead into an account, a student contact, and an opportunity.
- Price an opportunity with a quote. Line totals, including a negative scholarship line, roll up to the quote total.
- Accepting a quote moves the opportunity to Commitment and copies the quote total onto the expected tuition, unless the opportunity is already Enrolled or Lost.
- Lake uploads and `scripts/export-to-lake.js` currently fail closed. Existing
  document URI metadata is not evidence that an object is verified or safe.

## Layout

| Path | Role |
| --- | --- |
| `database/schema.sql` | PostgreSQL tables |
| `backend/` | HTTP API |
| `frontend/` | Admissions desk |
| `docker-compose.yml` | Postgres, API, and web |
| `docs/PLAN.md` | Build plan |
| `docs/ARCHITECTURE.md` | Technical diagram and boundaries |

Passwords and object-store keys are read from the environment. They are not written into source files.

### Operational error logging

The Portal API and credential service report unexpected failures using a
correlation ID and allowlisted database error code, not exception details.
Unexpected server responses are generic. Configure reverse proxies, hosting
platforms, and external telemetry separately to avoid recording credentials,
query strings, and personal data; application handling does not sanitize those
systems or alter security audit records.

### PostgreSQL TLS

The Portal API requires `PORTAL_POSTGRES_SSLMODE=verify-full` and
`PORTAL_POSTGRES_SSLROOTCERT` pointing to a valid CA certificate for every
database host. Existing `POSTGRES_SSLMODE` and `POSTGRES_SSLROOTCERT` fallback
settings remain supported. The separate credential service requires
`sslmode=verify-full` in `PORTAL_CREDENTIAL_DATABASE_URL` and its own
`PORTAL_CREDENTIAL_SSLROOTCERT`. Hostnames and certificate chains are verified.
Database URL `host`, `user`, `password`, `ssl`, `sslcert` and `sslkey` query overrides are not
supported; configure the host in the URL authority instead.

For an isolated loopback database only, local development and test processes
may opt in with `POSTGRES_ALLOW_INSECURE_LOCAL=true`. Production
(`NODE_ENV=production` or `APP_ENV=production`) cannot use this exception.
Never set it in deployment. Production Portal and credential service processes
must each receive their own TLS configuration and private credentials.

Portal session issuance requires `APP_AUTH_CONTEXT_SECRET` to match an active
`app_auth.context_signing_keys` key; it must contain at least 32 UTF-8 bytes.
Configure it privately on the API server. The signed-session migration and API
change must be deployed together: older APIs cannot issue sessions after the
migration, and the updated API requires that migration. Existing sessions
remain valid until they expire or are revoked.

Portal registration creates a new family account and requires the additive
Portal registration migration. Joining an existing family is not supported
without an authorized family-linking flow.

### Credential isolation

The additive `20261207000100_portal_credential_isolation.sql` migration and
the updated Portal API must be deployed together with the separate credential
service. Older Portal APIs cannot log in or register after the migration, and
the updated API requires it. Existing scrypt hashes and active sessions are
preserved. Password verification, registration hashing and password changes
run in the credential service; the Portal database role cannot read or write
password hashes. Registration, session issuance and optional course enrollment
remain in one database transaction.

Run `node backend/src/auth/credential-service.js` as a separate, restricted OS
identity with its own private environment and secret-store access. Do not load
its database credentials into the Portal process or a shared `.env` file.
Configure:

- Service only: `PORTAL_CREDENTIAL_DATABASE_URL` using the dedicated
  `portal_credential_login` role, `PORTAL_CREDENTIAL_PORT`, and
  `APP_AUTH_CONTEXT_SECRET` matching the active session-signing key.
  PostgreSQL requires `sslmode=verify-full` and `PORTAL_CREDENTIAL_SSLROOTCERT`
  pointing to the trusted CA certificate, except for the explicit isolated
  local-development opt-in described above.
- Both processes: the same private `PORTAL_CREDENTIAL_SERVICE_TOKEN`, generated
  from 32 cryptographically random bytes encoded as unpadded base64url.
- Portal only: `PORTAL_CREDENTIAL_SERVICE_URL`, an HTTP origin on
  `127.0.0.1` with the credential service port and no path or query.

The service binds loopback only and returns authentication results and identity,
not profile data or hashes. Keep it on the same host or in a shared network
namespace; secure the host, process environments and loopback access. The
service does not read the Portal `.env`. Provision the dedicated login role's
credential privately in each environment; the migration contains no password.
Do not expose the service publicly. Stop and start the service and Portal with
their separate secret environments when rotating credentials or the token.
