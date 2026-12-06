import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Bell, LifeBuoy, LogOut, Menu, RefreshCw, Search, Sparkles, X } from "lucide-react";
import Sidebar, { getNavigationItems } from "./components/Sidebar";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import Workspace from "./components/Workspace";
import TeamSLA from "./components/TeamSLA";
import DisciplineLogs from "./components/DisciplineLogs";
import AIReportDrawer from "./components/AIReportDrawer";
import SupportCenter from "./components/SupportCenter";
import {
  AccessRequests,
  AssessmentBook,
  AttendanceRegister,
  AttritionAvailability,
  PersonalWorkspace,
  QualityAudits,
  VerticalTargets,
  WorkAllocation,
} from "./components/OperationsPages";
import { Activities, Analytics, Batches, Candidates } from "./components/DataPages";
import { demoLogin, getCurrentUser, getDemoRoles, loadData, passwordLogin, signUp } from "./services/api";

const EMPTY = { overview: {}, batches: [], trainers: [], candidates: [], activities: [], integrations: [] };
const TOKEN_KEY = "omnitrain.demo.session";

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

export default function App() {
  const [active, setActive] = useState("Overview");
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [authError, setAuthError] = useState("");
  const [roles, setRoles] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [principal, setPrincipal] = useState(null);
  const [token, setToken] = useState("");
  const [pendingRole, setPendingRole] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const requestVersion = useRef(0);
  const closeSupport = useCallback(() => setSupportOpen(false), []);

  useEffect(() => {
    let activeEffect = true;
    async function initialize() {
      try {
        const catalog = await getDemoRoles();
        if (!activeEffect) return;
        setRoles(catalog.roles || []);
        setDepartments(catalog.departments || []);
      } catch {
        if (activeEffect) {
          setAuthError("Cannot reach the TrainPulse OS access service. Start the backend and retry.");
        }
        return;
      }

      const savedToken = sessionStorage.getItem(TOKEN_KEY);
      if (savedToken) {
        try {
          const current = await getCurrentUser(savedToken);
          if (activeEffect) {
            setToken(savedToken);
            setPrincipal(current);
          }
        } catch {
          sessionStorage.removeItem(TOKEN_KEY);
          if (activeEffect) setAuthError("Your session expired. Sign in again to continue.");
        }
      }
    }
    initialize();
    return () => { activeEffect = false; };
  }, []);

  const refresh = useCallback(async () => {
    if (!token || !principal) return;
    const version = ++requestVersion.current;
    setLoading(true);
    try {
      const nextData = await loadData(token, principal.modules);
      if (requestVersion.current === version) {
        setData({ ...EMPTY, ...nextData });
        setError("");
      }
    } catch (requestError) {
      if (requestVersion.current !== version) return;
      if (requestError?.response?.status === 401) {
        sessionStorage.removeItem(TOKEN_KEY);
        setToken("");
        setPrincipal(null);
        setAuthError("Your session expired. Sign in again to continue.");
      } else {
        setError(errorMessage(requestError, "Could not load data for this role. Retry the request."));
      }
    } finally {
      if (requestVersion.current === version) setLoading(false);
    }
  }, [token, principal]);

  useEffect(() => {
    if (token && principal) refresh();
  }, [token, principal, refresh]);

  async function loginAs(role) {
    setPendingRole(role);
    setAuthError("");
    try {
      const session = await demoLogin(role);
      sessionStorage.setItem(TOKEN_KEY, session.access_token);
      setToken(session.access_token);
      setPrincipal(session.principal);
      setActive("Overview");
      setData(EMPTY);
      setError("");
    } catch (loginError) {
      setAuthError(errorMessage(loginError, "Sign-in failed. Check that the backend is available."));
    } finally {
      setPendingRole("");
    }
  }

  async function loginWithPassword(credentials) {
    setPendingRole("account");
    setAuthError("");
    try {
      const session = await passwordLogin(credentials);
      sessionStorage.setItem(TOKEN_KEY, session.access_token);
      setToken(session.access_token);
      setPrincipal(session.principal);
      setActive("Overview");
      setData(EMPTY);
      setError("");
    } catch (loginError) {
      setAuthError(errorMessage(loginError, "Sign-in failed. Check your credentials and retry."));
    } finally {
      setPendingRole("");
    }
  }

  async function requestAccount(credentials) {
    setAuthError("");
    try {
      return await signUp(credentials);
    } catch (signupError) {
      setAuthError(errorMessage(signupError, "Could not submit your access request."));
      return null;
    }
  }

  function signOut() {
    requestVersion.current += 1;
    sessionStorage.removeItem(TOKEN_KEY);
    setToken("");
    setPrincipal(null);
    setData(EMPTY);
    setLoading(false);
    setActive("Overview");
    setDrawer(false);
    setSupportOpen(false);
    setError("");
    setAuthError("");
  }

  function navigate(page) {
    setActive(page);
    setMobile(false);
    if (page === "AI Report Studio") setDrawer(true);
  }

  const mobileItems = useMemo(() => getNavigationItems(principal?.modules || []), [principal]);
  if (!principal || !token) {
    return <Login roles={roles} departments={departments} onLogin={loginAs} onPasswordLogin={loginWithPassword} onSignup={requestAccount} pendingRole={pendingRole} error={authError} />;
  }

  let view;
  switch (active) {
    case "HR Handover":
      view = <Candidates candidates={data.candidates} batches={data.batches} refresh={refresh} token={token} modules={principal.modules} />;
      break;
    case "Batches":
      view = <Batches batches={data.batches} token={token} />;
      break;
    case "Attendance":
      view = <AttendanceRegister token={token} />;
      break;
    case "Assessments":
      view = <AssessmentBook token={token} />;
      break;
    case "Work Allocation":
    case "My Tasks":
      view = <WorkAllocation token={token} batches={data.batches} canAllocate={principal.modules.includes("work_allocation")} />;
      break;
    case "Account Approvals":
      view = <AccessRequests token={token} />;
      break;
    case "Quality Audits":
      view = <QualityAudits token={token} batches={data.batches} />;
      break;
    case "Vertical Targets":
      view = <VerticalTargets token={token} />;
      break;
    case "Attrition & Retention":
      view = <AttritionAvailability />;
      break;
    case "Analytics":
      view = <Analytics overview={data.overview} trainers={data.trainers} title="Performance analytics" token={token} />;
      break;
    case "Vertical Analytics":
      view = <Dashboard data={data} loading={loading} navigate={navigate} principal={principal} focus="Vertical Analytics" />;
      break;
    case "Executive ROI":
      view = <Dashboard data={data} loading={loading} navigate={navigate} principal={principal} focus="Executive ROI" />;
      break;
    case "Team SLA":
      view = <TeamSLA overview={data.overview} trainers={data.trainers} />;
      break;
    case "Discipline Logs":
      view = <DisciplineLogs activities={data.activities} />;
      break;
    case "Activity Logs":
      view = <Activities activities={data.activities} />;
      break;
    case "One-Window Workspace":
    case "Integrations":
      view = <Workspace integrations={data.integrations} navigate={navigate} token={token} />;
      break;
    case "My Notes & Drafts":
      view = <PersonalWorkspace token={token} />;
      break;
    case "AI Report Studio":
      view = <div className="panel bento-card p-10 text-center"><Sparkles className="mx-auto text-[#FF8A70]" size={32} /><h2 className="mt-4 text-xl font-semibold text-white">AI Report Studio</h2><p className="mt-2 text-sm text-slate-400">Create hierarchy-filtered workbooks from your accessible training data.</p><button className="btn mt-5" onClick={() => setDrawer(true)}><Sparkles size={15} /> Open report assistant</button></div>;
      break;
    default:
      view = <Dashboard data={data} loading={loading} navigate={navigate} principal={principal} />;
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#0F1117] text-slate-200">
      <div className="flex min-h-screen">
        <Sidebar active={active} navigate={navigate} collapsed={collapsed} toggle={() => setCollapsed((value) => !value)} modules={principal.modules} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-[72px] shrink-0 items-center justify-between gap-2 border-b border-[#262B38] bg-[#0F1117]/95 px-3 sm:min-h-[82px] sm:gap-3 sm:px-7">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
              <button aria-label="Open navigation" className="shrink-0 text-slate-400 md:hidden" onClick={() => setMobile(true)}><Menu /></button>
              <div className="min-w-0"><p className="hidden truncate text-[9px] font-semibold tracking-wide text-slate-500 md:block">TRAINPULSE OS · UNIFIED BPO TRAINING &amp; OPS INTELLIGENCE · {principal.tier.toUpperCase()}</p><h1 className="truncate text-base font-semibold text-white sm:text-lg">{active}</h1></div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              <div className="hidden items-center gap-2 rounded-xl border border-white/[.08] bg-white/[.03] px-3 py-2 text-xs text-slate-500 xl:flex"><Search size={14} /> Role-scoped workspace</div>
              <button type="button" aria-label="Help & Support" title="Help & Support" onClick={() => setSupportOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-[#262B38] bg-white px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 sm:px-3">
                <LifeBuoy size={16} /><span className="hidden sm:inline md:hidden xl:inline">Help &amp; Support</span>
              </button>
              <button aria-label="Notifications" className="relative hidden p-2 text-slate-400 xl:block"><Bell size={18} /><i className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-cyan-400" /></button>
              <div className="hidden text-right xl:block"><p className="text-xs font-medium text-slate-200">{principal.display_name}</p></div>
              <span title={principal.role} className="max-w-[92px] truncate rounded-full border border-teal-200 bg-teal-50 px-2 py-1 text-[9px] font-semibold text-teal-800 xl:max-w-[140px] xl:px-2.5 xl:text-[10px]">{principal.role}</span>
              <div className="hidden h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF5A36] to-[#00E5B0] text-xs font-bold text-[#0F1117] xl:flex">
                {principal.display_name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
              </div>
              <button aria-label="Sign out" title="Sign out" onClick={signOut} className="rounded-lg p-2 text-slate-500 hover:bg-white/[.05] hover:text-white"><LogOut size={15} /></button>
            </div>
          </header>

          {error && <div role="alert" className="mx-3 mt-4 flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-amber-300/20 bg-amber-300/[.06] p-3 text-xs text-amber-200 sm:mx-4"><AlertTriangle size={16} className="shrink-0" /><span className="min-w-0 flex-1 break-words">{error}</span><button onClick={refresh} className="flex shrink-0 items-center gap-1"><RefreshCw size={13} /> Retry</button></div>}
          <main className="min-w-0 flex-1 p-3 sm:p-6 xl:p-8"><div className="mx-auto w-full min-w-0 max-w-[1500px]">{view}</div></main>
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[.06] px-4 py-4 text-[10px] text-slate-600 sm:px-6">
            <span>© 2026 TrainPulse OS · {principal.demo ? "Demo role" : "Designation"}: {principal.role}</span>
            <span><i className={`mr-2 inline-block h-1.5 w-1.5 rounded-full ${error ? "bg-amber-400" : "bg-emerald-400"}`} />{error ? "Data access issue" : `${principal.scope === "org" ? "Organization-wide" : principal.scope === "department" ? principal.department : "Assigned trainer"} scope`}</span>
          </footer>
        </div>
      </div>

      {mobile && <div className="fixed inset-0 z-40 md:hidden"><button aria-label="Close navigation" className="absolute inset-0 bg-black/50" onClick={() => setMobile(false)} /><aside aria-label="Mobile navigation" className="mobile-nav-panel relative h-full w-[85vw] max-w-[300px] overflow-y-auto border-r border-[#262B38] bg-[#0F1117] p-4 sm:p-5"><div className="mb-5 flex items-center justify-between text-white"><b>TrainPulse OS</b><button aria-label="Close menu" className="rounded-lg p-2 text-slate-500 hover:bg-white/[.05]" onClick={() => setMobile(false)}><X /></button></div><nav className="space-y-1">{mobileItems.map(({ label, icon: Icon }) => <button key={label} onClick={() => navigate(label)} aria-current={active === label ? "page" : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm ${active === label ? "bg-[#FF5A36]/10 text-[#FF8A70]" : "text-slate-400 hover:bg-white/[.04]"}`}><Icon size={17} />{label}</button>)}</nav></aside></div>}
      {principal.modules.includes("ai_reports") && <button onClick={() => setDrawer(true)} className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF5A36] to-[#00E5B0] px-3 py-3 text-xs font-semibold text-[#0F1117] shadow-xl hover:-translate-y-1 sm:bottom-6 sm:right-6 sm:px-4 sm:text-sm"><Sparkles size={17} /><span className="sm:hidden">AI Reports</span><span className="hidden sm:inline">AI Excel Reports</span></button>}
      <AIReportDrawer key={principal.role} open={drawer} onClose={() => setDrawer(false)} token={token} actor={principal.display_name} />
      <SupportCenter open={supportOpen} onClose={closeSupport} token={token} principal={principal} />
    </div>
  );
}
