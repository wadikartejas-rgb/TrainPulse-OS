import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? "" : "http://127.0.0.1:8000"),
  timeout: 15000,
});

function authHeaders(token) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

export async function getDemoRoles() {
  const response = await api.get("/api/auth/roles");
  return response.data;
}

export async function demoLogin(role) {
  const response = await api.post("/api/auth/demo-login", { role });
  return response.data;
}

export async function passwordLogin(credentials) {
  const response = await api.post("/api/auth/login", credentials);
  return response.data;
}

export async function signUp(credentials) {
  const response = await api.post("/api/auth/signup", credentials);
  return response.data;
}

export async function getCurrentUser(token) {
  const response = await api.get("/api/auth/me", authHeaders(token));
  return response.data;
}

export async function getSupportTickets(token) {
  const response = await api.get("/api/support/tickets", authHeaders(token));
  return response.data;
}

export async function createSupportTicket(ticket, token) {
  const response = await api.post("/api/support/tickets", ticket, authHeaders(token));
  return response.data;
}

export async function updateSupportTicket(ticketId, updates, token) {
  const response = await api.patch(`/api/support/tickets/${ticketId}`, updates, authHeaders(token));
  return response.data;
}

export async function loadData(token, modules) {
  const paths = [{ key: "overview", path: "/api/analytics/overview" }];
  const visible = new Set(modules);
  if (visible.has("executive_roi")) paths.push({ key: "executiveRoi", path: "/api/analytics/executive-roi" });
  if (visible.has("batches")) paths.push({ key: "batches", path: "/api/batches" });
  if (["candidate_handover", "attendance", "assessments"].some((item) => visible.has(item))) {
    paths.push({ key: "candidates", path: "/api/candidates" });
  }
  if (["analytics", "team_sla", "executive_roi", "vertical_analytics"].some((item) => visible.has(item))) {
    paths.push({ key: "trainers", path: "/api/trainers" });
  }
  if (visible.has("activity_logs") || visible.has("discipline_logs")) {
    paths.push({ key: "activities", path: "/api/activities?limit=30" });
  }
  if (visible.has("integrations")) paths.push({ key: "integrations", path: "/api/integrations" });

  const responses = await Promise.all(
    paths.map(({ path }) => api.get(path, authHeaders(token))),
  );
  return Object.fromEntries(paths.map(({ key }, index) => [key, responses[index].data]));
}

export async function downloadReport(prompt, token, actor) {
  const response = await api.post(
    "/api/reports/chat-to-excel",
    { prompt, actor },
    { ...authHeaders(token), responseType: "blob", timeout: 30000 },
  );
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `trainpulse_report_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return response.headers;
}

function saveDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function generateDocumentSummary(title, content, token) {
  const response = await api.post(
    "/api/reports/summary",
    { title, content },
    authHeaders(token),
  );
  return response.data;
}

export async function generateBatchSummary(batchId, token) {
  const response = await api.post(
    `/api/reports/batches/${batchId}/summary`,
    {},
    authHeaders(token),
  );
  return response.data;
}

export async function downloadDocument(title, content, token) {
  const response = await api.post(
    "/api/reports/export-document",
    { title, content },
    { ...authHeaders(token), responseType: "blob" },
  );
  const filename = `${title.replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64) || "trainpulse_export"}.xlsx`;
  saveDownload(response.data, filename);
}

export async function downloadBatchReport(batchId, token, batchName) {
  const response = await api.get(
    `/api/reports/batches/${batchId}/xlsx`,
    { ...authHeaders(token), responseType: "blob" },
  );
  const filename = `${batchName.replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64) || "batch"}_report.xlsx`;
  saveDownload(response.data, filename);
}
