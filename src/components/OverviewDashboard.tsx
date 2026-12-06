import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  PackageCheck,
  Plus,
  ScanLine,
} from 'lucide-react';
import {
  PIPELINE_STAGES,
  formatReportDateDisplay,
  type AccessLevel,
  type DeoSchedule,
  type DeskState,
  type DispatchLot,
  type ExcelImportRecord,
  type ShiftHandover,
  type ShiftLog,
} from '../types/caa';

interface OverviewDashboardProps {
  desk: DeskState;
  dispatchLots: DispatchLot[];
  shiftLogs: ShiftLog[];
  handovers: ShiftHandover[];
  deoSchedules: DeoSchedule[];
  excelImports: ExcelImportRecord[];
  accessLevel: AccessLevel;
  onNavigate: (tab: string) => void;
}

const ATTENDANCE_PIE_COLORS = ['#2563EB', '#0D9488', '#CBD5E1'];

export function OverviewDashboard({
  desk,
  dispatchLots,
  shiftLogs,
  handovers,
  deoSchedules,
  excelImports,
  accessLevel,
  onNavigate,
}: OverviewDashboardProps) {
  const canFullEdit = accessLevel === 'admin' || accessLevel === 'full';
  const isDeo = accessLevel === 'deo';

  const combinedTotal = desk.suboorBaselineTotal + desk.sakshamBaselineTotal;
  const combinedAttended = desk.suboorBaselineAttended + desk.sakshamBaselineAttended;
  const combinedAbsent = Math.max(0, combinedTotal - combinedAttended);
  const suboorAttendRate = (
    (desk.suboorBaselineAttended / Math.max(1, desk.suboorBaselineTotal)) *
    100
  ).toFixed(2);
  const sakshamAttendRate = (
    (desk.sakshamBaselineAttended / Math.max(1, desk.sakshamBaselineTotal)) *
    100
  ).toFixed(2);
  const combinedAttendRate = ((combinedAttended / Math.max(1, combinedTotal)) * 100).toFixed(2);

  const combinedForwardedDm = desk.suboorForwardedDm + desk.sakshamForwardedDm;
  const dmCompletionPct = ((combinedForwardedDm / Math.max(1, combinedAttended)) * 100).toFixed(1);

  const openLots = dispatchLots.filter((l) => l.status === 'dispatched' || l.status === 'in_transit');
  const openLotFiles = openLots.reduce((sum, l) => sum + l.fileCount, 0);
  const acknowledgedLots = dispatchLots.filter((l) => l.status === 'acknowledged').length;

  const totalDeoTarget = deoSchedules.reduce((s, d) => s + d.assignedFiles, 0);
  const totalDeoCompleted = deoSchedules.reduce((s, d) => s + d.completedFiles, 0);
  const deoScanDone = deoSchedules.reduce((s, d) => s + (d.scannedFiles ?? 0), 0);
  const deoScanTarget = deoSchedules.reduce((s, d) => s + (d.assignedScanning ?? 0), 0);
  const deoUploadDone = deoSchedules.reduce((s, d) => s + (d.uploadedFiles ?? 0), 0);
  const deoUploadTarget = deoSchedules.reduce((s, d) => s + (d.assignedUploading ?? 0), 0);
  const deoFwdDone = deoSchedules.reduce((s, d) => s + (d.forwardedFiles ?? 0), 0);
  const deoFwdTarget = deoSchedules.reduce((s, d) => s + (d.assignedForwarding ?? 0), 0);

  const pipelineChartData = useMemo(() => {
    return PIPELINE_STAGES.map((stage) => ({
      stage: stage.shortLabel,
      fullStage: stage.label,
      colorHex: stage.colorHex,
      'Mohd Suboor Khan, IAS': desk[stage.suboorField],
      'Saksham Bhatia, IAS': desk[stage.sakshamField],
      Combined: desk[stage.suboorField] + desk[stage.sakshamField],
    }));
  }, [desk]);

  const attendancePieData = useMemo(
    () => [
      { name: 'Suboor Khan Attended', value: desk.suboorBaselineAttended },
      { name: 'Saksham Bhatia Attended', value: desk.sakshamBaselineAttended },
      { name: 'Absent / Unattended', value: combinedAbsent },
    ],
    [desk.suboorBaselineAttended, desk.sakshamBaselineAttended, combinedAbsent]
  );

  const shiftChartData = useMemo(() => {
    const byDate = new Map<string, { date: string; Morning: number; Evening: number; Night: number }>();
    shiftLogs.forEach((log) => {
      const entry = byDate.get(log.logDate) ?? {
        date: log.logDate,
        Morning: 0,
        Evening: 0,
        Night: 0,
      };
      entry[log.shift] += log.filesProcessed;
      byDate.set(log.logDate, entry);
    });
    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);
  }, [shiftLogs]);

  const queueAnalysis = useMemo(() => {
    const totals = PIPELINE_STAGES.map((s) => desk[s.suboorField] + desk[s.sakshamField]);
    return PIPELINE_STAGES.map((stage, idx) => {
      const upstream = idx === 0 ? combinedAttended : totals[idx - 1];
      const current = totals[idx];
      const pending = Math.max(0, upstream - current);
      const rate = ((current / Math.max(1, combinedAttended)) * 100).toFixed(1);
      return {
        order: stage.order,
        label: stage.label,
        ownerUnit: stage.ownerUnit,
        colorHex: stage.colorHex,
        completed: current,
        pendingFromPrev: pending,
        pctOfAttended: rate,
      };
    });
  }, [desk, combinedAttended]);

  const latestHandover = handovers[0] ?? null;
  const suboorLatestImport = excelImports.find((imp) => imp.iasOfficer === 'suboor');
  const sakshamLatestImport = excelImports.find((imp) => imp.iasOfficer === 'saksham');

  return (
    <div className="space-y-6">
      {/* Row 1: 4-Column Multicolor Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-blue-700">Combined IAS Hearing Baseline</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {combinedAttended.toLocaleString('en-IN')}
            <span className="text-sm font-normal text-slate-500">
              {' '}
              / {combinedTotal.toLocaleString('en-IN')}
            </span>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Attended {combinedAttendRate}% · Absent {combinedAbsent.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-emerald-700">Forwarded to DM, Nadia (Stage 6)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {combinedForwardedDm.toLocaleString('en-IN')}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {dmCompletionPct}% of attended baseline cleared to DM Office
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-violet-700">DEO Shift Schedule & Targets</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {totalDeoCompleted.toLocaleString('en-IN')}
            <span className="text-sm font-normal text-slate-500">
              {' '}
              / {totalDeoTarget.toLocaleString('en-IN')}
            </span>
          </p>
          <p className="mt-2 text-[11px] font-mono tabular-nums text-slate-600">
            Scan {deoScanDone}/{deoScanTarget} · Up {deoUploadDone}/{deoUploadTarget} · Fwd{' '}
            {deoFwdDone}/{deoFwdTarget}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-amber-700">Dispatch Lots & Active Shift</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{desk.activeShift} Shift</p>
          <p className="mt-2 text-xs text-slate-500 truncate">
            {openLots.length} open lots ({openLotFiles.toLocaleString('en-IN')} files) ·{' '}
            {acknowledgedLots} ack
          </p>
        </div>
      </div>

      {/* Quick Action Bar for DEO or Executive Report Shortcut */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600">
          Report Date (Locked):{' '}
          <strong className="text-slate-900">{formatReportDateDisplay(desk.reportDate)}</strong> ·
          Last saved by <strong className="text-slate-900">{desk.lastUpdatedBy}</strong> (
          {desk.lastUpdatedUnit})
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isDeo && (
            <button
              type="button"
              onClick={() => onNavigate('deo-entry')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
            >
              <ScanLine className="w-3.5 h-3.5" />
              Enter Scanning / Uploading
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('deo-schedule')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            DEO Shift Roster
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sitrep')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Multicolor SITREP & PDF
          </button>
        </div>
      </div>

      {/* Row 2: Multicolor Charts Grid — 6-Stage Pipeline + IAS Attendance Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                6-Stage File Movement Pipeline Comparison
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Officer-wise progress from Scanning through Forwarded to DM, Nadia
              </p>
            </div>
            {!isDeo && (
              <button
                type="button"
                onClick={() => onNavigate('pipeline')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap"
              >
                Open Pipeline
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  dataKey="Mohd Suboor Khan, IAS"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="Saksham Bhatia, IAS"
                  fill="#0D9488"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">
              IAS Hearing Attendance Split
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {combinedAttended.toLocaleString('en-IN')} Attended vs{' '}
              {combinedAbsent.toLocaleString('en-IN')} Absent across{' '}
              {combinedTotal.toLocaleString('en-IN')} hearings
            </p>
          </div>
          <div className="h-60 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={attendancePieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {attendancePieData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={ATTENDANCE_PIE_COLORS[idx % ATTENDANCE_PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown) => Number(value).toLocaleString('en-IN')}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Multicolor Combined Stage Totals Chart + 24x7 Shift Throughput */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Combined Volume by Pipeline Stage
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Color-coded funnel across all 6 workflow stages
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Combined" radius={[4, 4, 0, 0]} maxBarSize={38}>
                  {pipelineChartData.map((entry) => (
                    <Cell key={entry.stage} fill={entry.colorHex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">24×7 Shift Throughput</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Files processed by Morning (Blue), Evening (Amber), and Night (Violet) shifts
              </p>
            </div>
            {canFullEdit && (
              <button
                type="button"
                onClick={() => onNavigate('shifts')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap"
              >
                Log Movement
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {shiftChartData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm font-medium text-slate-700">No shift movements recorded yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Once DEOs or Admin log Morning, Evening, or Night shift figures, live stacked bars
                will appear here.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={shiftChartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar dataKey="Morning" stackId="s" fill="#2563EB" maxBarSize={32} />
                  <Bar dataKey="Evening" stackId="s" fill="#D97706" maxBarSize={32} />
                  <Bar dataKey="Night" stackId="s" fill="#7C3AED" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Completed IAS Baselines Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Completed IAS Hearing Baselines & Excel Sync Status
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Official Ranaghat-I BDO hearing denominators for all downstream 6-stage movement
              tracking
            </p>
          </div>
          {!isDeo && (
            <button
              type="button"
              onClick={() => onNavigate('excel')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {canFullEdit ? 'Import / Map IAS Excel Files' : 'Open Excel Registry'}
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 font-medium">
                <th className="text-left py-3 px-6">Hearing Officer</th>
                <th className="text-right py-3 px-4">Total Hearings</th>
                <th className="text-right py-3 px-4">Attended</th>
                <th className="text-right py-3 px-4">Absent</th>
                <th className="text-right py-3 px-4">Attendance %</th>
                <th className="text-right py-3 px-4">Scanned</th>
                <th className="text-right py-3 px-4">Uploaded / SIB</th>
                <th className="text-right py-3 px-4">Forwarded DM</th>
                <th className="text-left py-3 px-6">Latest Excel Integration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr className="hover:bg-slate-50/70">
                <td className="py-3.5 px-6 font-medium text-blue-800">Mohd Suboor Khan, IAS</td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                  {desk.suboorBaselineTotal.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                  {desk.suboorBaselineAttended.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500">
                  {(desk.suboorBaselineTotal - desk.suboorBaselineAttended).toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                  {suboorAttendRate}%
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-blue-700">
                  {desk.suboorScanning.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-700">
                  {desk.suboorUploading.toLocaleString('en-IN')} /{' '}
                  {desk.suboorForwardedSib.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                  {desk.suboorForwardedDm.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-6 text-xs text-slate-600">
                  {suboorLatestImport ? (
                    <span>
                      {suboorLatestImport.fileName} ·{' '}
                      {suboorLatestImport.totalRows.toLocaleString('en-IN')} rows
                    </span>
                  ) : (
                    <span className="text-slate-400">Awaiting Excel upload</span>
                  )}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-3.5 px-6 font-medium text-teal-800">Saksham Bhatia, IAS</td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                  {desk.sakshamBaselineTotal.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                  {desk.sakshamBaselineAttended.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500">
                  {(desk.sakshamBaselineTotal - desk.sakshamBaselineAttended).toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                  {sakshamAttendRate}%
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-blue-700">
                  {desk.sakshamScanning.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-700">
                  {desk.sakshamUploading.toLocaleString('en-IN')} /{' '}
                  {desk.sakshamForwardedSib.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                  {desk.sakshamForwardedDm.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-6 text-xs text-slate-600">
                  {sakshamLatestImport ? (
                    <span>
                      {sakshamLatestImport.fileName} ·{' '}
                      {sakshamLatestImport.totalRows.toLocaleString('en-IN')} rows
                    </span>
                  ) : (
                    <span className="text-slate-400">Awaiting Excel upload</span>
                  )}
                </td>
              </tr>
              <tr className="bg-slate-50/80 font-semibold">
                <td className="py-3.5 px-6 text-slate-900">Combined Desk Total</td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                  {combinedTotal.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                  {combinedAttended.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600">
                  {combinedAbsent.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                  {combinedAttendRate}%
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-blue-800">
                  {(desk.suboorScanning + desk.sakshamScanning).toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-800">
                  {(desk.suboorUploading + desk.sakshamUploading).toLocaleString('en-IN')} /{' '}
                  {(desk.suboorForwardedSib + desk.sakshamForwardedSib).toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-800">
                  {combinedForwardedDm.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-6 text-xs font-normal text-slate-500">
                  {excelImports.length} import session{excelImports.length === 1 ? '' : 's'} logged
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Row 5: Stage Backlog Table & Latest Shift Handover Briefing */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Stage-by-Stage Pending Queue & Bottlenecks
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Calculated gap from preceding stage against the{' '}
              {combinedAttended.toLocaleString('en-IN')} attended baseline
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 font-medium">
                  <th className="text-left py-2.5 px-6">Stage</th>
                  <th className="text-left py-2.5 px-4">Responsible Unit</th>
                  <th className="text-right py-2.5 px-4">Completed</th>
                  <th className="text-right py-2.5 px-4">Pending Queue</th>
                  <th className="text-right py-2.5 px-6">% Attended</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {queueAnalysis.map((row) => (
                  <tr key={row.order} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-medium text-slate-900">
                      <span className="font-mono mr-1.5" style={{ color: row.colorHex }}>
                        0{row.order}.
                      </span>
                      {row.label}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{row.ownerUnit}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {row.completed.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                      {row.pendingFromPrev.toLocaleString('en-IN')}
                    </td>
                    <td
                      className="py-3 px-6 text-right font-mono tabular-nums font-semibold"
                      style={{ color: row.colorHex }}
                    >
                      {row.pctOfAttended}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">
                Latest Shift Handover Briefing
              </h2>
              {!isDeo && (
                <button
                  type="button"
                  onClick={() => onNavigate('shifts')}
                  className="text-xs font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap"
                >
                  All Handovers
                </button>
              )}
            </div>

            {latestHandover ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono text-slate-800">{latestHandover.handoverDate}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-800">
                    {latestHandover.outgoingShift} → {latestHandover.incomingShift}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{latestHandover.unit}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      latestHandover.status === 'acknowledged'
                        ? 'font-semibold text-emerald-700'
                        : 'font-semibold text-amber-700'
                    }
                  >
                    {latestHandover.status === 'acknowledged'
                      ? 'Acknowledged'
                      : 'Pending Acknowledgement'}
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Shift Summary</p>
                    <p className="mt-1 text-slate-800 leading-relaxed">
                      {latestHandover.summaryNotes}
                    </p>
                  </div>
                  {latestHandover.bottlenecks && (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Bottlenecks Flagged</p>
                      <p className="mt-1 text-slate-700">{latestHandover.bottlenecks}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-medium text-slate-500">Next Shift Action Items</p>
                    <p className="mt-1 text-slate-800">{latestHandover.nextShiftActions}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Pending Priority Files:{' '}
                    <strong className="font-mono text-slate-900">
                      {latestHandover.pendingPriorityCount.toLocaleString('en-IN')}
                    </strong>
                  </span>
                  <span>Handed over by {latestHandover.outgoingByName}</span>
                </div>
              </div>
            ) : (
              <div className="mt-6 py-8 text-center border border-dashed border-slate-200 rounded-lg px-4">
                <ClipboardCheck className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">No shift handover briefing yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Submit a Morning, Evening, or Night handover to coordinate pending priority files
                  and open dispatch memos.
                </p>
                {canFullEdit && (
                  <button
                    type="button"
                    onClick={() => onNavigate('shifts')}
                    className="mt-4 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors"
                  >
                    Create Handover Briefing
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <PackageCheck className="w-4 h-4 text-slate-500" />
              <span>{openLots.length} open dispatch lots awaiting acknowledgement</span>
            </div>
            {!isDeo && (
              <button
                type="button"
                onClick={() => onNavigate('dispatch')}
                className="text-xs font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap"
              >
                Open Lot Register
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
