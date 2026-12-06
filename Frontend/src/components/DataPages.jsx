import React,{useState} from "react";
import {Search,RefreshCw,Clock3,UserRound,CheckCircle2} from "lucide-react";
import {ResponsiveContainer,BarChart,Bar,XAxis,YAxis,Tooltip,CartesianGrid} from "recharts";
import {api} from "../services/api";
import UniversalActionSuite from "./UniversalActionSuite";
function Header({tag,title,sub,action}){return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">{tag}</p><h2 className="mt-2 text-2xl font-semibold text-white">{title}</h2><p className="mt-1 text-sm text-slate-400">{sub}</p></div>{action}</div>}
function Mini({label,value}){return <div className="panel p-4"><p className="text-xs text-slate-500">{label}</p><b className="mt-2 block text-2xl text-white">{value}</b></div>}
function Badge({value}){const c={handed_over:"bg-emerald-400/10 text-emerald-300",cleared:"bg-cyan-400/10 text-cyan-300",in_progress:"bg-amber-400/10 text-amber-300"};return <span className={`rounded-full px-2.5 py-1 text-[10px] capitalize ${c[value]||"bg-white/5 text-slate-300"}`}>{(value||"").replaceAll("_"," ")}</span>}
export function Candidates({candidates=[],batches=[],refresh,token,modules=[]}){
  const[q,setQ]=useState("");
  const[allocation,setAllocation]=useState({});
  const[error,setError]=useState("");
  const rows=candidates.filter(c=>`${c.name} ${c.employee_code} ${c.email}`.toLowerCase().includes(q.toLowerCase()));
  const canApprove=modules.includes("handover_approvals")||modules.includes("manage_handover");
  const canAllocate=modules.includes("manage_handover");
  async function approve(candidate){
    try{await api.patch(`/api/candidates/${candidate.id}/handover`,{}, {headers:{Authorization:`Bearer ${token}`}});setError("");await refresh();}
    catch(requestError){setError(requestError?.response?.data?.detail||"Could not approve this handover.");}
  }
  async function allocate(candidate){
    const batchId=allocation[candidate.id];
    if(!batchId){setError("Select a batch before allocating the candidate.");return;}
    try{await api.post(`/api/batches/${batchId}/allocate/${candidate.id}`,{}, {headers:{Authorization:`Bearer ${token}`}});setError("");await refresh();}
    catch(requestError){setError(requestError?.response?.data?.detail||"Could not allocate this candidate.");}
  }
  return <div className="fade"><Header tag="PEOPLE OPERATIONS" title="HR Handover" sub="Track incoming talent from HR clearance through batch allocation." action={<button onClick={refresh} className="btn2"><RefreshCw size={14}/> Refresh</button>}/><div className="mb-5 grid gap-3 sm:grid-cols-3"><Mini label="Total candidates" value={candidates.length}/><Mini label="Handed over" value={candidates.filter(x=>x.hr_status==="handed_over").length}/><Mini label="Awaiting allocation" value={candidates.filter(x=>!x.batch_id).length}/></div>{error&&<div role="alert" className="mb-4 rounded-xl border border-rose-300/20 bg-rose-300/[.06] p-3 text-xs text-rose-200">{error}</div>}<div className="panel overflow-hidden"><div className="flex items-center justify-between gap-3 border-b border-white/[.06] p-4"><div className="relative max-w-sm flex-1"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input className="field pl-9" placeholder="Search candidate or ID…" value={q} onChange={e=>setQ(e.target.value)}/></div><span className="text-xs text-slate-500">{rows.length} records</span></div><div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Candidate</th><th>Employee ID</th><th>Experience</th><th>Joining date</th><th>Batch</th><th>HR status</th>{(canApprove||canAllocate)&&<th>Actions</th>}</tr></thead><tbody>{rows.map(c=><tr key={c.id}><td><b className="text-slate-200">{c.name}</b><p className="text-[10px] text-slate-500">{c.email}</p></td><td className="font-mono">{c.employee_code}</td><td>{c.experience_type}</td><td>{c.joining_date}</td><td>{batches.find(b=>b.id===c.batch_id)?.name||"Unassigned"}</td><td><Badge value={c.hr_status}/></td>{(canApprove||canAllocate)&&<td><div className="flex min-w-[180px] flex-wrap gap-2">{canApprove&&c.hr_status!=="handed_over"&&<button className="btn2" onClick={()=>approve(c)}>Approve handover</button>}{canAllocate&&!c.batch_id&&<><select aria-label={`Batch for ${c.name}`} className="field w-auto" value={allocation[c.id]||""} onChange={e=>setAllocation({...allocation,[c.id]:e.target.value})}><option value="">Select batch</option>{batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select><button className="btn2" onClick={()=>allocate(c)}>Allocate</button></>}</div></td>}</tr>)}</tbody></table>{!rows.length&&<p className="p-8 text-center text-sm text-slate-500">No matching candidates.</p>}</div></div></div>
}
export function Batches({batches=[],token}){return <div className="fade"><Header tag="TRAINING DELIVERY" title="Batch management" sub="Monitor batch health, trainer ownership and seat utilization."/><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{batches.map(b=><div className="panel p-5" key={b.id}><div className="flex justify-between"><div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300"><UserRound size={19}/></div><Badge value={b.status}/></div><h3 className="mt-4 text-lg font-semibold text-white">{b.name}</h3><p className="mt-1 text-xs text-slate-400">{b.process_name}</p><div className="mt-5 space-y-3 text-xs"><div className="flex justify-between"><span className="text-slate-500">Trainer</span><span>{b.trainer}</span></div><div className="flex justify-between"><span className="text-slate-500">Training period</span><span>{b.start_date} — {b.end_date}</span></div><div><div className="mb-2 flex justify-between"><span className="text-slate-500">Seat utilization</span><span>{b.candidate_count}/{b.target_headcount}</span></div><div className="h-2 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-cyan-400" style={{width:`${Math.min(100,b.target_headcount?b.candidate_count/b.target_headcount*100:0)}%`}}/></div></div></div><UniversalActionSuite title={`${b.name} batch summary`} token={token} batchId={b.id} batchName={b.name} content={`Batch: ${b.name}\nProcess: ${b.process_name}\nTrainer: ${b.trainer}\nStatus: ${b.status}\nTraining period: ${b.start_date} to ${b.end_date}\nCurrent headcount: ${b.candidate_count}\nCommitted target headcount: ${b.target_headcount}`} /></div>)}</div></div>}
export function Analytics({ overview = {}, trainers = [], token }) {
  const rows = overview.batch_performance || [];
  const report = JSON.stringify({
    metrics: {
      average_assessment_score: overview.average_assessment_score,
      attendance_rate: overview.attendance_rate,
      achieved_headcount: overview.achieved_headcount,
      target_headcount: overview.target_headcount,
    },
    batch_performance: rows,
    trainer_performance: overview.trainer_performance || [],
  }, null, 2);

  return (
    <div className="fade">
      <Header tag="OPERATIONS INTELLIGENCE" title="Performance analytics" sub="Consolidated trainer, batch and target performance." />
      <div className="mb-5 grid gap-3 md:grid-cols-3">
        <Mini label="Average assessment score" value={`${overview.average_assessment_score ?? 0}%`} />
        <Mini label="Attendance rate" value={`${overview.attendance_rate ?? 0}%`} />
        <Mini label="Headcount achieved" value={`${overview.achieved_headcount ?? 0} / ${overview.target_headcount ?? 0}`} />
      </div>
      <div className="panel bento-card p-5">
        <h3 className="font-semibold text-white">Target vs achieved by batch</h3>
        <div className="mt-5 h-[300px] min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows}>
              <CartesianGrid stroke="rgba(15,23,42,.08)" vertical={false} />
              <XAxis dataKey="batch" stroke="#64748b" />
              <YAxis stroke="#64748b" />
              <Tooltip contentStyle={{ background: "#FFFFFF", color: "#0F172A", border: "1px solid #E2E8F0", borderRadius: 12 }} />
              <Bar dataKey="target" name="Target" fill="#CBD5E1" radius={[5, 5, 0, 0]} />
              <Bar dataKey="achieved" name="Achieved" fill="#059669" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="panel bento-card mt-4 overflow-hidden">
        <div className="p-5"><b className="text-white">Trainer-side overview</b></div>
        <div className="overflow-x-auto">
          <table className="data-table min-w-[560px]">
            <thead><tr><th>Trainer</th><th>Department</th><th>Batches</th><th>Candidates</th></tr></thead>
            <tbody>{trainers.map((trainer) => {
              const performance = (overview.trainer_performance || []).find((row) => row.trainer === trainer.name) || {};
              return <tr key={trainer.id}><td className="text-slate-200">{trainer.name}</td><td>{trainer.department}</td><td>{performance.batches ?? 0}</td><td>{performance.candidates ?? 0}</td></tr>;
            })}</tbody>
          </table>
        </div>
      </div>
      <div className="panel bento-card mt-4 p-5">
        <h3 className="text-sm font-semibold text-white">Analytics report actions</h3>
        <UniversalActionSuite title="Performance analytics report" content={report} token={token} />
      </div>
    </div>
  );
}
export function Attendance({candidates=[],batches=[]}){return <div className="fade"><Header tag="DAILY TRAINING CONTROL" title="Attendance" sub="Attendance records are available for reporting and analytics."/><div className="panel p-6"><div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300"><CheckCircle2/></div><div><b className="text-white">Attendance data model connected</b><p className="text-xs text-slate-500">The backend currently supports attendance records and report queries.</p></div></div><div className="mt-5 grid gap-3 sm:grid-cols-3"><Mini label="Candidates" value={candidates.length}/><Mini label="Batches" value={batches.length}/><Mini label="Seeded attendance rows" value="150"/></div><p className="mt-4 text-xs text-slate-500">The supplied backend does not yet expose a POST attendance endpoint. This screen intentionally avoids displaying a save action that cannot persist data.</p></div></div>}
export function Activities({activities=[]}){return <div className="fade"><Header tag="AUDIT & GOVERNANCE" title="Activity logs" sub="Chronological actions captured by the TrainPulse OS backend."/><div className="panel divide-y divide-white/[.05]">{activities.map(a=><div key={a.id} className="flex gap-3 p-4"><div className="h-fit rounded-xl bg-cyan-400/10 p-2.5 text-cyan-300"><Clock3 size={16}/></div><div className="min-w-0 flex-1"><div className="flex flex-wrap justify-between gap-2"><b className="text-sm capitalize text-slate-200">{a.action.replaceAll("_"," ")}</b><span className="text-[10px] text-slate-500">{a.created_at?new Date(a.created_at).toLocaleString():""}</span></div><p className="mt-1 text-xs text-slate-500">{a.details}</p><p className="mt-1 text-[10px] text-cyan-400">{a.actor} · {a.module}</p></div></div>)}{!activities.length&&<p className="p-8 text-center text-sm text-slate-500">No activity returned.</p>}</div></div>}
