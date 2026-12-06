import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  Clock,
  FileDown,
  FileSpreadsheet,
  FileText,
  GitBranch,
  LogOut,
  Menu,
  Package,
  ScanLine,
  Users,
  X,
} from 'lucide-react';
import {
  DESK_ID,
  DISTRICT_NAME,
  OFFICE_NAME,
  PORTAL_TITLE,
  STAKEHOLDER_UNITS,
  type AccessLevel,
  type StakeholderUnit,
} from './types/caa';
import { useCaaDesk } from './hooks/useCaaDesk';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OverviewDashboard } from './components/OverviewDashboard';
import { DeoEntryPortal } from './components/DeoEntryPortal';
import { DeoSchedulerView } from './components/DeoSchedulerView';
import { PipelineBoard } from './components/PipelineBoard';
import { DispatchLotsView } from './components/DispatchLotsView';
import { ShiftsHandoverView } from './components/ShiftsHandoverView';
import { ExcelMappingStudio } from './components/ExcelMappingStudio';
import { SituationReportView } from './components/SituationReportView';
import { UserPasswordPanel } from './components/UserPasswordPanel';
import { UserManualView } from './components/UserManualView';
import { exportSituationReportPdf } from './lib/sitrepPdf';

type NavTab =
  | 'overview'
  | 'deo-entry'
  | 'deo-schedule'
  | 'pipeline'
  | 'dispatch'
  | 'shifts'
  | 'excel'
  | 'sitrep'
  | 'users'
  | 'manual';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: AccessLevel[];
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Analytics Overview', icon: BarChart3, roles: ['admin', 'full', 'view', 'deo'] },
  { id: 'deo-entry', label: 'DEO Entry (Scan/Upload)', icon: ScanLine, roles: ['deo', 'admin', 'full'] },
  { id: 'deo-schedule', label: 'DEO Shift Schedule', icon: CalendarClock, roles: ['admin', 'full', 'view', 'deo'] },
  { id: 'pipeline', label: '6-Stage Pipeline', icon: GitBranch, roles: ['admin', 'full', 'view'] },
  { id: 'dispatch', label: 'Dispatch Lots', icon: Package, roles: ['admin', 'full', 'view'] },
  { id: 'shifts', label: '24×7 Shifts & Handover', icon: Clock, roles: ['admin', 'full', 'view'] },
  { id: 'excel', label: 'Excel Data Mapping', icon: FileSpreadsheet, roles: ['admin', 'full', 'view'] },
  { id: 'sitrep', label: 'Situation Report (SITREP)', icon: FileText, roles: ['admin', 'full', 'view', 'deo'] },
  { id: 'users', label: 'User Management', icon: Users, roles: ['admin'] },
  { id: 'manual', label: 'User Manual', icon: BookOpen, roles: ['admin', 'full', 'view', 'deo'] },
];

function CaaMonitoringPortal() {
  const ctx = useCaaDesk();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = useMemo(() => {
    if (!ctx.session) return [];
    const role = ctx.session.accessLevel;
    const filtered = ALL_NAV_ITEMS.filter((item) => {
      if (item.id === 'users') return ctx.isAdmin;
      return item.roles.includes(role);
    });
    // Place DEO Entry first when logged in as DEO
    if (role === 'deo') {
      return [
        ...filtered.filter((i) => i.id === 'deo-entry'),
        ...filtered.filter((i) => i.id !== 'deo-entry'),
      ];
    }
    return filtered;
  }, [ctx.session, ctx.isAdmin]);

  useEffect(() => {
    if (!ctx.session) return;
    if (ctx.session.accessLevel === 'deo') {
      setActiveTab('deo-entry');
    } else {
      setActiveTab('overview');
    }
  }, [ctx.session?.accountId, ctx.session?.accessLevel]);

  useEffect(() => {
    if (!ctx.token) return;
    void ctx.refreshDeskState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  if (!ctx.token || !ctx.session) {
    return (
      <AuthGate
        statusLoading={ctx.statusLoading}
        authStatus={ctx.authStatus}
        redirectedFromOldUrl={ctx.redirectedFromOldUrl}
        onDismissRedirectBanner={ctx.dismissRedirectBanner}
        onLogin={ctx.loginWithAccount}
      />
    );
  }

  const currentNav =
    visibleNavItems.find((item) => item.id === activeTab) ?? visibleNavItems[0] ?? ALL_NAV_ITEMS[0];
  const openLotCount = ctx.dispatchLots.filter(
    (l) => l.status === 'dispatched' || l.status === 'in_transit'
  ).length;
  const officerDisplayName =
    ctx.session.accessLevel === 'deo' && ctx.session.deoName
      ? `${ctx.session.deoName} (DEO · ${ctx.session.deoShift})`
      : ctx.session.displayName;

  const accessSummary = ctx.isAdmin
    ? 'Super Admin (All Access)'
    : ctx.isFullAccess
    ? 'Operational Editor'
    : ctx.isDeo
    ? 'DEO Entry Only'
    : 'View Only';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation (264px) */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#0F172A] text-slate-200 flex flex-col justify-between shrink-0 transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* Brand Header */}
          <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-white leading-snug">
                {PORTAL_TITLE}
              </div>
              <div className="text-xs text-slate-400 truncate mt-0.5">
                {OFFICE_NAME}, {DISTRICT_NAME}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Navigation Links */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = currentNav.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'dispatch' && openLotCount > 0 && (
                    <span className="text-xs font-mono text-amber-300">{openLotCount}</span>
                  )}
                  {item.id === 'deo-schedule' && ctx.deoSchedules.length > 0 && (
                    <span className="text-xs font-mono text-slate-400">
                      {ctx.deoSchedules.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Officer Profile & Unit Switcher */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          {ctx.isFullAccess ? (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Active Reporting Unit
              </label>
              <select
                value={ctx.activeUnit}
                onChange={(e) => ctx.setActiveUnit(e.target.value as StakeholderUnit)}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 text-slate-100 rounded-md focus:outline-none focus:border-blue-500"
              >
                {STAKEHOLDER_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-xs text-slate-400">
              Access: <span className="text-slate-100 font-medium">{accessSummary}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{officerDisplayName}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {ctx.session.roleTitle} · <span className="font-mono">{DESK_ID}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={ctx.logout}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on Left, Primary Export Action on Right */}
        <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-5 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                {PORTAL_TITLE}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {officerDisplayName}
            </span>
            <button
              type="button"
              onClick={() =>
                exportSituationReportPdf({
                  desk: ctx.desk,
                  lots: ctx.dispatchLots,
                  shiftLogs: ctx.shiftLogs,
                  handovers: ctx.handovers,
                  deoSchedules: ctx.deoSchedules,
                  generatedBy: officerDisplayName,
                  activeUnit: ctx.activeUnit,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export SITREP PDF
            </button>
          </div>
        </header>

        {/* Active Section Viewport */}
        <main className="flex-1 p-5 lg:p-8 max-w-[1440px] w-full mx-auto">
          {!ctx.deskLoaded ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse"
                >
                  <div className="h-3 w-28 bg-slate-200 rounded" />
                  <div className="h-6 w-36 bg-slate-200 rounded mt-4" />
                  <div className="h-3 w-40 bg-slate-100 rounded mt-3" />
                </div>
              ))}
            </div>
          ) : (
            <>
              {currentNav.id === 'overview' && (
                <OverviewDashboard
                  desk={ctx.desk}
                  dispatchLots={ctx.dispatchLots}
                  shiftLogs={ctx.shiftLogs}
                  handovers={ctx.handovers}
                  deoSchedules={ctx.deoSchedules}
                  excelImports={ctx.excelImports}
                  accessLevel={ctx.session.accessLevel}
                  onNavigate={(tab) => setActiveTab(tab as NavTab)}
                />
              )}

              {currentNav.id === 'deo-entry' && (ctx.isDeo || ctx.isFullAccess) && (
                <DeoEntryPortal
                  token={ctx.token}
                  session={ctx.session}
                  desk={ctx.desk}
                  deoSchedules={ctx.deoSchedules}
                  shiftLogs={ctx.shiftLogs}
                  onDataChanged={ctx.refreshDeskState}
                />
              )}

              {currentNav.id === 'deo-schedule' && (
                <DeoSchedulerView
                  token={ctx.token}
                  session={ctx.session}
                  canEdit={ctx.isFullAccess}
                  deoSchedules={ctx.deoSchedules}
                  onDataChanged={ctx.refreshDeskState}
                />
              )}

              {currentNav.id === 'pipeline' && !ctx.isDeo && (
                <PipelineBoard
                  token={ctx.token}
                  desk={ctx.desk}
                  activeUnit={ctx.activeUnit}
                  canEdit={ctx.isFullAccess}
                  isAdmin={ctx.isAdmin}
                  onDataChanged={ctx.refreshDeskState}
                />
              )}

              {currentNav.id === 'dispatch' && !ctx.isDeo && (
                <DispatchLotsView
                  token={ctx.token}
                  activeUnit={ctx.activeUnit}
                  canEdit={ctx.isFullAccess}
                  isAdmin={ctx.isAdmin}
                  lots={ctx.dispatchLots}
                  onDataChanged={ctx.refreshDeskState}
                />
              )}

              {currentNav.id === 'shifts' && !ctx.isDeo && (
                <ShiftsHandoverView
                  token={ctx.token}
                  desk={ctx.desk}
                  activeUnit={ctx.activeUnit}
                  canEdit={ctx.isFullAccess}
                  isAdmin={ctx.isAdmin}
                  shiftLogs={ctx.shiftLogs}
                  handovers={ctx.handovers}
                  onDataChanged={ctx.refreshDeskState}
                />
              )}

              {currentNav.id === 'excel' && !ctx.isDeo && (
                <ExcelMappingStudio
                  token={ctx.token}
                  activeUnit={ctx.activeUnit}
                  canEdit={ctx.isFullAccess}
                  isAdmin={ctx.isAdmin}
                  excelImports={ctx.excelImports}
                  archivedRecordTotal={ctx.archivedRecordTotal}
                  onDataChanged={ctx.refreshDeskState}
                />
              )}

              {currentNav.id === 'sitrep' && (
                <SituationReportView
                  desk={ctx.desk}
                  lots={ctx.dispatchLots}
                  shiftLogs={ctx.shiftLogs}
                  handovers={ctx.handovers}
                  deoSchedules={ctx.deoSchedules}
                  officerName={officerDisplayName}
                  activeUnit={ctx.activeUnit}
                />
              )}

              {currentNav.id === 'users' && ctx.isAdmin && (
                <UserPasswordPanel
                  token={ctx.token}
                  currentAccountId={ctx.session.accountId}
                  activeUnit={ctx.activeUnit}
                  setActiveUnit={ctx.setActiveUnit}
                  portalUrl={ctx.portalUrl}
                  onPortalUrlChanged={(next) => ctx.applyPortalUrlUpdate(next)}
                  onUsersChanged={() => void ctx.refreshAuthStatus()}
                />
              )}

              {currentNav.id === 'manual' && (
                <UserManualView
                  accessLevel={ctx.session.accessLevel}
                  displayName={officerDisplayName}
                  onNavigate={(tab) => setActiveTab(tab as NavTab)}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CaaMonitoringPortal />
    </ErrorBoundary>
  );
}
