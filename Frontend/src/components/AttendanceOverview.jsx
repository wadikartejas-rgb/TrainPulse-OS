import React from "react";
import { CheckCircle2 } from "lucide-react";

function Metric({ label, value }) {
  return <div className="panel p-4"><p className="text-xs text-slate-500">{label}</p><b className="mt-2 block text-2xl text-white">{value}</b></div>;
}

export default function AttendanceOverview({ overview = {}, batches = [] }) {
  return (
    <div className="fade">
      <div className="mb-6"><p className="eyebrow">DAILY TRAINING CONTROL</p><h2 className="mt-2 text-2xl font-semibold text-white">Attendance</h2><p className="mt-1 text-sm text-slate-400">Attendance summary for your authorized organizational scope.</p></div>
      <section className="panel p-6">
        <div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300"><CheckCircle2 /></div><div><b className="text-white">Attendance data connected</b><p className="text-xs text-slate-500">The summary is filtered to batches assigned to your role.</p></div></div>
        <div className="mt-5 grid gap-3 md:grid-cols-3"><Metric label="Learners in scope" value={overview.total_candidates ?? 0} /><Metric label="Batches in scope" value={batches.length} /><Metric label="Attendance rate" value={`${overview.attendance_rate ?? 0}%`} /></div>
        <p className="mt-4 text-xs text-slate-500">Attendance records are available for reporting. This screen does not claim to save attendance; the API does not expose a write endpoint.</p>
      </section>
    </div>
  );
}
