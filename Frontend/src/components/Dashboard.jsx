import React from "react";
import {
  AppWindow,
  ArrowUpRight,
  Award,
  ChartNoAxesCombined,
  GraduationCap,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const tooltipStyle = {
  background: "#FFFFFF",
  border: "1px solid #E2E8F0",
  borderRadius: 12,
  color: "#0F172A",
  fontSize: 12,
};

function Stat({ label, value, note, icon: Icon, tone = "cyan", className = "" }) {
  const tones = {
    cyan: "bg-cyan-400/10 text-cyan-300",
    violet: "bg-[#00E5B0]/10 text-[#00E5B0]",
    emerald: "bg-[#00E5B0]/10 text-[#00E5B0]",
    amber: "bg-[#FF5A36]/10 text-[#FF8A70]",
  };
  return (
    <div className={`panel bento-card overflow-hidden p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1"><p className="text-xs text-slate-400">{label}</p><b className="mt-3 block text-3xl text-white">{value}</b></div>
        <div className={`shrink-0 rounded-xl p-2.5 sm:p-3 ${tones[tone]}`}><Icon size={19} /></div>
      </div>
      <p className="mt-4 text-[11px] text-slate-500">{note}</p>
    </div>
  );
}

function QuickLink({ label, detail, icon: Icon, onClick }) {
  return <button onClick={onClick} className="panel bento-card flex items-center gap-3 p-4 text-left"><span className="rounded-xl bg-[#FF5A36]/10 p-2.5 text-[#FF8A70]"><Icon size={17} /></span><span className="min-w-0 flex-1"><b className="block text-xs text-slate-200">{label}</b><span className="mt-1 block text-[10px] text-slate-500">{detail}</span></span><ArrowUpRight size={14} className="text-slate-500" /></button>;
}

export default function Dashboard({ data, loading, navigate, principal, focus }) {
  const overview = data.overview || {};
  const modules = new Set(principal?.modules || []);
  const isExecutive = modules.has("executive_roi");
  const isHr = principal?.role === "HR Head";
  const isTeamLead = modules.has("team_sla");
  const isTrainer = principal?.scope === "trainer";
  const isQuality = modules.has("quality_audits");
  const isDepartmentHead = principal?.tier === "Department Heads";
  const candidates = data.candidates || [];
  const batchRows = overview.batch_performance || [];
  const trainerRows = overview.trainer_performance || [];
  const targetRate = overview.target_headcount
    ? Math.round((overview.achieved_headcount / overview.target_headcount) * 100)
    : 0;
  const executiveRoi = data.executiveRoi || {};
  const slaBatches = batchRows.filter((batch) => batch.achieved >= batch.target).length;
  const headcountSla = batchRows.length ? Math.round((slaBatches / batchRows.length) * 100) : 0;
  const heading = focus || (isExecutive ? "Top Leadership overview" : isHr ? "People operations overview" : isTeamLead ? "Training team overview" : isTrainer ? "My training workspace" : "Operations overview");
  const primaryAction = focus === "Vertical Analytics"
    ? ["Executive ROI", "Return to executive summary"]
    : isExecutive
    ? ["Vertical Analytics", "Compare training verticals"]
    : isHr
      ? ["HR Handover", "Review candidate handovers"]
      : modules.has("work_allocation")
        ? ["Work Allocation", "Assign work to your trainers"]
        : isQuality
          ? ["Quality Audits", "Record a quality audit"]
          : isDepartmentHead
            ? ["Vertical Targets", "Review vertical delivery targets"]
      : isTeamLead
        ? ["Team SLA", "Review team delivery"]
        : isTrainer
          ? ["One-Window Workspace", "Open your connected tools"]
          : ["Analytics", "Review performance"];

  let stats;
  if (focus === "Executive ROI" || isExecutive) {
    stats = [
      { label: "Training reach", value: executiveRoi.total_candidates ?? 0, note: `${executiveRoi.total_trainers ?? 0} trainers across visible verticals`, icon: Users, tone: "cyan" },
      { label: "Operational ROI proxy", value: `${executiveRoi.operational_roi_proxy ?? 0}%`, note: "Learner headcount delivered vs. target · not financial ROI", icon: Award, tone: "violet" },
      { label: "Attendance SLA", value: `${executiveRoi.attendance_rate ?? 0}%`, note: "Present and late records in scope", icon: UserCheck, tone: "emerald" },
      { label: "Training quality", value: `${executiveRoi.average_assessment_score ?? 0}%`, note: "Average assessment score", icon: Target, tone: "amber" },
    ];
  } else if (isHr) {
    const handedOver = candidates.filter((candidate) => candidate.hr_status === "handed_over").length;
    const unassigned = candidates.filter((candidate) => !candidate.batch_id).length;
    stats = [
      { label: "Candidate pipeline", value: candidates.length, note: "Candidates within HR handover scope", icon: Users, tone: "cyan" },
      { label: "Handed over", value: handedOver, note: "Cleared and handed to training", icon: UserCheck, tone: "emerald" },
      { label: "Awaiting allocation", value: unassigned, note: "Candidates not yet assigned to a batch", icon: GraduationCap, tone: "amber" },
      { label: "Training batches", value: data.batches?.length ?? 0, note: "Available batch destinations", icon: Target, tone: "violet" },
    ];
  } else if (isTeamLead || isQuality || isDepartmentHead) {
    stats = [
      { label: "Headcount SLA", value: `${headcountSla}%`, note: `${slaBatches} of ${batchRows.length} batches at target`, icon: ShieldCheck, tone: "emerald" },
      { label: "Attendance", value: `${overview.attendance_rate ?? 0}%`, note: "Present and late records", icon: UserCheck, tone: "emerald" },
      { label: "Team learners", value: overview.total_candidates ?? 0, note: "Learners across assigned batches", icon: Users, tone: "violet" },
      { label: "Active batches", value: overview.active_batches ?? 0, note: `${overview.total_trainers ?? 0} trainers in scope`, icon: GraduationCap, tone: "amber" },
    ];
  } else {
    stats = [
      { label: "My learners", value: overview.total_candidates ?? 0, note: "Learners in your assigned batches", icon: Users, tone: "cyan" },
      { label: "My active batches", value: overview.active_batches ?? 0, note: "Assigned training batches", icon: GraduationCap, tone: "violet" },
      { label: "Attendance", value: `${overview.attendance_rate ?? 0}%`, note: "Present and late records in your scope", icon: UserCheck, tone: "emerald" },
      { label: "Assessment average", value: `${overview.average_assessment_score ?? 0}%`, note: `Headcount target progress: ${targetRate}%`, icon: Target, tone: "amber" },
    ];
  }

  const departmentByTrainer = new Map((data.trainers || []).map((trainer) => [trainer.name, trainer.department]));
  const verticalSummary = new Map();
  for (const batch of batchRows) {
    const vertical = departmentByTrainer.get(batch.trainer) || "Other";
    const summary = verticalSummary.get(vertical) || { name: vertical, Target: 0, Achieved: 0 };
    summary.Target += batch.target;
    summary.Achieved += batch.achieved;
    verticalSummary.set(vertical, summary);
  }
  const chartData = isExecutive
    ? [...verticalSummary.values()]
    : batchRows.map((batch) => ({ name: batch.batch, Target: batch.target, Achieved: batch.achieved }));
  const rosterData = trainerRows.map((trainer) => ({
    name: trainer.trainer.split(" ")[0],
    Learners: trainer.candidates,
  }));
  const showCharts = !isHr && (isExecutive || isTeamLead || modules.has("analytics") || focus === "Executive ROI");

  return (
    <div className="fade space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{principal?.tier?.toUpperCase()} · ROLE-SCOPED DASHBOARD</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">{heading}</h2>
          <p className="mt-1 text-sm text-slate-400">Welcome, {principal?.display_name}. Metrics are limited to your assigned role and organizational scope.</p>
        </div>
        <button onClick={() => navigate(primaryAction[0])} className="btn2">{primaryAction[1]} <ArrowUpRight size={14} /></button>
      </div>

      {loading && <p className="text-xs text-cyan-300">Refreshing role-scoped data…</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
        {stats.map((stat, index) => <Stat key={stat.label} {...stat} className={index === 0 ? "xl:col-span-6" : "xl:col-span-2"} />)}
      </div>

      {isHr && (
        <div className="panel bento-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold text-white">Candidate handover queue</h3><p className="mt-1 text-xs text-slate-500">The latest candidates visible to HR.</p></div><button onClick={() => navigate("HR Handover")} className="btn2">Open handover <ArrowUpRight size={13} /></button></div>
          <div className="mt-4 divide-y divide-white/[.05]">
            {candidates.slice(0, 5).map((candidate) => <div key={candidate.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-xs font-medium text-slate-200">{candidate.name}</p><p className="mt-1 text-[10px] text-slate-500">{candidate.employee_code} · {candidate.email}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] ${candidate.hr_status === "handed_over" ? "bg-emerald-400/10 text-emerald-300" : "bg-cyan-400/10 text-cyan-300"}`}>{(candidate.hr_status || "").replaceAll("_", " ")}</span></div>)}
            {!candidates.length && <p className="py-6 text-center text-xs text-slate-500">No candidates are in the handover queue.</p>}
          </div>
        </div>
      )}

      {showCharts && (
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="panel bento-card p-5">
            <h3 className="font-semibold text-white">{isExecutive ? "Delivery by training vertical" : "Batch target vs achieved"}</h3>
            <p className="mt-1 text-xs text-slate-500">{isExecutive ? "Vertical totals are grouped from authorized trainer departments." : "Calculated from batches in your authorized scope."}</p>
            <div className="mt-5 h-[260px]">
              {chartData.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} barGap={7}><CartesianGrid stroke="rgba(15,23,42,.08)" vertical={false} /><XAxis dataKey="name" stroke="#64748b" tickLine={false} axisLine={false} fontSize={11} /><YAxis stroke="#64748b" tickLine={false} axisLine={false} fontSize={11} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="Target" fill="#CBD5E1" radius={[5, 5, 0, 0]} /><Bar dataKey="Achieved" fill="#059669" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-xs text-slate-500">No batch data is available in this scope.</div>}
            </div>
          </div>
          <div className="panel bento-card p-5">
            <h3 className="font-semibold text-white">{isExecutive ? "Trainer capacity" : "Team workload"}</h3>
            <p className="mt-1 text-xs text-slate-500">Learner distribution for visible trainers only.</p>
            <div className="mt-5 h-[260px]">
              {rosterData.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={rosterData} layout="vertical"><CartesianGrid stroke="rgba(15,23,42,.08)" horizontal={false} /><XAxis type="number" stroke="#64748b" tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" stroke="#64748b" width={70} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="Learners" fill="#2563EB" radius={[0, 5, 5, 0]} /></BarChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-xs text-slate-500">No trainer workload is available in this scope.</div>}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {modules.has("workspace") && <QuickLink label="One-Window Workspace" detail="Open your training tools and assigned batches" icon={AppWindow} onClick={() => navigate("One-Window Workspace")} />}
        {modules.has("attendance") && <QuickLink label="Daily Attendance" detail="Record attendance for candidates in your batch scope" icon={UserCheck} onClick={() => navigate("Attendance")} />}
        {modules.has("assessments") && <QuickLink label="Assessments" detail="Capture scored learner assessments" icon={Target} onClick={() => navigate("Assessments")} />}
        {modules.has("assigned_tasks") && <QuickLink label={modules.has("work_allocation") ? "Work Allocation" : "My Tasks"} detail={modules.has("work_allocation") ? "Assign and track team delivery tasks" : "Review and update your assigned tasks"} icon={ShieldCheck} onClick={() => navigate(modules.has("work_allocation") ? "Work Allocation" : "My Tasks")} />}
        {modules.has("access_approvals") && <QuickLink label="Account Approvals" detail="Review pending designation access requests" icon={Users} onClick={() => navigate("Account Approvals")} />}
        {modules.has("quality_audits") && <QuickLink label="Quality Audits" detail="Record findings and follow-up actions" icon={Target} onClick={() => navigate("Quality Audits")} />}
        {modules.has("vertical_targets") && <QuickLink label="Vertical Targets" detail="Compare batch target and achieved headcount" icon={ChartNoAxesCombined} onClick={() => navigate("Vertical Targets")} />}
        {modules.has("team_sla") && <QuickLink label="Team SLA" detail="Review attendance, headcount and team delivery" icon={ShieldCheck} onClick={() => navigate("Team SLA")} />}
        {modules.has("executive_roi") && <QuickLink label="Executive ROI" detail="Review operational return and vertical performance" icon={Award} onClick={() => navigate("Executive ROI")} />}
        {modules.has("vertical_analytics") && <QuickLink label="Vertical Analytics" detail="Compare authorized training verticals" icon={ChartNoAxesCombined} onClick={() => navigate("Vertical Analytics")} />}
        {modules.has("attrition_analytics") && <QuickLink label="Attrition & Retention" detail="View workforce-movement data availability" icon={Users} onClick={() => navigate("Attrition & Retention")} />}
      </div>
    </div>
  );
}
