import React, { useMemo, useState } from "react";
import UniversalActionSuite from "./UniversalActionSuite";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bold,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileSpreadsheet,
  Filter,
  Link2,
  Mail,
  Palette,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Video,
  Wrench,
  X,
} from "lucide-react";

const providers = [
  {
    id: "outlook",
    name: "Outlook",
    desc: "Email & calendar",
    icon: Mail,
    color: "#0078D4",
    url: "https://outlook.office.com",
    action: "Compose email",
    note: "Microsoft OAuth and tenant permissions are required for live mailbox access.",
  },
  {
    id: "teams",
    name: "Microsoft Teams",
    desc: "Meetings & collaboration",
    icon: Video,
    color: "#6264A7",
    url: "https://teams.microsoft.com",
    action: "Schedule meeting",
    note: "Live meeting creation requires Microsoft Graph permissions.",
  },
  {
    id: "canva",
    name: "Canva",
    desc: "Training presentations",
    icon: Palette,
    color: "#00C4CC",
    url: "https://www.canva.com",
    action: "View presentation",
    note: "Canva embedding and export depend on app/API permissions.",
  },
  {
    id: "excel",
    name: "Excel Reports",
    desc: "Training workbooks",
    icon: FileSpreadsheet,
    color: "#217346",
    action: "Create report",
    note: "Generate downloadable reports from the AI Report Studio.",
  },
];

const reportRows = [
  ["Customer Service Essentials", "Cohort 24-B", "32", "94%", "On track"],
  ["Advanced Claims Processing", "Cohort 24-C", "28", "88%", "On track"],
  ["Quality & Compliance", "Cohort 25-A", "35", "76%", "Review"],
  ["Communication Skills", "Cohort 25-B", "30", "91%", "On track"],
];

function ConnectedBadge() {
  return (
    <span
      title="Demo connector active. Live provider authentication is not configured."
      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/15 bg-emerald-300/[.07] px-2.5 py-1 text-[10px] font-medium text-emerald-300"
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-40" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
      </span>
      Connected
    </span>
  );
}

function ToolPreview({ tool, onNavigate, token }) {
  const [message, setMessage] = useState("");
  const [slide, setSlide] = useState(0);
  const [search, setSearch] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("Weekly trainer sync");
  const [email, setEmail] = useState({ to: "", subject: "", body: "" });
  const Icon = tool.icon;

  const filteredRows = useMemo(
    () => reportRows.filter((row) => row.join(" ").toLowerCase().includes(search.toLowerCase())),
    [search],
  );
  const slideContent = [
    ["The customer experience", "Build trust through clear communication, empathy, and a consistent commitment to quality."],
    ["Listen with intent", "Ask thoughtful questions, stay present, and make every customer feel heard."],
    ["Turn insight into action", "Use what you learn to resolve issues and create a better customer journey."],
  ][slide];
  const previewContent = tool.id === "outlook"
    ? `To: ${email.to || "(not set)"}\nSubject: ${email.subject || "(not set)"}\n\n${email.body || "No message content yet."}`
    : tool.id === "teams"
      ? `Meeting: ${meetingTitle}\n\nUpcoming sessions:\nTrainer sync — Today, 6 attendees\nCohort 24-B check-in — Today, 32 attendees\nQuality workshop — Tomorrow, 18 attendees`
      : tool.id === "canva"
        ? `Customer care essentials · Slide ${slide + 1} of 3\n${slideContent[0]}\n${slideContent[1]}`
        : tool.id === "excel"
          ? `Training performance worksheet\n\n${filteredRows.map((row) => row.join(" | ")).join("\n") || "No matching rows."}`
          : `${tool.name}\n${tool.desc || "Custom workspace tool"}\n${tool.url || ""}`;

  function showMessage(text) {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 3200);
  }

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.06] bg-white/[.015] px-5 py-4">
        <div className="flex items-center gap-3">
          <div
            className="rounded-xl border p-2.5"
            style={{ color: tool.color, borderColor: `${tool.color}35`, backgroundColor: `${tool.color}12` }}
          >
            <Icon size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-white">{tool.name}</h3>
              <span className="rounded-md border border-white/[.08] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-slate-500">
                Workspace preview
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">{tool.desc}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-[10px] text-slate-500 sm:inline">Demo environment</span>
          <ConnectedBadge />
        </div>
      </div>

      <div className="min-h-[350px] p-4 sm:p-6">
        {tool.id === "outlook" && (
          <div className="mx-auto max-w-3xl overflow-hidden rounded-xl border border-white/[.08] bg-[#0b1422] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[.07] px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <Mail size={14} className="text-blue-400" /> New message
              </div>
              <button onClick={() => showMessage("Composer minimized")} aria-label="Minimize composer" className="text-slate-500 hover:text-white">
                <ChevronDown size={15} />
              </button>
            </div>
            <div className="flex items-center gap-3 border-b border-white/[.06] px-4 py-3">
              <span className="w-14 text-[11px] text-slate-500">To</span>
              <input
                className="w-full bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600"
                placeholder="Add recipients"
                value={email.to}
                onChange={(event) => setEmail({ ...email, to: event.target.value })}
              />
              <button className="text-[10px] text-blue-300 hover:text-blue-200">Cc Bcc</button>
            </div>
            <div className="flex items-center gap-3 border-b border-white/[.06] px-4 py-3">
              <span className="w-14 text-[11px] text-slate-500">Subject</span>
              <input
                className="w-full bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600"
                placeholder="Add a subject"
                value={email.subject}
                onChange={(event) => setEmail({ ...email, subject: event.target.value })}
              />
            </div>
            <textarea
              aria-label="Email body"
              className="min-h-40 w-full resize-y bg-transparent px-4 py-4 text-xs leading-6 text-slate-300 outline-none placeholder:text-slate-600"
              placeholder="Write your message..."
              value={email.body}
              onChange={(event) => setEmail({ ...email, body: event.target.value })}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.06] px-4 py-3">
              <div className="flex items-center gap-1">
                <button aria-label="Attach file" onClick={() => showMessage("File attachments are not enabled in the demo")} className="rounded-lg p-2 text-slate-500 hover:bg-white/[.05] hover:text-slate-200"><Paperclip size={14} /></button>
                <button aria-label="Insert link" onClick={() => setEmail({ ...email, body: `${email.body}${email.body ? "\n" : ""}https://` })} className="rounded-lg p-2 text-slate-500 hover:bg-white/[.05] hover:text-slate-200"><Link2 size={14} /></button>
                <button aria-label="Format text" onClick={() => setEmail({ ...email, body: `${email.body}${email.body ? " " : ""}**bold text**` })} className="rounded-lg p-2 text-slate-500 hover:bg-white/[.05] hover:text-slate-200"><Bold size={14} /></button>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => showMessage("Draft saved in this demo")} className="text-[11px] text-slate-400 hover:text-white">Save draft</button>
                <button onClick={() => showMessage("Demo only — message was not sent")} className="btn !px-3 !py-2"><Send size={13} /> Send</button>
              </div>
            </div>
          </div>
        )}

        {tool.id === "teams" && (
          <div className="mx-auto grid max-w-4xl gap-5 lg:grid-cols-[1fr_.85fr]">
            <div className="rounded-xl border border-white/[.08] bg-[#0b1422] p-5">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-violet-300">New Teams meeting</p>
                  <h4 className="mt-1 text-base font-semibold text-white">Schedule a session</h4>
                </div>
                <div className="rounded-xl bg-violet-400/10 p-2.5 text-violet-300"><CalendarDays size={18} /></div>
              </div>
              <label className="mb-4 block text-[11px] text-slate-400">
                Meeting title
                <input value={meetingTitle} onChange={(event) => setMeetingTitle(event.target.value)} className="field mt-2" />
              </label>
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <label className="text-[11px] text-slate-400">Date<input type="date" defaultValue="2026-12-10" className="field mt-2" /></label>
                <label className="text-[11px] text-slate-400">Time<input type="time" defaultValue="10:30" className="field mt-2" /></label>
              </div>
              <label className="mb-5 block text-[11px] text-slate-400">
                Invite attendees
                <input placeholder="name@company.com, ..." className="field mt-2" />
              </label>
              <button onClick={() => showMessage("Demo only — meeting was not created")} className="btn"><CalendarDays size={14} /> Schedule meeting</button>
            </div>
            <div className="rounded-xl border border-white/[.08] bg-[#0b1422] p-5">
              <div className="mb-5 flex items-center gap-2 text-xs font-semibold text-slate-200"><Clock3 size={15} className="text-violet-300" /> Upcoming sessions</div>
              {[
                ["10:30 AM", "Trainer sync", "Today · 6 attendees"],
                ["1:00 PM", "Cohort 24-B check-in", "Today · 32 attendees"],
                ["9:00 AM", "Quality workshop", "Tomorrow · 18 attendees"],
              ].map(([time, title, detail]) => (
                <div key={title} className="flex gap-3 border-t border-white/[.06] py-4 first:border-0 first:pt-0">
                  <span className="mt-0.5 w-16 shrink-0 text-[10px] font-medium text-violet-300">{time}</span>
                  <div><p className="text-xs font-medium text-slate-200">{title}</p><p className="mt-1 text-[10px] text-slate-500">{detail}</p></div>
                </div>
              ))}
              <button onClick={() => showMessage("Calendar refreshed")} className="mt-2 text-[10px] text-slate-500 hover:text-violet-300">Refresh calendar</button>
            </div>
          </div>
        )}

        {tool.id === "canva" && (
          <div className="mx-auto max-w-4xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-[10px] uppercase tracking-[.16em] text-[#0F766E]">Presentation · 4:3</p><h4 className="mt-1 text-sm font-semibold text-white">Customer care essentials</h4></div>
              <div className="flex items-center gap-2">
                <button aria-label="Previous slide" onClick={() => setSlide((slide + 2) % 3)} className="btn2 !p-2"><ArrowLeft size={14} /></button>
                <span className="min-w-12 text-center text-[10px] text-slate-400">{slide + 1} / 3</span>
                <button aria-label="Next slide" onClick={() => setSlide((slide + 1) % 3)} className="btn2 !p-2"><ArrowRight size={14} /></button>
              </div>
            </div>
            <div className={`workspace-slide flex aspect-[16/7] flex-col justify-between overflow-hidden rounded-xl border border-white/[.08] p-6 sm:p-10 ${slide === 1 ? "bg-gradient-to-br from-[#112b35] via-[#174349] to-[#0e2330]" : slide === 2 ? "bg-gradient-to-br from-[#2a2149] via-[#443172] to-[#1e1a3b]" : "bg-gradient-to-br from-[#112a3c] via-[#155067] to-[#142536]"}`}>
              <div className="flex items-center justify-between text-[9px] uppercase tracking-[.22em] text-white/55"><span>TrainPulse OS Academy</span><span>Learning series · 2026</span></div>
              <div className="max-w-lg">
                <p className="mb-3 text-[10px] font-semibold uppercase tracking-[.2em] text-teal-200">{["The customer experience", "Listen with intent", "Turn insight into action"][slide]}</p>
                <h5 className="text-2xl font-semibold leading-tight text-white sm:text-4xl">{["Every interaction is an opportunity.", "Great service starts with understanding.", "Make every next step count."][slide]}</h5>
                <p className="mt-3 max-w-md text-xs leading-5 text-white/65">{["Build trust through clear communication, empathy, and a consistent commitment to quality.", "Ask thoughtful questions, stay present, and make every customer feel heard.", "Use what you learn to resolve issues and create a better customer journey."][slide]}</p>
              </div>
              <div className="flex items-center justify-between text-[9px] text-white/45"><span>TRAINING · CUSTOMER SERVICE</span><span>0{slide + 1}</span></div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[10px] text-slate-500">Preview only · edits are not saved</span>
              <button onClick={() => showMessage("Demo only — Canva export is not connected")} className="btn2 !py-2"><ArrowDownToLine size={13} /> Export</button>
            </div>
          </div>
        )}

        {tool.id === "excel" && (
          <div className="overflow-hidden rounded-xl border border-white/[.08] bg-[#0b1422]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] px-4 py-3">
              <div className="flex items-center gap-2"><FileSpreadsheet size={16} className="text-emerald-400" /><span className="text-xs font-semibold text-slate-200">Training performance.xlsx</span><span className="rounded bg-emerald-400/10 px-1.5 py-0.5 text-[9px] text-emerald-300">LIVE PREVIEW</span></div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 rounded-lg border border-white/[.08] bg-white/[.025] px-2.5 py-1.5"><Search size={12} className="text-slate-500" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find in sheet" className="w-24 bg-transparent text-[10px] text-slate-300 outline-none placeholder:text-slate-600" /></label>
                <button onClick={() => showMessage("Data refreshed")} aria-label="Refresh data" className="btn2 !p-2"><Filter size={13} /></button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[610px] text-left text-[11px]">
                <thead><tr className="bg-white/[.025] text-[9px] uppercase tracking-wider text-slate-500"><th className="w-10 px-3 py-3 font-medium">#</th><th className="px-3 py-3 font-medium">Training program</th><th className="px-3 py-3 font-medium">Cohort</th><th className="px-3 py-3 font-medium">Learners</th><th className="px-3 py-3 font-medium">Completion</th><th className="px-3 py-3 font-medium">Status</th></tr></thead>
                <tbody>{filteredRows.map((row, index) => <tr key={row[0]} className="border-t border-white/[.05] text-slate-300 hover:bg-white/[.025]"><td className="px-3 py-3 text-slate-600">{index + 1}</td><td className="px-3 py-3 font-medium">{row[0]}</td><td className="px-3 py-3 text-slate-400">{row[1]}</td><td className="px-3 py-3">{row[2]}</td><td className="px-3 py-3"><span className="flex items-center gap-2">{row[3]}<span className="h-1 w-12 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-emerald-400" style={{ width: row[3] }} /></span></span></td><td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[9px] ${row[4] === "Review" ? "bg-amber-300/10 text-amber-300" : "bg-emerald-300/10 text-emerald-300"}`}>{row[4]}</span></td></tr>)}</tbody>
              </table>
              {filteredRows.length === 0 && <p className="px-4 py-8 text-center text-xs text-slate-500">No matching programs.</p>}
            </div>
            <div className="flex items-center justify-between border-t border-white/[.06] px-4 py-3 text-[10px] text-slate-500"><span>Showing {filteredRows.length} of {reportRows.length} programs</span><button onClick={() => onNavigate("AI Report Studio")} className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200">Open report studio <ArrowUpRight size={12} /></button></div>
          </div>
        )}

        {tool.id.startsWith("custom-") && (
          <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-white/[.1] bg-[#0b1422] p-6 text-center">
            <div className="rounded-2xl border border-white/[.08] bg-white/[.03] p-4 text-slate-300"><Wrench size={24} /></div>
            <h4 className="mt-4 text-base font-semibold text-white">{tool.name} is ready to launch</h4>
            <p className="mt-2 max-w-md text-xs leading-5 text-slate-400">{tool.desc || "Your custom workspace tool"} External providers may block embedded previews, so this tool opens in a separate tab.</p>
            {tool.url && <a href={tool.url} target="_blank" rel="noreferrer" className="btn mt-5">Open {tool.name} <ArrowUpRight size={14} /></a>}
          </div>
        )}
      </div>
      <div className="px-4 pb-4 sm:px-6">
        <UniversalActionSuite title={`${tool.name} workspace document`} content={previewContent} token={token} />
      </div>

      {message && <div role="status" className="flex items-center gap-2 border-t border-white/[.06] bg-white/[.025] px-5 py-3 text-[11px] text-slate-300"><CheckCircle2 size={14} className="text-emerald-300" />{message}</div>}
      <div className="flex items-start gap-2 border-t border-amber-300/[.08] bg-amber-300/[.025] px-5 py-3 text-[10px] leading-4 text-slate-500">
        <ShieldAlert size={13} className="mt-0.5 shrink-0 text-amber-300/70" />
        <span>Workspace interactions are previews. External provider actions require live OAuth/API configuration.</span>
      </div>
    </section>
  );
}

export default function Workspace({ integrations = [], navigate, token }) {
  const [active, setActive] = useState("outlook");
  const [customTools, setCustomTools] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: "", url: "", desc: "" });
  const tools = [...providers, ...customTools];
  const selected = tools.find((tool) => tool.id === active) || providers[0];

  function addCustomTool(event) {
    event.preventDefault();
    const newTool = {
      id: `custom-${Date.now()}`,
      name: form.name.trim(),
      url: form.url.trim(),
      desc: form.desc.trim() || "Custom workspace tool",
      color: "#0F766E",
      icon: Wrench,
      action: "Open tool",
    };
    setCustomTools((current) => [...current, newTool]);
    setActive(newTool.id);
    setForm({ name: "", url: "", desc: "" });
    setModalOpen(false);
  }

  function selectTool(id) {
    setActive(id);
    document.getElementById("workspace-preview")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function openTool(tool) {
    if (tool.id === "excel") {
      navigate?.("AI Report Studio");
      return;
    }
    if (tool.url) window.open(tool.url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="fade space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">CONNECTED WORKSPACE</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">One-window workspace</h2>
          <p className="mt-1 text-sm text-slate-400">Your training tools, connected in one central command centre.</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-white/[.07] bg-white/[.025] px-3 py-2 text-[10px] text-slate-400">
          <span className="relative flex h-2 w-2"><span className="absolute h-full w-full animate-ping rounded-full bg-emerald-300 opacity-30" /><span className="relative h-2 w-2 rounded-full bg-emerald-300" /></span>
          {tools.length} tools available
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <div><h3 className="text-sm font-semibold text-slate-200">Your integrations</h3><p className="mt-1 text-[11px] text-slate-500">Pick up where you left off or launch a tool.</p></div>
          <span className="text-[10px] text-slate-500">{tools.length} tools</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tools.map((tool) => {
            const Icon = tool.icon;
            const isActive = selected.id === tool.id;
            const connection = integrations.find((item) => item.provider === tool.id);
            return (
              <article
                key={tool.id}
                className={`tool-card rounded-2xl border p-4 ${isActive ? "tool-card-active" : ""}`}
                style={{ "--tool-accent": tool.color }}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    onClick={() => selectTool(tool.id)}
                    aria-pressed={isActive}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <span className="tool-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border" style={{ color: tool.color, borderColor: `${tool.color}35`, backgroundColor: `${tool.color}12` }}>
                      <Icon size={20} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-white">{tool.name}</span>
                      <span className="mt-1 block truncate text-[10px] text-slate-500">{tool.desc}</span>
                    </span>
                  </button>
                  <ConnectedBadge />
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/[.06] pt-3">
                  <span className="text-[10px] text-slate-500">{connection ? "Demo connector" : tool.id === "excel" ? "Report workspace" : "Custom tool"}</span>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => selectTool(tool.id)} className="tool-action">{isActive ? <><Check size={12} /> Active</> : "Preview"}</button>
                    {tool.url ? (
                      <a href={tool.url} target="_blank" rel="noreferrer" className="tool-action" aria-label={`${tool.action} in ${tool.name}`}><ArrowUpRight size={13} /> {tool.action}</a>
                    ) : (
                      <button onClick={() => openTool(tool)} className="tool-action"><Sparkles size={12} /> {tool.action}</button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          <button onClick={() => setModalOpen(true)} className="add-tool-card flex min-h-[124px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[.13] p-4 text-center">
            <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl border border-white/[.1] bg-white/[.025] text-slate-400"><Plus size={18} /></span>
            <span className="text-xs font-semibold text-slate-300">Add Custom Tool</span>
            <span className="mt-1 text-[10px] text-slate-500">Connect your own workspace</span>
          </button>
        </div>
      </section>

      <section id="workspace-preview" className="scroll-mt-6 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="eyebrow">WORKSPACE PREVIEW</p><h3 className="mt-1 text-base font-semibold text-white">Working in {selected.name}</h3></div>
          {selected.url && <a href={selected.url} target="_blank" rel="noreferrer" className="btn2 !py-2">Open provider <ArrowUpRight size={13} /></a>}
        </div>
        <ToolPreview key={selected.id} tool={selected} onNavigate={navigate} token={token} />
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="add-tool-title" className="w-full max-w-md rounded-2xl border border-[#262B38] bg-[#161922] p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between">
              <div><p className="eyebrow">WORKSPACE SETTINGS</p><h3 id="add-tool-title" className="mt-1 text-lg font-semibold text-white">Add a custom tool</h3><p className="mt-1 text-xs text-slate-400">Create a shortcut to a tool your team uses.</p></div>
              <button onClick={() => setModalOpen(false)} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-white/[.05] hover:text-white"><X size={17} /></button>
            </div>
            <form onSubmit={addCustomTool} className="space-y-4">
              <label className="block text-[11px] font-medium text-slate-300">Tool name<input autoFocus required maxLength={60} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Notion" className="field mt-2" /></label>
              <label className="block text-[11px] font-medium text-slate-300">Tool URL<input required type="url" maxLength={2048} value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="https://example.com" className="field mt-2" /></label>
              <label className="block text-[11px] font-medium text-slate-300">Description <span className="font-normal text-slate-600">(optional)</span><input maxLength={100} value={form.desc} onChange={(event) => setForm({ ...form, desc: event.target.value })} placeholder="What your team uses it for" className="field mt-2" /></label>
              <div className="flex justify-end gap-2 border-t border-white/[.06] pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="btn2">Cancel</button>
                <button type="submit" className="btn"><Plus size={14} /> Add tool</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
