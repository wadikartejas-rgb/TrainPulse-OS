import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, LifeBuoy, LoaderCircle, Plus, RefreshCw, Send, X } from "lucide-react";
import { createSupportTicket, getSupportTickets, updateSupportTicket } from "../services/api";

const CATEGORIES = ["Bug/Lacking", "New Tool Request", "Access Issue", "Feature Suggestion"];
const PRIORITIES = ["Low", "Medium", "High"];
const STATUSES = ["Open", "In Progress", "Resolved"];
const STATUS_STYLES = {
  Open: "border-blue-200 bg-blue-50 text-blue-700",
  "In Progress": "border-teal-200 bg-teal-50 text-teal-800",
  Resolved: "border-emerald-200 bg-emerald-50 text-emerald-700",
};
const PRIORITY_STYLES = {
  Low: "bg-slate-100 text-slate-600",
  Medium: "bg-blue-50 text-blue-700",
  High: "bg-amber-50 text-amber-800",
};

function requestErrorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently updated" : date.toLocaleString();
}

function TicketCard({ ticket, isAdmin, onUpdate }) {
  const [status, setStatus] = useState(ticket.status);
  const [resolutionNotes, setResolutionNotes] = useState(ticket.resolution_notes || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStatus(ticket.status);
    setResolutionNotes(ticket.resolution_notes || "");
  }, [ticket.status, ticket.resolution_notes]);

  async function saveResolution(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onUpdate(ticket.id, { status, resolution_notes: resolutionNotes });
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="panel bento-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#0F766E]">{ticket.ticket_code}</span>
            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${STATUS_STYLES[ticket.status] || STATUS_STYLES.Open}`}>{ticket.status}</span>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${PRIORITY_STYLES[ticket.priority] || PRIORITY_STYLES.Low}`}>{ticket.priority} priority</span>
          </div>
          <p className="mt-2 text-[11px] font-medium text-slate-500">{ticket.category} · Submitted {formatDate(ticket.created_at)}</p>
        </div>
        {isAdmin && <span className="max-w-full break-words rounded-lg bg-slate-100 px-2.5 py-1.5 text-[10px] font-medium text-slate-600">{ticket.user_name} · {ticket.designation}</span>}
      </div>
      <p className="mt-3 break-words whitespace-pre-wrap text-sm leading-6 text-slate-700">{ticket.description}</p>

      {ticket.resolution_notes && !isAdmin && (
        <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Support update</p>
          <p className="mt-1 break-words whitespace-pre-wrap text-xs leading-5 text-emerald-900">{ticket.resolution_notes}</p>
        </div>
      )}

      {isAdmin && (
        <form onSubmit={saveResolution} className="mt-4 grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-[160px_1fr_auto] md:items-end">
          <label className="text-[10px] font-semibold text-slate-600">
            Ticket status
            <select className="field mt-1.5" value={status} onChange={(event) => setStatus(event.target.value)}>
              {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-[10px] font-semibold text-slate-600">
            Resolution notes
            <textarea rows={2} className="field mt-1.5 resize-y" value={resolutionNotes} maxLength={4000} onChange={(event) => setResolutionNotes(event.target.value)} placeholder="Share an update with the requester" />
          </label>
          <button type="submit" className="btn h-[38px] px-3" disabled={saving}>
            {saving ? <LoaderCircle size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
            Save update
          </button>
        </form>
      )}
    </article>
  );
}

export default function SupportCenter({ open, onClose, token, principal }) {
  const isAdmin = principal?.role === "CEO" || principal?.role === "VP" || principal?.is_admin === true;
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ category: CATEGORIES[0], priority: "Medium", description: "" });

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      setTickets(await getSupportTickets(token));
      setError("");
    } catch (requestError) {
      setError(requestErrorMessage(requestError, "Could not load support tickets."));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!open) return undefined;
    refresh();
    const timer = window.setInterval(() => refresh(true), 30000);
    return () => window.clearInterval(timer);
  }, [open, refresh]);

  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  async function submitTicket(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const ticket = await createSupportTicket({
        ...form,
        description: form.description.trim(),
      }, token);
      setTickets((current) => [ticket, ...current.filter((item) => item.id !== ticket.id)]);
      setForm({ category: CATEGORIES[0], priority: "Medium", description: "" });
      setNotice(`Ticket ${ticket.ticket_code} was submitted.`);
      await refresh(true);
    } catch (requestError) {
      setError(requestErrorMessage(requestError, "Could not submit your support ticket."));
    } finally {
      setSubmitting(false);
    }
  }

  async function saveTicket(ticketId, updates) {
    setError("");
    setNotice("");
    try {
      await updateSupportTicket(ticketId, updates, token);
      await refresh(true);
      setNotice("Ticket update saved.");
    } catch (requestError) {
      setError(requestErrorMessage(requestError, "Could not update this support ticket."));
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <button aria-label="Close Help & Support" className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-labelledby="support-center-title" className="relative flex h-full w-full max-w-3xl flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl">
        <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <span className="rounded-xl bg-teal-50 p-2.5 text-[#0F766E]"><LifeBuoy size={19} /></span>
            <div>
              <h2 id="support-center-title" className="text-base font-bold text-slate-900">Help &amp; Support</h2>
              <p className="mt-0.5 break-words text-[11px] text-slate-500">{isAdmin ? "Organization-wide resolution queue" : "Raise a request and track your ticket status"}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button type="button" onClick={() => refresh()} disabled={loading} className="btn2 !p-2" aria-label="Refresh support tickets" title="Refresh tickets">
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Close Help & Support"><X size={18} /></button>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto bg-slate-50/70 p-4 sm:p-7">
          <form onSubmit={submitTicket} className="panel grid min-w-0 gap-3 p-4 md:grid-cols-[1fr_150px] sm:p-5">
            <div className="md:col-span-2">
              <h3 className="text-sm font-bold text-slate-900">Raise a new ticket</h3>
              <p className="mt-1 text-xs text-slate-500">The support team will review your request and post status updates here.</p>
            </div>
            <label className="text-[10px] font-semibold text-slate-600">
              Category
              <select className="field mt-1.5" value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>
                {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="text-[10px] font-semibold text-slate-600">
              Priority
              <select className="field mt-1.5" value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}>
                {PRIORITIES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="text-[10px] font-semibold text-slate-600 md:col-span-2">
              Describe the issue or request
              <textarea required minLength={1} maxLength={5000} rows={3} className="field mt-1.5 min-w-0 resize-y" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Include the page, action, or tool involved and what you expected to happen." />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
              <span className="min-w-0 break-words text-[10px] text-slate-500">Submitted as {principal?.display_name} · {principal?.role}</span>
              <button type="submit" className="btn" disabled={submitting || !form.description.trim()}>
                {submitting ? <LoaderCircle size={14} className="animate-spin" /> : <><Plus size={14} /><Send size={13} /> Submit ticket</>}
              </button>
            </div>
          </form>

          {(error || notice) && (
            <div role={error ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
              {error ? <AlertCircle size={15} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={15} className="mt-0.5 shrink-0" />}
              <span>{error || notice}</span>
            </div>
          )}

          <div>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{isAdmin ? "Incoming tickets" : "Your tickets"}</h3>
                <p className="mt-1 text-[11px] text-slate-500">{isAdmin ? "Review requests across the organization." : "Status refreshes automatically every 30 seconds."}</p>
              </div>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600">{tickets.length} {tickets.length === 1 ? "ticket" : "tickets"}</span>
            </div>
            <div className="space-y-3">
              {tickets.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} isAdmin={isAdmin} onUpdate={saveTicket} />)}
              {!loading && tickets.length === 0 && (
                <div className="panel flex flex-col items-center p-8 text-center">
                  <LifeBuoy size={22} className="text-teal-700" />
                  <p className="mt-3 text-sm font-semibold text-slate-800">No tickets yet</p>
                  <p className="mt-1 text-xs text-slate-500">Submitted requests and their latest updates will appear here.</p>
                </div>
              )}
              {loading && tickets.length === 0 && <div className="panel flex items-center justify-center gap-2 p-8 text-xs text-slate-500"><LoaderCircle size={15} className="animate-spin" /> Loading tickets…</div>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
