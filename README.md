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

## Deploy

Push the repository to GitHub, then connect it to Render and Vercel. Set the following values in each host's project settings; do not commit real environment files or secrets.

### Render — FastAPI backend

Create a **Web Service** from the GitHub repository:

- **Root Directory:** `Backend`
- **Runtime:** Python
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

Set these backend environment variables:

| Variable | Value |
| --- | --- |
| `FRONTEND_URL` | The deployed Vercel origin, for example `https://your-app.vercel.app` (no trailing slash) |
| `RBAC_TOKEN_SECRET` | A long, random, private secret |
| `OPENAI_API_KEY` | Optional; required for OpenAI-powered report intent extraction |
| `DATABASE_URL` | Optional; defaults to a SQLite file under `Backend/` |

The CORS fallback is `*` when `FRONTEND_URL` is unset. Set the exact Vercel origin in production. The API uses bearer tokens rather than cross-site cookies.

### Vercel — React frontend

Import the same GitHub repository as a Vercel project:

- **Root Directory:** `Frontend`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

Set the frontend build environment variable:

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | The deployed Render service origin, for example `https://your-api.onrender.com` (no trailing slash) |

Redeploy after changing environment variables. If using a Vercel preview or custom domain, set `FRONTEND_URL` to that exact origin on Render.

## Production considerations

- SQLite is the local default. Render's local filesystem may be ephemeral; use a persistent disk for SQLite or configure a managed database before relying on stored data in production.
- Set a stable `RBAC_TOKEN_SECRET` in Render. Without it, a process-local random key is used and tokens will not survive restarts.
- Public demo-role login is intended for evaluation, not as a substitute for production identity management.
- Outlook, Teams, and Canva integrations are mock connectors. Production use requires provider app registration, OAuth consent, secure token storage, and API permissions.
- The application currently performs additive startup schema setup rather than a full migration workflow. Use managed, versioned database migrations for production schema changes.
- Add operational protections appropriate to your deployment, including rate limiting, MFA/account recovery, monitoring, backups, and audit-log retention.

## Repository layout

```text
Backend/   FastAPI application, models, routers, and tests
Frontend/  React/Vite application
```
