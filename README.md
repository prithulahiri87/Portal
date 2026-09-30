# Atrium — educational CRM

Atrium is the system of record for an admissions portal: Lead, Account, Contact, Opportunity, Quote, and Quote Line Item.

Unstructured files (transcripts, brochures, recordings) are not stored here. They go to the separate project at `../EduLake`. This database keeps only the `lake://` URI.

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

EduLake is a different repository: `/Users/prilahir/Desktop/EduLake`. Start it before using “Send to lake” on a record.

## What you can do

- Track inquiries as leads and convert a qualified lead into an account, a student contact, and an opportunity.
- Price an opportunity with a quote. Line totals, including a negative scholarship line, roll up to the quote total.
- Accepting a quote moves the opportunity to Commitment and copies the quote total onto the expected tuition, unless the opportunity is already Enrolled or Lost.
- Link a file by uploading it to EduLake. The CRM stores the returned URI.

Push a structured snapshot into the lake with:

```bash
node scripts/export-to-lake.js
```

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
