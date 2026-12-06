# TrainPulse OS

**Unified BPO Training & Ops Intelligence**

TrainPulse OS is a role-aware operations and training workspace for Business Process Outsourcing (BPO) teams. It brings batch delivery, attendance, assessments, candidate handovers, task allocation, reporting, and support workflows into one application.

## The BPO root cause

BPO training and operations teams often coordinate batch readiness, trainer workload, attendance, quality outcomes, and candidate handovers across disconnected tools. This makes ownership harder to track and slows down the response to delivery risks. TrainPulse OS centralizes these workflows and scopes information and actions to each user's role, reporting chain, and department.

## What it does

### Corporate hierarchy and RBAC

The application organizes access across four tiers:

| Tier | Designations |
| --- | --- |
| Top Leadership (C-Suite) | CEO, Vice President |
| Department Heads | Operation Head, HR Head, Quality Head, Training Head |
| Management | Training Manager, Training AM |
| Training Faculty (Delivery) | Lead Trainer, Sr. Trainer, Trainer |

Navigation, dashboard data, and API access are role-scoped. New sign-ups remain pending until approved by a CEO or VP. Work allocation follows the configured chain of command and departmental rules; trainers can access their assigned work and personal workspace data but cannot delegate work. The server enforces these permissions independently of the frontend.

### One-Window Workspace

The workspace brings Outlook, Microsoft Teams, Canva, and Excel report actions and previews together. Custom tool shortcuts can also be added in the UI. The current provider connectors and previews are demonstrative mocks—not live OAuth connections to Microsoft or Canva.

### 5-Second AI Excel Generator

Turn a plain-language report request into a downloadable Excel workbook, including supported batch and date-range requests. When configured, OpenAI helps extract report intent; a deterministic local parser is available as a fallback. Generation time depends on the request and configured provider, so five seconds is an aspirational product goal rather than a latency guarantee.

### Additional workflows

- Batch delivery, attendance, and scored assessments
- Candidate handover and approval workflows
- Work allocation with assigned/delegated views and status tracking
- Team SLA, quality audits, vertical targets, and leadership analytics
- Private notes and drafts, plus Help & Support ticket tracking
- Report summaries, Excel exports, browser-based PDF printing, and presentation mode

## Tech stack

- **Frontend:** React 18, Vite, Tailwind CSS, Axios, Recharts, Lucide React
- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic
- **Authentication:** HS256 JWT bearer tokens and PBKDF2-SHA256 password hashing
- **Data and reports:** SQLite by default, Pandas, OpenPyXL
- **Optional AI:** OpenAI API for structured report intent extraction and summaries
- **Hosting target:** GitHub for source control, Render for the API, Vercel for the web app

## Run locally

### Backend

From the repository root, in PowerShell:

```powershell
cd Backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python run.py
```

The API is available at `http://127.0.0.1:8000`; interactive API documentation is at `/docs`.

### Frontend

In another terminal:

```powershell
cd Frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. To use another API URL, set `VITE_API_BASE_URL` in a local `Frontend/.env` file. `Frontend/.env.example` is a template and should not contain secrets.

## Deploy on one Vercel domain

Push the repository to GitHub and import it into Vercel as a single project:

- **Root Directory:** repository root (`.`)
- **Framework Preset:** Other
- **Build and routing:** handled by the root `vercel.json`

The root `vercel.json` uses the modern `buildCommand` and `outputDirectory` settings to build `Frontend` into `Frontend/dist`. Vercel's native Python runtime exposes `api/index.py`, which imports the FastAPI app from `Backend/app/main.py`; `/api/*` requests are rewritten to that function and other paths fall back to the frontend `index.html`. The root `requirements.txt` includes the backend dependencies. The frontend uses same-origin `/api/...` requests in production when `VITE_API_BASE_URL` is unset.

Configure these Vercel environment variables:

| Variable | Value |
| --- | --- |
| `JWT_SECRET` | A long, random, private secret shared across all instances (`RBAC_TOKEN_SECRET` is also accepted as a legacy alias) |
| `OPENAI_API_KEY` | Optional; enables OpenAI-powered report intent extraction and summaries |
| `DATABASE_URL` | Optional; defaults to `/tmp/omnitrain.db` on Vercel |
| `VITE_API_BASE_URL` | Leave unset for the single-domain deployment; set only when the API is hosted at a different origin |

Vercel sets `VERCEL` automatically. The backend uses it to place its default SQLite file and generated reports under `/tmp`, which is writable in serverless functions. The API uses bearer tokens; same-origin requests do not require CORS. `FRONTEND_URL` can still be set to an explicit origin if the frontend is later hosted separately.

## Production considerations

- SQLite is the local default. On Vercel, `/tmp` is writable but ephemeral and local to a serverless instance; data may disappear after a cold start and is not shared across instances. Use a managed shared database before relying on persistent or multi-instance production data.
- Set a stable, private `JWT_SECRET` in Vercel. If neither it nor `RBAC_TOKEN_SECRET` is set, the backend uses a deterministic built-in fallback; do not rely on that fallback for production security.
- The API initializes its schema and idempotently seeds demo accounts on startup and before requests, including when a serverless instance starts with an empty `/tmp` database.
- Public demo-role login is intended for evaluation, not as a substitute for production identity management.
- Outlook, Teams, and Canva integrations are mock connectors. Production use requires provider app registration, OAuth consent, secure token storage, and API permissions.
- The application currently performs additive startup schema setup rather than a full migration workflow. Use managed, versioned database migrations for production schema changes.
- Add operational protections appropriate to your deployment, including rate limiting, MFA/account recovery, monitoring, backups, and audit-log retention.

## Repository layout

```text
Backend/   FastAPI application, models, routers, and tests
Frontend/  React/Vite application
```
