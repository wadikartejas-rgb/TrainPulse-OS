import React from "react";
import { AlertCircle, Clock3 } from "lucide-react";

export default function DisciplineLogs({ activities = [] }) {
  return (
    <div className="fade">
      <div className="mb-6">
        <p className="eyebrow">TEAM GOVERNANCE</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Discipline Logs</h2>
        <p className="mt-1 text-sm text-slate-400">Role-scoped operational events from your team.</p>
        <p className="mt-2 text-[10px] text-slate-600">Currently sourced from audit activity; formal disciplinary records are not yet modeled.</p>
      </div>
      <section className="panel divide-y divide-white/[.05]">
        {activities.map((activity) => (
          <article key={activity.id} className="flex gap-3 p-4">
            <div className="h-fit rounded-xl bg-amber-300/10 p-2.5 text-amber-200"><AlertCircle size={16} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap justify-between gap-2"><b className="text-sm capitalize text-slate-200">{activity.action.replaceAll("_", " ")}</b><span className="inline-flex items-center gap-1 text-[10px] text-slate-500"><Clock3 size={12} />{activity.created_at ? new Date(activity.created_at).toLocaleString() : ""}</span></div>
              <p className="mt-1 text-xs text-slate-400">{activity.details}</p>
              <p className="mt-1 text-[10px] text-cyan-400">{activity.actor} · {activity.module}</p>
            </div>
          </article>
        ))}
        {!activities.length && <p className="p-8 text-center text-sm text-slate-500">No team events are available in your current scope.</p>}
      </section>
    </div>
  );
}
