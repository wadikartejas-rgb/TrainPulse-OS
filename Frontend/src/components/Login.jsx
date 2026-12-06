import React, { useEffect, useState } from "react";
import { ArrowRight, Building2, CheckCircle2, GraduationCap, ShieldCheck } from "lucide-react";

const TIER_ORDER = ["Top Leadership (C-Suite)", "Department Heads", "Management", "Training Faculty (Delivery)"];
const TIER_STYLE = {
  "Top Leadership (C-Suite)": "text-[#FF8A70] bg-[#FF5A36]/10 border-[#FF5A36]/20",
  "Department Heads": "text-[#FF8A70] bg-[#FF5A36]/10 border-[#FF5A36]/20",
  Management: "text-[#00E5B0] bg-[#00E5B0]/10 border-[#00E5B0]/20",
  "Training Faculty (Delivery)": "text-[#00E5B0] bg-[#00E5B0]/10 border-[#00E5B0]/20",
};

export default function Login({
  roles = [],
  departments = [],
  onLogin,
  onPasswordLogin,
  onSignup,
  pendingRole,
  error,
}) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    designation: "Trainer",
    department: departments[0] || "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!form.department && departments.length) {
      setForm((current) => ({ ...current, department: departments[0] }));
    }
  }, [departments, form.department]);
  const groupedRoles = TIER_ORDER.map((tier) => ({
    tier,
    roles: roles.filter((item) => item.tier === tier),
  })).filter((group) => group.roles.length);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setNotice("");
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setNotice("");
    try {
      if (mode === "signup") {
        const result = await onSignup(form);
        if (result) {
          setNotice(result.message);
          setMode("login");
          setForm((current) => ({ ...current, password: "" }));
        }
      } else {
        await onPasswordLogin({ email: form.email, password: form.password });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0F1117] text-slate-200">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#FF5A36]/[.09] blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 right-0 h-[540px] w-[540px] rounded-full bg-[#00E5B0]/[.07] blur-[130px]" />
      <div className="relative mx-auto grid min-h-screen max-w-[1440px] gap-8 px-5 py-8 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:px-10">
        <section className="flex flex-col justify-between lg:min-h-[690px]">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-gradient-to-br from-[#FF5A36] to-[#00E5B0] p-3 text-[#0F1117] shadow-lg shadow-black/20"><GraduationCap size={24} /></div>
            <div><p className="text-base font-bold tracking-tight text-white">TrainPulse <span className="text-[#FF8A70]">OS</span></p><p className="max-w-[230px] text-[8px] font-bold leading-3 tracking-[.14em] text-slate-500">UNIFIED BPO TRAINING &amp; OPS INTELLIGENCE</p></div>
          </div>
          <div className="py-9 lg:py-0">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/15 bg-cyan-300/[.05] px-3 py-1.5 text-[10px] font-semibold tracking-[.14em] text-cyan-200">
              <ShieldCheck size={13} /> CORPORATE ACCESS PORTAL
            </div>
            <h1 className="max-w-xl text-4xl font-semibold leading-[1.12] tracking-tight text-white sm:text-5xl">
              One team.<br />              <span className="bg-gradient-to-r from-[#FF5A36] to-[#00E5B0] bg-clip-text text-transparent">Every level in sync.</span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-slate-400">
              A role-aware workspace for training operations, people handover, team performance and executive visibility.
            </p>
            <div className="mt-8 grid max-w-lg grid-cols-1 gap-3 md:grid-cols-2">
              {[["4", "Hierarchy tiers"], ["11", "Demo roles"], ["Scoped", "Team visibility"], ["One", "Connected workspace"]].map(([value, label]) => (
                <div key={label} className="rounded-xl border border-white/[.07] bg-white/[.025] p-4">
                  <p className="text-lg font-semibold text-white">{value}</p><p className="mt-1 text-[10px] text-slate-500">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="hidden items-center gap-2 text-[10px] text-slate-600 lg:flex"><CheckCircle2 size={13} className="text-emerald-400" /> Secure demo session · Role permissions enforced by the API</div>
        </section>

        <section className="rounded-3xl border border-[#262B38] bg-[#161922]/95 p-5 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-7">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[.2em] text-[#FF8A70]">CORPORATE ACCESS · TRAINPULSE OS</p>
              <p className="mt-1 text-[9px] tracking-wide text-slate-500">Unified BPO Training &amp; Ops Intelligence</p>
              <h2 className="mt-2 text-xl font-semibold text-white">{mode === "signup" ? "Request an account" : mode === "demo" ? "Quick demo role switcher" : "Sign in to your workspace"}</h2>
              <p className="mt-1 text-xs text-slate-500">{mode === "demo" ? "One-click demo sessions for recruiter and portfolio review." : "Sign in securely or request a designation-specific workspace."}</p>
            </div>
            <span className="rounded-full border border-cyan-300/15 bg-cyan-300/[.05] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-cyan-200">JWT protected</span>
          </div>

          {error && <div role="alert" className="mb-4 rounded-xl border border-rose-300/20 bg-rose-300/[.06] px-3 py-2.5 text-xs text-rose-200">{error}</div>}
          {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-300/20 bg-emerald-300/[.06] px-3 py-2.5 text-xs text-emerald-200">{notice}</div>}
          {!roles.length && !error && <div className="mb-4 rounded-xl border border-white/[.07] bg-white/[.025] p-4 text-xs text-slate-400">Connecting to the access service…</div>}
          <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl border border-[#262B38] bg-[#0F1117] p-1">
            {[["login", "Sign in"], ["signup", "Sign up"], ["demo", "Demo roles"]].map(([value, label]) => (
              <button key={value} type="button" onClick={() => { setMode(value); setNotice(""); setForm((current) => ({ ...current, password: "" })); }} className={`rounded-lg px-2 py-2 text-[11px] font-medium transition ${mode === value ? "bg-[#FF5A36]/15 text-[#FF8A70]" : "text-slate-500 hover:text-slate-200"}`}>{label}</button>
            ))}
          </div>
          {(mode === "login" || mode === "signup") && (
            <form onSubmit={submit} className="space-y-3">
              {mode === "signup" && <label className="block text-[10px] text-slate-400">Full name<input required minLength={2} maxLength={120} name="full_name" value={form.full_name} onChange={update} className="field mt-1.5" autoComplete="name" /></label>}
              <label className="block text-[10px] text-slate-400">Work email<input required type="email" name="email" value={form.email} onChange={update} className="field mt-1.5" autoComplete="email" /></label>
              <label className="block text-[10px] text-slate-400">Password<input required type="password" minLength={mode === "signup" ? 10 : 1} maxLength={128} name="password" value={form.password} onChange={update} className="field mt-1.5" autoComplete={mode === "signup" ? "new-password" : "current-password"} /></label>
              {mode === "signup" && <div className="grid gap-3 md:grid-cols-2">
                <label className="block text-[10px] text-slate-400">Designation<select name="designation" value={form.designation} onChange={update} className="field mt-1.5">{roles.map((item) => <option key={item.role} value={item.role}>{item.role}</option>)}</select></label>
                <label className="block text-[10px] text-slate-400">Department<select name="department" value={form.department} onChange={update} className="field mt-1.5">{departments.map((department) => <option key={department} value={department}>{department}</option>)}</select></label>
              </div>}
              {mode === "signup" && <p className="text-[10px] leading-4 text-slate-500">New accounts remain pending until Top Leadership (CEO/VP) reviews and approves the requested designation.</p>}
              <button disabled={submitting} className="btn w-full justify-center disabled:opacity-50">{submitting ? "Please wait…" : mode === "signup" ? "Request access" : "Sign in"} <ArrowRight size={14} /></button>
            </form>
          )}
          {mode === "demo" && <div className="grid gap-3 xl:grid-cols-2">
            {groupedRoles.map(({ tier, roles: tierRoles }) => (
              <div key={tier} className="rounded-2xl border border-white/[.07] bg-white/[.018] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider ${TIER_STYLE[tier]}`}>{tier}</span>
                  <span className="text-[9px] text-slate-600">{tierRoles.length} roles</span>
                </div>
                <div className="space-y-1.5">
                  {tierRoles.map((item) => {
                    const isPending = pendingRole === item.role;
                    return (
                      <button
                        key={item.role}
                        type="button"
                        disabled={Boolean(pendingRole)}
                        onClick={() => onLogin(item.role)}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition hover:border-white/[.08] hover:bg-white/[.04] disabled:cursor-wait disabled:opacity-50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-slate-200 group-hover:text-white">{item.role}</span>
                          <span className="mt-0.5 block truncate text-[10px] text-slate-500">{item.display_name} · {item.email}</span>
                        </span>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[.04] text-slate-500 transition group-hover:bg-[#FF5A36]/10 group-hover:text-[#FF8A70]">
                          {isPending ? <span className="h-3 w-3 animate-spin rounded-full border border-[#FF5A36] border-t-transparent" /> : <ArrowRight size={14} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>}
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-[#262B38] bg-[#0F1117]/70 p-3 text-[10px] leading-4 text-slate-500">
            <Building2 size={13} className="mt-0.5 shrink-0 text-slate-400" />
            <span>Sign-ups require Top Leadership (CEO/VP) approval. Role switching is restricted to seeded demo accounts; production deployments should configure managed identity and role governance.</span>
          </div>
        </section>
      </div>
    </main>
  );
}
