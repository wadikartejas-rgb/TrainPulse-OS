import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, ClipboardCheck, FileText, Plus, RefreshCw, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { api } from "../services/api";
import UniversalActionSuite from "./UniversalActionSuite";

function headers(token) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

function PageHeader({ eyebrow, title, detail, onRefresh }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">{eyebrow}</p><h2 className="mt-2 text-2xl font-semibold text-white">{title}</h2><p className="mt-1 text-sm text-slate-400">{detail}</p></div>{onRefresh && <button className="btn2" onClick={onRefresh}><RefreshCw size={14} /> Refresh</button>}</div>;
}

function ErrorNotice({ error }) {
  return error ? <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-rose-300/20 bg-rose-300/[.06] p-3 text-xs text-rose-200"><AlertCircle size={15} />{error}</div> : null;
}

function useResource(path, token, initial = []) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get(path, headers(token));
      setItems(data);
      setError("");
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || `Could not load ${path.split("/").pop()}.`);
    }
  }, [path, token]);
  useEffect(() => { refresh(); }, [refresh]);
  return { items, setItems, error, setError, refresh };
}

export function PersonalWorkspace({ token }) {
  const [kind, setKind] = useState("notes");
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get(`/api/workspace/${kind}`, headers(token));
      setItems(data);
      setError("");
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || "Could not load your private workspace.");
    }
  }, [kind, token]);
  useEffect(() => { refresh(); }, [refresh]);

  async function createItem(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = { title, content };
      if (editing) {
        await api.patch(`/api/workspace/${kind}/${editing}`, payload, headers(token));
      } else {
        await api.post(`/api/workspace/${kind}`, payload, headers(token));
      }
      setEditing(null);
      setTitle("");
      setContent("");
      await refresh();
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || "Could not save your private item.");
    } finally { setBusy(false); }
  }

  async function deleteItem(id) {
    try {
      await api.delete(`/api/workspace/${kind}/${id}`, headers(token));
      await refresh();
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || "Could not delete the private item.");
    }
  }

  return <div className="fade"><PageHeader eyebrow="PRIVATE TOOLS" title="My notes & drafts" detail="These items are visible only to your signed-in account." onRefresh={refresh} /><ErrorNotice error={error} />
    <div className="mb-4 flex gap-2">{["notes", "drafts"].map((item) => <button key={item} onClick={() => { setKind(item); setEditing(null); setTitle(""); setContent(""); }} className={`rounded-lg px-4 py-2 text-xs capitalize ${kind === item ? "bg-cyan-300/10 text-cyan-200" : "bg-white/[.03] text-slate-400"}`}>{item}</button>)}</div>
    <form onSubmit={createItem} className="panel mb-5 grid gap-3 p-4"><input className="field" placeholder={kind === "notes" ? "Note title" : "Draft title"} value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} /><textarea className="field min-h-24 resize-y" placeholder="Write something private…" value={content} onChange={(event) => setContent(event.target.value)} maxLength={20000} /><div className="flex gap-2"><button disabled={busy} className="btn w-fit"><Plus size={14} /> {editing ? "Update" : "Save"} {kind === "notes" ? "note" : "draft"}</button>{editing && <button type="button" className="btn2" onClick={() => { setEditing(null); setTitle(""); setContent(""); }}>Cancel</button>}</div></form>
    <div className="grid gap-3 md:grid-cols-2">{items.map((item) => <article key={item.id} className="panel p-4"><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-2"><FileText size={15} className="text-cyan-300" /><h3 className="font-semibold text-white">{item.title}</h3></div><div className="flex gap-3"><button aria-label={`Edit ${item.title}`} onClick={() => { setEditing(item.id); setTitle(item.title); setContent(item.content); }} className="text-xs text-cyan-300 hover:text-cyan-100">Edit</button><button aria-label={`Delete ${item.title}`} onClick={() => deleteItem(item.id)} className="text-slate-500 hover:text-rose-300"><Trash2 size={14} /></button></div></div><p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-400">{item.content || "No content yet."}</p><UniversalActionSuite title={item.title} content={item.content} token={token} /></article>)}</div>
    {!items.length && <div className="panel p-8 text-center text-xs text-slate-500">No {kind} saved in this account.</div>}
  </div>;
}

export function WorkAllocation({ token, batches = [], canAllocate = false }) {
  const [tasks, setTasks] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [view, setView] = useState("assigned");
  const [form, setForm] = useState({ title: "", description: "", category: "General Task", task_type: "task", assignee_user_id: "", batch_id: "", target_value: "", due_date: "" });
  const [busy, setBusy] = useState(false);
  const [isAllocationOpen, setIsAllocationOpen] = useState(false);
  const refresh = useCallback(async (nextView = view) => {
    try {
      const { data } = await api.get(`/api/tasks?view=${nextView}`, headers(token));
      setTasks(data);
      setError("");
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || "Could not load work allocation.");
    }
  }, [token, view]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (!canAllocate) {
      setAssignees([]);
      setCategories([]);
      return;
    }
    Promise.all([
      api.get("/api/tasks/assignees", headers(token)),
      api.get("/api/tasks/categories", headers(token)),
    ])
      .then(([assigneeResult, categoryResult]) => {
        setAssignees(assigneeResult.data);
        setCategories(categoryResult.data);
        setForm((current) => ({ ...current, category: categoryResult.data[0] || "General Task" }));
      })
      .catch((requestError) => setError(requestError?.response?.data?.detail || "Could not load allocation options."));
  }, [canAllocate, token]);

  async function createTask(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post("/api/tasks", {
        ...form,
        assignee_user_id: Number(form.assignee_user_id),
        batch_id: form.batch_id ? Number(form.batch_id) : null,
        target_value: form.task_type === "batch_target" ? Number(form.target_value) : null,
        due_date: form.due_date || null,
      }, headers(token));
      setForm({ title: "", description: "", category: categories[0] || "General Task", task_type: "task", assignee_user_id: "", batch_id: "", target_value: "", due_date: "" });
      setIsAllocationOpen(false);
      setView("delegated");
      await refresh("delegated");
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || "Could not allocate this task.");
    } finally { setBusy(false); }
  }
  async function updateTask(task, status) {
    try {
      await api.patch(`/api/tasks/${task.id}`, { status }, headers(token));
      await refresh();
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || "Could not update task status.");
    }
  }
  const taskTypeNames = { task: "Task", batch_target: "Batch target", report_deadline: "Report deadline" };
  const taskStatusNames = { pending: "Pending", in_progress: "In-Progress", completed: "Completed" };
  return <div className="fade"><PageHeader eyebrow="TRAINING OPERATIONS" title={canAllocate ? "Work allocation" : "My assigned tasks"} detail={canAllocate ? "Assign tasks, batch targets, and report deadlines across your eligible team." : "Review and update only tasks assigned to your account."} onRefresh={() => refresh()} />{!isAllocationOpen && <ErrorNotice error={error} />}
    {canAllocate && <div className="mb-5 flex justify-end"><button type="button" className="btn" onClick={() => setIsAllocationOpen(true)}><Plus size={14} /> Allocate Work</button></div>}
    {canAllocate && isAllocationOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="allocation-title" className="panel max-h-[90vh] w-full max-w-3xl overflow-x-hidden overflow-y-auto p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3"><h3 id="allocation-title" className="text-lg font-semibold text-white">Allocate Work</h3><button type="button" aria-label="Close allocation form" className="btn2" onClick={() => setIsAllocationOpen(false)}><X size={15} /></button></div>
        <ErrorNotice error={error} />
        <form onSubmit={createTask} className="grid gap-3 md:grid-cols-2">
      <label className="text-xs text-slate-400">Allocation type<select className="field mt-2" value={form.task_type} onChange={(e) => setForm({ ...form, task_type: e.target.value, target_value: e.target.value === "batch_target" ? form.target_value : "" })}><option value="task">Task</option><option value="batch_target">Batch target assignment</option><option value="report_deadline">Report deadline</option></select></label>
      <label className="text-xs text-slate-400">Suggested task category<select className="field mt-2" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
      <label className="text-xs text-slate-400">Title<input className="field mt-2" placeholder="e.g. Complete weekly assessment review" required maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
      <label className="text-xs text-slate-400">Assign to<select className="field mt-2" required value={form.assignee_user_id} onChange={(e) => setForm({ ...form, assignee_user_id: e.target.value })}><option value="">Select an eligible colleague</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.designation} · {person.department}</option>)}</select></label>
      <label className="text-xs text-slate-400">Link to batch<select className="field mt-2" required={form.task_type === "batch_target"} value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })}><option value="">No batch association</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select></label>
      {form.task_type === "batch_target" && <label className="text-xs text-slate-400">Assigned target headcount<input className="field mt-2" type="number" min="1" required value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })} /><span className="mt-1 block text-[10px] text-slate-500">Tracked on this assignment only; it will not change the batch’s committed target.</span></label>}
      <label className="text-xs text-slate-400">{form.task_type === "report_deadline" ? "Report deadline" : "Due date"}<input className="field mt-2" type="date" required={form.task_type === "report_deadline"} value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></label>
      <label className="text-xs text-slate-400 md:col-span-2">Details<textarea className="field mt-2 min-h-20" placeholder="Add delivery expectations or report requirements" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={4000} /></label>
          <div className="flex gap-2 md:col-span-2"><button className="btn w-fit" disabled={busy}><Plus size={14} /> Allocate</button><button type="button" className="btn2" onClick={() => setIsAllocationOpen(false)}>Cancel</button></div>
        </form>
      </section>
    </div>}
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-2">
        <button type="button" onClick={() => setView("assigned")} className={`rounded-lg px-4 py-2 text-xs ${view === "assigned" ? "bg-cyan-300/10 text-cyan-200" : "bg-white/[.03] text-slate-400"}`}>Assigned to Me</button>
        {canAllocate && <button type="button" onClick={() => setView("delegated")} className={`rounded-lg px-4 py-2 text-xs ${view === "delegated" ? "bg-cyan-300/10 text-cyan-200" : "bg-white/[.03] text-slate-400"}`}>Delegated by Me</button>}
      </div>
      <span className="text-xs text-slate-500">{tasks.length} assignments</span>
    </div>
    <div className="panel divide-y divide-white/[.05]">{tasks.map((task) => <div key={task.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-[220px] flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-sm text-slate-200">{task.title}</b><span className="rounded-full bg-white/[.05] px-2 py-1 text-[9px] text-cyan-200">{task.category || "General Task"}</span><span className="rounded-full bg-white/[.05] px-2 py-1 text-[9px] text-slate-400">{taskTypeNames[task.task_type] || "Task"}</span><span className={`rounded-full px-2 py-1 text-[9px] ${task.status === "completed" ? "bg-emerald-300/10 text-emerald-300" : task.status === "in_progress" ? "bg-amber-300/10 text-amber-300" : "bg-slate-300/10 text-slate-300"}`}>{taskStatusNames[task.status] || "Pending"}</span></div><p className="mt-1 text-xs text-slate-500">{view === "delegated" ? `Assigned to ${task.assignee_name} · ` : `Delegated by ${task.created_by} · `}{task.batch_id ? batches.find((batch) => batch.id === task.batch_id)?.name || "Batch" : "No batch"} · Due {task.due_date || "not set"}</p>{task.target_value && <p className="mt-1 text-xs text-cyan-300">Assigned headcount target: {task.target_value} · Batch target remains unchanged</p>}<p className="mt-1 text-xs text-slate-500">{task.description}</p></div><select aria-label={`Status for ${task.title}`} value={task.status} onChange={(e) => updateTask(task, e.target.value)} className="field w-auto"><option value="pending">Pending</option><option value="in_progress">In-Progress</option><option value="completed">Completed</option></select></div>)}{!tasks.length && <p className="p-8 text-center text-xs text-slate-500">{view === "delegated" ? "You have not delegated any assignments to eligible colleagues." : "No tasks are assigned to your account."}</p>}</div>
  </div>;
}

export function AttendanceRegister({ token }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const refresh = useCallback(async () => {
    try { const result = await api.get(`/api/attendance?attendance_date=${date}`, headers(token)); setRows(result.data); setError(""); }
    catch (requestError) { setError(requestError?.response?.data?.detail || "Could not load attendance."); }
  }, [date, token]);
  useEffect(() => { refresh(); }, [refresh]);
  async function save(row) {
    try {
      const result = await api.post("/api/attendance", { candidate_id: row.candidate_id, batch_id: row.batch_id, attendance_date: date, status: row.status }, headers(token));
      setSaved(`Attendance saved for ${row.candidate_name}.`);
      setRows((current) => current.map((item) => item.candidate_id === row.candidate_id ? { ...item, status: result.data.status } : item));
      setError("");
    } catch (requestError) { setError(requestError?.response?.data?.detail || "Could not save attendance."); }
  }
  return <div className="fade"><PageHeader eyebrow="DAILY TRAINING CONTROL" title="Attendance register" detail="Record daily attendance for candidates in your authorized batches." onRefresh={refresh} /><ErrorNotice error={error} />{saved && <p role="status" className="mb-3 text-xs text-emerald-300">{saved}</p>}<label className="mb-4 block max-w-xs text-xs text-slate-400">Attendance date<input type="date" className="field mt-2" value={date} onChange={(e) => setDate(e.target.value)} /></label>
    <div className="panel overflow-x-auto"><table className="data-table"><thead><tr><th>Candidate</th><th>Batch</th><th>Status</th><th>Save</th></tr></thead><tbody>{rows.map((row) => <tr key={row.candidate_id}><td><b className="text-slate-200">{row.candidate_name}</b><p className="text-[10px] text-slate-500">{row.employee_code}</p></td><td>{row.batch_name}</td><td><select className="field w-auto" aria-label={`Attendance status for ${row.candidate_name}`} value={row.status || ""} onChange={(e) => setRows((current) => current.map((item) => item.candidate_id === row.candidate_id ? { ...item, status: e.target.value } : item))}><option value="">Not marked</option><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="leave">Leave</option></select></td><td><button className="btn2" disabled={!row.status} onClick={() => save(row)}><Check size={13} /> Save</button></td></tr>)}</tbody></table>{!rows.length && <p className="p-8 text-center text-xs text-slate-500">No learners are in your batch scope.</p>}</div>
  </div>;
}

export function AssessmentBook({ token }) {
  const [rows, setRows] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ candidate_id: "", assessment_name: "", assessment_date: new Date().toISOString().slice(0, 10), score: "", max_score: "100" });
  const refresh = useCallback(async () => {
    try {
      const [assessmentResponse, candidateResponse] = await Promise.all([
        api.get("/api/assessments", headers(token)),
        api.get("/api/candidates", headers(token)),
      ]);
      setRows(assessmentResponse.data);
      setCandidates(candidateResponse.data);
      setError("");
    } catch (requestError) { setError(requestError?.response?.data?.detail || "Could not load assessment records."); }
  }, [token]);
  useEffect(() => { refresh(); }, [refresh]);
  async function create(event) {
    event.preventDefault();
    const candidate = candidates.find((item) => item.id === Number(form.candidate_id));
    if (!candidate?.batch_id) { setError("Select a candidate assigned to a batch."); return; }
    try {
      await api.post("/api/assessments", { ...form, candidate_id: candidate.id, batch_id: candidate.batch_id, score: Number(form.score), max_score: Number(form.max_score) }, headers(token));
      setForm((current) => ({ ...current, candidate_id: "", assessment_name: "", score: "" }));
      await refresh();
    } catch (requestError) { setError(requestError?.response?.data?.detail || "Could not save the assessment."); }
  }
  return <div className="fade"><PageHeader eyebrow="LEARNER DEVELOPMENT" title="Assessments" detail="Record scored assessments and review progress in your training scope." onRefresh={refresh} /><ErrorNotice error={error} />
    <form onSubmit={create} className="panel mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5"><select className="field" required value={form.candidate_id} onChange={(e) => setForm({ ...form, candidate_id: e.target.value })}><option value="">Select candidate</option>{candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.employee_code}</option>)}</select><input className="field" required placeholder="Assessment name" maxLength={120} value={form.assessment_name} onChange={(e) => setForm({ ...form, assessment_name: e.target.value })} /><input className="field" required type="date" value={form.assessment_date} onChange={(e) => setForm({ ...form, assessment_date: e.target.value })} /><input className="field" required type="number" min="0" step="0.1" placeholder="Score" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} /><div className="flex gap-2"><input className="field" required type="number" min="0.1" step="0.1" aria-label="Maximum score" value={form.max_score} onChange={(e) => setForm({ ...form, max_score: e.target.value })} /><button className="btn" aria-label="Save assessment"><Plus size={14} /></button></div></form>
    <div className="panel overflow-x-auto"><table className="data-table"><thead><tr><th>Candidate</th><th>Batch</th><th>Assessment</th><th>Date</th><th>Score</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td className="text-slate-200">{row.candidate_name}</td><td>{row.batch_name}</td><td>{row.assessment_name}</td><td>{row.assessment_date}</td><td>{row.score}/{row.max_score}</td></tr>)}</tbody></table>{!rows.length && <p className="p-8 text-center text-xs text-slate-500">No assessments recorded yet.</p>}</div>
  </div>;
}

export function AccessRequests({ token }) {
  const [requests, setRequests] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const [requestResponse, trainerResponse] = await Promise.all([
        api.get("/api/auth/access-requests", headers(token)),
        api.get("/api/trainers", headers(token)),
      ]);
      setRequests(requestResponse.data);
      setTrainers(trainerResponse.data);
      setError("");
    } catch (requestError) { setError(requestError?.response?.data?.detail || "Could not load access requests."); }
  }, [token]);
  useEffect(() => { refresh(); }, [refresh]);
  async function decide(request, decision) {
    const trainerRequired = ["Lead Trainer", "Sr. Trainer", "Trainer"].includes(request.designation);
    const trainerId = assignments[request.id];
    if (decision === "approve" && trainerRequired && !trainerId) {
      setError("Select a trainer record for each trainer account before approval.");
      return;
    }
    try {
      await api.post(`/api/auth/access-requests/${request.id}/${decision}`, trainerId ? { trainer_id: Number(trainerId) } : {}, headers(token));
      await refresh();
    } catch (requestError) { setError(requestError?.response?.data?.detail || `Could not ${decision} this request.`); }
  }
  return <div className="fade"><PageHeader eyebrow="ACCESS GOVERNANCE" title="Account approvals" detail="Review requested designations before enabling workspace access." onRefresh={refresh} /><ErrorNotice error={error} />
    <div className="panel divide-y divide-white/[.05]">{requests.map((request) => {
      const trainerRequired = ["Lead Trainer", "Sr. Trainer", "Trainer"].includes(request.designation);
      const availableTrainers = trainers.filter((trainer) => trainer.department === request.department);
      return <div key={request.id} className="flex flex-wrap items-center justify-between gap-4 p-4"><div className="flex items-start gap-3"><span className="rounded-xl bg-[#FF5A36]/10 p-2.5 text-[#FF8A70]"><Users size={16} /></span><div><b className="text-sm text-white">{request.full_name}</b><p className="mt-1 text-xs text-slate-400">{request.email} · {request.designation} · {request.department}</p><p className="mt-1 text-[10px] text-slate-600">Requested {request.created_at ? new Date(request.created_at).toLocaleString() : ""}</p></div></div><div className="flex flex-wrap items-center gap-2">{trainerRequired && <select className="field w-auto" aria-label={`Trainer record for ${request.full_name}`} value={assignments[request.id] || ""} onChange={(e) => setAssignments((current) => ({ ...current, [request.id]: e.target.value }))}><option value="">Assign trainer record</option>{availableTrainers.map((trainer) => <option key={trainer.id} value={trainer.id}>{trainer.name}</option>)}</select>}<button className="btn2" onClick={() => decide(request, "reject")}>Reject</button><button className="btn" onClick={() => decide(request, "approve")}><Check size={14} /> Approve</button></div></div>;
    })}{!requests.length && <p className="p-8 text-center text-xs text-slate-500">No pending account requests.</p>}</div>
  </div>;
}

export function QualityAudits({ token, batches = [] }) {
  const { items: audits, error, setError, refresh } = useResource("/api/quality-audits", token);
  const [form, setForm] = useState({ batch_id: "", audit_date: new Date().toISOString().slice(0, 10), score: "", findings: "", action_required: false });
  async function create(event) {
    event.preventDefault();
    try {
      await api.post("/api/quality-audits", { ...form, batch_id: Number(form.batch_id), score: Number(form.score) }, headers(token));
      setForm((current) => ({ ...current, score: "", findings: "", action_required: false }));
      await refresh();
    } catch (requestError) { setError(requestError?.response?.data?.detail || "Could not record this audit."); }
  }
  return <div className="fade"><PageHeader eyebrow="QUALITY GOVERNANCE" title="Quality audits" detail="Capture audit findings against visible training batches." onRefresh={refresh} /><ErrorNotice error={error} />
    <form onSubmit={create} className="panel mb-5 grid gap-3 p-4 sm:grid-cols-2"><select className="field" required value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })}><option value="">Select batch</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select><input className="field" required type="date" value={form.audit_date} onChange={(e) => setForm({ ...form, audit_date: e.target.value })} /><label className="text-xs text-slate-400">Audit score (0–100)<input className="field mt-1.5" required type="number" min="0" max="100" step="0.1" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} /></label><label className="flex items-center gap-2 text-xs text-slate-400"><input type="checkbox" checked={form.action_required} onChange={(e) => setForm({ ...form, action_required: e.target.checked })} /> Follow-up action required</label><textarea className="field min-h-20 sm:col-span-2" placeholder="Findings and corrective actions" value={form.findings} onChange={(e) => setForm({ ...form, findings: e.target.value })} maxLength={4000} /><button className="btn w-fit"><ShieldCheck size={14} /> Record audit</button></form>
    <div className="panel divide-y divide-white/[.05]">{audits.map((audit) => <div key={audit.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><b className="text-sm text-slate-200">{audit.batch_name}</b><p className="mt-1 text-xs text-slate-500">{audit.audit_date} · Auditor: {audit.auditor}</p><p className="mt-2 text-xs text-slate-400">{audit.findings || "No findings added."}</p></div><span className={`rounded-full px-3 py-1 text-xs ${audit.action_required ? "bg-amber-300/10 text-amber-200" : "bg-emerald-300/10 text-emerald-200"}`}>{audit.score}% · {audit.action_required ? "Follow-up" : "Complete"}</span></div>)}{!audits.length && <p className="p-8 text-center text-xs text-slate-500">No quality audits recorded in this scope.</p>}</div>
  </div>;
}

export function VerticalTargets({ token }) {
  const { items, error, refresh } = useResource("/api/vertical-targets", token);
  return <div className="fade"><PageHeader eyebrow="VERTICAL PERFORMANCE" title="Vertical targets" detail="Operational targets aggregated from batches in your authorized scope." onRefresh={refresh} /><ErrorNotice error={error} /><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map((vertical) => <article key={vertical.department} className="panel p-5"><div className="flex items-center gap-2 text-cyan-300"><ClipboardCheck size={16} /><span className="text-xs font-semibold">{vertical.department}</span></div><p className="mt-5 text-3xl font-semibold text-white">{vertical.achieved_headcount}<span className="text-base text-slate-500"> / {vertical.target_headcount}</span></p><p className="mt-1 text-xs text-slate-500">Learners / target learners · {vertical.batch_count} batches</p><p className="mt-3 text-xs text-slate-400">Target pass rate: {vertical.target_pass_rate}%</p></article>)}</div>{!items.length && <div className="panel p-8 text-center text-xs text-slate-500">No batch target data is available in this scope.</div>}</div>;
}

export function AttritionAvailability() {
  return <div className="fade"><PageHeader eyebrow="TOP LEADERSHIP ANALYTICS" title="Attrition & retention" detail="Company-wide workforce movement insights." /><div className="panel p-6"><div className="flex items-start gap-3"><span className="rounded-xl bg-amber-300/10 p-3 text-amber-200"><AlertCircle size={18} /></span><div><h3 className="font-semibold text-white">Metric not available yet</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Historical employee exit and retention events are not collected by this demo, so no attrition rate is shown. Connect an HRIS or add approved workforce movement records to enable this report.</p></div></div></div></div>;
}
