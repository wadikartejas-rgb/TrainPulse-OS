# TrainPulse OS Backend

Unified BPO Training & Ops Intelligence.

## Requirements
Python 3.10+ recommended.

## Windows setup (PowerShell)
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python run.py
```

If PowerShell blocks activation, run:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

Open http://127.0.0.1:8000/docs

## Demo data
The first startup creates `omnitrain.db` and seeds 3 trainers, 3 batches, 15 candidates, attendance and assessment records. Existing data is not overwritten.

## Main endpoints
- GET `/api/health`
- GET `/api/auth/roles` (public demo-role catalog)
- POST `/api/auth/signup` (creates a pending account request)
- POST `/api/auth/login` (active account password login)
- POST `/api/auth/demo-login` (public demo login)
- GET `/api/auth/me` (Bearer token required)
- GET `/api/auth/access-requests`, POST `/api/auth/access-requests/{user_id}/{approve|reject}` (CEO/VP only)
- GET `/api/trainers`, `/api/batches`, `/api/candidates`, `/api/analytics/overview`, `/api/analytics/executive-roi`
- POST `/api/candidates`, PATCH `/api/candidates/{candidate_id}/handover`
- GET/POST `/api/attendance`, GET/POST `/api/assessments`
- GET `/api/tasks?view=assigned|delegated`, POST `/api/tasks`, GET `/api/tasks/assignees`, GET `/api/tasks/categories`, PATCH `/api/tasks/{task_id}`
- GET/POST/PATCH/DELETE `/api/workspace/notes` and `/api/workspace/drafts`
- GET/POST `/api/support/tickets`, PATCH `/api/support/tickets/{id}` (authenticated users; ticket updates are Top Leadership/Support Admin only)
- GET/POST `/api/quality-audits`, GET `/api/vertical-targets`, GET `/api/analytics/attrition`
- POST `/api/reports/chat-to-excel`, POST `/api/reports/summary`, POST `/api/reports/export-document`
- POST `/api/reports/batches/{batch_id}/summary`, GET `/api/reports/batches/{batch_id}/xlsx`
- GET `/api/integrations`, POST `/api/integrations/{provider}/actions`
- GET `/api/activities`

Operational endpoints require a bearer token. New accounts are created as `pending` and cannot log in until a CEO or VP approves them. Trainer accounts must also be linked to an active trainer record in their department during approval. User credentials use PBKDF2-SHA256 password hashing; access tokens are signed HS256 JWTs. Set `JWT_SECRET` to a stable, private secret shared by deployed instances (`RBAC_TOKEN_SECRET` remains a supported legacy alias). When neither is set, the backend uses a deterministic built-in fallback; configure a private secret in production.

The demo role catalog contains four tiers: Top Leadership (C-Suite: CEO, VP), Department Heads (Operation Head, HR Head, Quality Head, Training Head), Management (Training Manager, Training AM), and Training Faculty (Delivery: Lead Trainer, Sr. Trainer, Trainer). Only CEO and VP accounts have access-approval and executive ROI permissions, including the dedicated `/api/analytics/executive-roi` endpoint. Training Faculty are limited to their assigned trainer scope, attendance, assessments, workspace tools, personal report generation, and tasks assigned directly to their own account; they cannot allocate work. Eligible leadership, head, and management roles can delegate only to the positions defined by the chain-of-command policy. The delegated view is limited to tasks created by the signed-in user and their eligible subordinates. One-click demo access is available from the Login Portal; changing roles requires signing out and starting a new login session. There is no authenticated in-session role-switch endpoint. Registered accounts cannot self-elevate. Private notes and drafts are filtered by user ID; operational records are filtered by trainer, department, or organizational scope as appropriate.

Work allocations follow a strict reporting chain: CEO → VP; VP → Department Heads; HR Head → Training Head; Operation Head → Training Head or same-department Training Manager; Quality Head → same-department Training Manager or Lead Trainer; Training Head → Training Manager/AM in training departments; Training Manager → same-department Training AM and faculty; Training AM → same-department faculty; Lead/Sr. Trainer → same-department Trainer. Trainers cannot allocate work. The server filters assignees and returns `403 Forbidden` when an assignment falls outside the chain or departmental scope. Role- and department-specific task categories are suggested by `/api/tasks/categories` and stored with each assignment. Work allocations support regular tasks, batch-target assignments, and report deadlines with Pending, In-Progress, and Completed statuses. A batch-target assignment stores its own target value and never changes the batch's committed `target_headcount`. The additive startup migration adds `task_type`, `target_value`, and `category` to existing SQLite task tables; deployed environments should use a managed schema migration. Report summaries use the configured OpenAI model when `OPENAI_API_KEY` is set and a clearly labeled local extractive summary otherwise. Workspace document content is sent to the configured AI provider only after the user selects Generate. Excel exports are generated in-app; PDF export uses the browser print dialog (choose Save as PDF), Mail opens an unsent Outlook draft, and Present opens a full-screen in-app view.

Support tickets are private to their submitter by default. CEO/VP and accounts explicitly provisioned with `users.is_admin = true` can view and update the organization-wide queue. New sign-ups cannot assign themselves Support Admin privileges.

`Base.metadata.create_all()` creates new tables but does not migrate existing database schemas. Use Alembic migrations for deployed environments. Attrition currently returns an explicit unavailable response because employee exit and retention events are not collected. Vertical targets are operational aggregates from existing batch target fields; quality audits are separately recorded and scoped to visible batches.

## AI Excel request
POST `/api/reports/chat-to-excel`
```json
{
  "prompt": "Generate an Excel report of Batch A attendance and assessment scores from 2026-12-01 to 2026-12-10",
  "actor": "Priya Sharma"
}
```
The response is an `.xlsx` download. Without an API key, a deterministic parser supports batch names and ISO date ranges. With `OPENAI_API_KEY`, the parser attempts structured intent extraction with a short timeout and safely falls back to deterministic parsing.

## Integration note
Outlook, Teams and Canva endpoints are functional mock connectors. They validate supported actions and log each call; they do not authenticate with or access live Microsoft/Canva accounts. Production integration requires provider app registration, OAuth consent, secure token storage, and provider-specific API permissions.

## Production hardening
Before production, add MFA and account recovery, email verification, rate limiting, managed secret storage, database migrations, tenant isolation, audit-log retention policies, background report jobs, and integration-specific OAuth. Demo login is for evaluation and does not replace enterprise identity management.
