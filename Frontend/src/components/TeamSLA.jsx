import React from "react";
import { Activity, CheckCircle2, GraduationCap, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

function Metric({ label, value, note, icon: Icon }) {
  return <div className="panel p-4"><div className="flex items-start justify-between"><div><p className="text-xs text-slate-400">{label}</p><b className="mt-3 block text-2xl text-white">{value}</b></div><div className="rounded-xl bg-cyan-400/10 p-2.5 text-cyan-300"><Icon size={17} /></div></div><p className="mt-3 text-[10px] text-slate-500">{note}</p></div>;
}

export default function TeamSLA({ overview = {}, trainers = [] }) {
  const batches = overview.batch_performance || [];
  const compliant = batches.filter((batch) => batch.achieved >= batch.target).length;
  const sla = batches.length ? Math.round((compliant / batches.length) * 100) : 0;
  const chartData = batches.map((batch) => ({
    name: batch.batch,
    Target: batch.target,
    Achieved: batch.achieved,
  }));

  return (
    <div className="fade space-y-6">
      <div>
        <p className="eyebrow">TEAM PERFORMANCE</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Team SLA</h2>
        <p className="mt-1 text-sm text-slate-400">Batch delivery and learner outcomes within your assigned organizational scope.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric label="Headcount SLA" value={`${sla}%`} note={`${compliant} of ${batches.length} batches at target`} icon={CheckCircle2} />
        <Metric label="Attendance" value={`${overview.attendance_rate ?? 0}%`} note="Present and late records" icon={Activity} />
        <Metric label="Learners in scope" value={overview.total_candidates ?? 0} note="Across visible batches" icon={Users} />
        <Metric label="Active batches" value={overview.active_batches ?? 0} note="Assigned to your team" icon={GraduationCap} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.25fr_.75fr]">
        <section className="panel p-5">
          <h3 className="font-semibold text-white">Delivery against target</h3>
          <p className="mt-1 text-xs text-slate-500">The chart includes only batches in your role scope.</p>
          <div className="mt-5 h-[290px]">
            {chartData.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} barGap={7}><CartesianGrid stroke="rgba(15,23,42,.08)" vertical={false} /><XAxis dataKey="name" stroke="#64748b" tickLine={false} axisLine={false} /><YAxis stroke="#64748b" tickLine={false} axisLine={false} /><Tooltip contentStyle={{ background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: 12, color: "#0F172A", fontSize: 12 }} /><Bar dataKey="Target" fill="#CBD5E1" radius={[5, 5, 0, 0]} /><Bar dataKey="Achieved" fill="#059669" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-xs text-slate-500">No batches are currently assigned to this scope.</div>}
          </div>
        </section>
        <section className="panel overflow-hidden">
          <div className="border-b border-white/[.06] p-5"><h3 className="font-semibold text-white">Team roster</h3><p className="mt-1 text-xs text-slate-500">Visible trainers and assigned workload.</p></div>
          <div className="divide-y divide-white/[.05]">
            {trainers.map((trainer) => {
              const performance = (overview.trainer_performance || []).find((row) => row.trainer === trainer.name) || {};
              return <div key={trainer.id} className="flex items-center justify-between gap-3 px-5 py-4"><div className="min-w-0"><p className="truncate text-xs font-medium text-slate-200">{trainer.name}</p><p className="mt-1 truncate text-[10px] text-slate-500">{trainer.department}</p></div><div className="shrink-0 text-right"><p className="text-xs text-white">{performance.candidates ?? 0} learners</p><p className="mt-1 text-[10px] text-slate-500">{performance.batches ?? 0} batches</p></div></div>;
            })}
            {!trainers.length && <p className="p-5 text-xs text-slate-500">No trainers are visible in this scope.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
