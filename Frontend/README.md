# TrainPulse OS — Frontend

Unified BPO Training & Ops Intelligence.

React + Vite + Tailwind CSS + Lucide React + Recharts frontend for the TrainPulse OS FastAPI backend.

## Requirements
- Node.js 18.18+ (Node 20 LTS recommended)
- Python backend running at `http://127.0.0.1:8000`

## Run on Windows / VS Code
1. Extract this ZIP.
2. Open the `frontend` folder in VS Code.
3. Open Terminal → New Terminal.
4. Run:

```powershell
npm install
npm run dev
```

5. Open http://127.0.0.1:5173

Build production files:

```powershell
npm run build
```

Optional: copy `.env.example` to `.env` to change `VITE_API_BASE_URL`.

## Backend API contract used
- GET `/api/auth/roles`
- POST `/api/auth/signup`, POST `/api/auth/login`
- POST `/api/auth/demo-login`, GET `/api/auth/me`
- GET `/api/auth/access-requests`, POST `/api/auth/access-requests/{id}/{decision}`
- GET `/api/analytics/overview`
- GET `/api/analytics/executive-roi` (CEO/VP only; operational proxy, not financial ROI)
- GET `/api/batches`
- GET `/api/trainers`
- GET `/api/candidates`
- GET/POST `/api/attendance`, GET/POST `/api/assessments`
- GET/POST `/api/tasks`, GET `/api/tasks/assignees`, GET `/api/tasks/categories`, PATCH `/api/tasks/{id}`
- GET/POST/PATCH/DELETE `/api/workspace/notes` and `/api/workspace/drafts`
- GET/POST `/api/support/tickets`, PATCH `/api/support/tickets/{id}` (support updates are limited to Top Leadership/Support Admin)
- GET/POST `/api/quality-audits`, GET `/api/vertical-targets`
- GET `/api/activities?limit=30`
- GET `/api/integrations`
- POST `/api/reports/chat-to-excel`, `/api/reports/summary`, `/api/reports/export-document`
- POST `/api/reports/batches/{batch_id}/summary`, GET `/api/reports/batches/{batch_id}/xlsx`

## Screens
- Corporate password login and sign-up with designation/department selection and Top Leadership (CEO/VP) approval
- Responsive mobile navigation drawer, stacked phone layouts, and horizontally scrollable data tables
- Work Allocation views for Assigned to Me and Delegated by Me, plus a role-gated allocation modal with chain-of-command and department-filtered assignees, suggested task categories, batch-target, and report-deadline assignments
- Shared Generate, Excel/PDF export, Outlook draft, and full-screen Present actions for reports, batch summaries, and private workspace documents

The shared action suite downloads Excel workbooks directly. PDF opens the browser print dialog so the user can choose Save as PDF. Mail opens an unsent Outlook draft (it does not send mail); Present opens an in-app full-screen view. When configured, AI summary generation may send the selected document content to the configured AI provider; otherwise the UI labels the local extractive summary.
- Quick demo role selection across four hierarchy tiers at the Login Portal; changing roles requires Logout and a new login session
- Operations dashboard with Recharts
- HR Handover candidate list and search
- Batch management and seat utilization
- Daily attendance register and scored assessment entry
- Trainer and batch analytics
- Role-scoped work allocation, Team SLA, Discipline Logs, quality audits, vertical targets, leadership ROI, and Vertical Analytics
- Top Leadership-only account approval queue with trainer-record assignment for trainer accounts
- User-private notes and drafts, plus assigned task tracking
- Attrition & retention unavailable state until workforce exit events are connected
- One-window integration workspace with Outlook, Teams, Canva, and Excel previews, plus custom tool shortcuts
- AI Report Studio drawer with real `.xlsx` download
- Help & Support center with private ticket tracking, automatic status refresh, and Top Leadership/Support Admin resolution controls
- Activity logs

## Honest integration boundaries
Account sessions are signed JWTs, expire after eight hours, and are stored in browser session storage. Public sign-ups stay pending until CEO/VP approval. Demo role selection is available at the Login Portal; changing roles requires signing out and starting a new session, and no authenticated in-session role-switch endpoint is provided. The API enforces role permissions and organization, department, trainer, task-assignee, and user-private-data scopes. Configure managed identity, tenant isolation, migrations, and a stable `RBAC_TOKEN_SECRET` before production.

Outlook, Teams and Canva are mock backend connectors; their workspace previews and actions are demonstrative, not live provider operations. Connected badges identify demo connectors and do not indicate live OAuth authentication. The UI launches official provider sites in a new tab because these services commonly disallow iframe embedding. Custom tool shortcuts are held in page state and are not persisted. Attrition is marked unavailable because employee exit and retention events are not part of the current data model.

If the frontend shows a backend connection warning, start the backend in another terminal:

```powershell
cd ..\\backend
.\\.venv\\Scripts\\Activate.ps1
python run.py
```
