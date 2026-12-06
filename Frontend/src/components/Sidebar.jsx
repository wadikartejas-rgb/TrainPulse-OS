import React from "react";
import {
  Activity,
  AppWindow,
  Award,
  ChartNoAxesCombined,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  ScrollText,
  ShieldCheck,
  UserPlus,
  Users,
  BriefcaseBusiness,
  NotebookPen,
  Target,
} from "lucide-react";

const NAVIGATION = [
  { module: "overview", label: "Overview", icon: LayoutDashboard, group: "Workspace" },
  { module: "candidate_handover", label: "HR Handover", icon: Users, group: "Workspace" },
  { module: "batches", label: "Batches", icon: GraduationCap, group: "Workspace" },
  { module: "attendance", label: "Attendance", icon: ClipboardCheck, group: "Workspace" },
  { module: "assessments", label: "Assessments", icon: FileCheck2, group: "Workspace" },
  { module: "assigned_tasks", label: "My Tasks", icon: ClipboardCheck, group: "Workspace" },
  { module: "work_allocation", label: "Work Allocation", icon: BriefcaseBusiness, group: "Team" },
  { module: "team_sla", label: "Team SLA", icon: ShieldCheck, group: "Team" },
  { module: "discipline_logs", label: "Discipline Logs", icon: ScrollText, group: "Team" },
  { module: "analytics", label: "Analytics", icon: ChartNoAxesCombined, group: "Insights" },
  { module: "executive_roi", label: "Executive ROI", icon: Award, group: "Insights" },
  { module: "vertical_analytics", label: "Vertical Analytics", icon: Activity, group: "Insights" },
  { module: "vertical_targets", label: "Vertical Targets", icon: Target, group: "Insights" },
  { module: "attrition_analytics", label: "Attrition & Retention", icon: Users, group: "Insights" },
  { module: "workspace", label: "My Notes & Drafts", icon: NotebookPen, group: "Tools" },
  { module: "workspace", label: "One-Window Workspace", icon: AppWindow, group: "Tools" },
  { module: "integrations", label: "Integrations", icon: Plug, group: "Tools" },
  { module: "ai_reports", label: "AI Report Studio", icon: FileSpreadsheet, group: "Tools" },
  { module: "access_approvals", label: "Account Approvals", icon: UserPlus, group: "Governance" },
  { module: "quality_audits", label: "Quality Audits", icon: ShieldCheck, group: "Governance" },
  { module: "activity_logs", label: "Activity Logs", icon: ScrollText, group: "Governance" },
];

export function getNavigationItems(modules = []) {
  const allowed = new Set(modules);
  return NAVIGATION.filter((item) => allowed.has(item.module));
}

export default function Sidebar({ active, navigate, collapsed, toggle, modules = [] }) {
  const items = getNavigationItems(modules);
  let currentGroup = "";

  return (
    <aside className={`${collapsed ? "w-[78px]" : "w-[250px]"} hidden shrink-0 flex-col border-r border-[#262B38] bg-[#0F1117] transition-all md:flex`}>
      <div className="flex h-[82px] items-center gap-3 border-b border-[#262B38] px-5">
        <div className="rounded-xl bg-gradient-to-br from-[#FF5A36] to-[#00E5B0] p-2.5 text-[#0F1117]"><GraduationCap size={21} /></div>
        {!collapsed && <div><b className="text-white">TrainPulse <span className="text-[#FF8A70]">OS</span></b><p className="max-w-[170px] text-[8px] font-bold leading-3 tracking-[.12em] text-slate-500">UNIFIED BPO TRAINING &amp; OPS INTELLIGENCE</p></div>}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        {items.map(({ module, label, icon: Icon, group }) => {
          const showGroup = group !== currentGroup;
          currentGroup = group;
          return (
            <React.Fragment key={label}>
              {showGroup && !collapsed && <p className="px-3 pb-2 pt-4 text-[10px] font-bold tracking-[.2em] text-slate-600 first:pt-0">{group.toUpperCase()}</p>}
              <button
                title={collapsed ? label : ""}
                onClick={() => navigate(label)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${active === label ? "bg-[#FF5A36]/10 text-[#FF8A70] ring-1 ring-[#FF5A36]/25" : "text-slate-400 hover:bg-white/[.04] hover:text-white"}`}
              >
                <Icon size={18} />{!collapsed && label}
              </button>
            </React.Fragment>
          );
        })}
      </nav>
      <button onClick={toggle} className="flex items-center justify-center gap-2 border-t border-[#262B38] p-4 text-xs text-slate-500 hover:text-white">
        {collapsed ? <PanelLeftOpen size={17} /> : <><PanelLeftClose size={17} /> Collapse sidebar</>}
      </button>
    </aside>
  );
}
