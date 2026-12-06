import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileUp,
  Pencil,
  Plus,
  Save,
  ScanLine,
  X,
} from 'lucide-react';
import {
  DEO_DUTY_TYPES,
  IAS_BASELINES,
  SHIFTS,
  formatOfficerName,
  getTodayIsoDate,
  type AuthSession,
  type DeoDutyType,
  type DeoSchedule,
  type DeoScheduleStatus,
  type IasOfficerKey,
  type LotOfficerKey,
  type ShiftName,
} from '../types/caa';
import { apiClient } from '../lib/apiClient';

interface DeoSchedulerViewProps {
  token: string;
  session: AuthSession;
  canEdit: boolean;
  deoSchedules: DeoSchedule[];
  onDataChanged: () => Promise<void>;
}

const STATUS_STYLE: Record<DeoScheduleStatus, { label: string; tone: string }> = {
  scheduled: { label: 'Scheduled', tone: 'text-blue-700' },
  on_duty: { label: 'On Duty', tone: 'text-amber-700' },
  completed: { label: 'Completed', tone: 'text-emerald-700' },
};

export function DeoSchedulerView({
  token,
  session,
  canEdit,
  deoSchedules,
  onDataChanged,
}: DeoSchedulerViewProps) {
  const isDeoUser = session.accessLevel === 'deo';
  const showLeftPanel = canEdit || isDeoUser;

  const [panelMode, setPanelMode] = useState<'schedule' | 'entry'>(
    canEdit ? 'schedule' : 'entry'
  );
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftName>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Create / Modify Schedule Form State (Admin / BDMO)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scheduleDate, setScheduleDate] = useState(getTodayIsoDate());
  const [deoName, setDeoName] = useState('');
  const [shift, setShift] = useState<ShiftName>('Morning');
  const [duties, setDuties] = useState<DeoDutyType[]>(['Scanning', 'Uploading', 'Forwarding']);
  const [iasOfficer, setIasOfficer] = useState<LotOfficerKey>('suboor');
  const [assignedScanning, setAssignedScanning] = useState('100');
  const [assignedUploading, setAssignedUploading] = useState('100');
  const [assignedForwarding, setAssignedForwarding] = useState('100');
  const [scannedFiles, setScannedFiles] = useState('0');
  const [uploadedFiles, setUploadedFiles] = useState('0');
  const [forwardedFiles, setForwardedFiles] = useState('0');
  const [editStatus, setEditStatus] = useState<DeoScheduleStatus>('scheduled');
  const [workstation, setWorkstation] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Integrated DEO Scanning / Uploading Entry Form State
  const [entryDate, setEntryDate] = useState(getTodayIsoDate());
  const [entryDeoName, setEntryDeoName] = useState(session.deoName || session.displayName);
  const [entryShift, setEntryShift] = useState<ShiftName>(session.deoShift || 'Morning');
  const [entryOfficer, setEntryOfficer] = useState<IasOfficerKey>('suboor');
  const [entryStage, setEntryStage] = useState<'scanning' | 'uploading'>('scanning');
  const [entryQty, setEntryQty] = useState('');
  const [entryMemo, setEntryMemo] = useState('');
  const [entryRemarks, setEntryRemarks] = useState('');
  const [entrySaving, setEntrySaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setScheduleDate(getTodayIsoDate());
    setDeoName('');
    setShift('Morning');
    setDuties(['Scanning', 'Uploading', 'Forwarding']);
    setIasOfficer('suboor');
    setAssignedScanning('100');
    setAssignedUploading('100');
    setAssignedForwarding('100');
    setScannedFiles('0');
    setUploadedFiles('0');
    setForwardedFiles('0');
    setEditStatus('scheduled');
    setWorkstation('');
    setRemarks('');
  };

  const startModify = (item: DeoSchedule) => {
    setPanelMode('schedule');
    setEditingId(item.id);
    setScheduleDate(item.scheduleDate);
    setDeoName(item.deoName);
    setShift(item.shift);
    setDuties([...item.duties]);
    setIasOfficer(item.iasOfficer);
    setAssignedScanning(String(item.assignedScanning ?? 0));
    setAssignedUploading(String(item.assignedUploading ?? 0));
    setAssignedForwarding(String(item.assignedForwarding ?? 0));
    setScannedFiles(String(item.scannedFiles ?? 0));
    setUploadedFiles(String(item.uploadedFiles ?? 0));
    setForwardedFiles(String(item.forwardedFiles ?? 0));
    setEditStatus(item.status);
    setWorkstation(item.workstation || '');
    setRemarks(item.remarks || '');
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEntryForSchedule = (item: DeoSchedule) => {
    setPanelMode('entry');
    setEditingId(null);
    setEntryDate(item.scheduleDate);
    setEntryDeoName(isDeoUser ? session.deoName || session.displayName : item.deoName);
    setEntryShift(isDeoUser ? session.deoShift || item.shift : item.shift);
    setEntryOfficer(item.iasOfficer === 'saksham' ? 'saksham' : 'suboor');
    if ((item.assignedUploading ?? 0) > 0 && (item.assignedScanning ?? 0) === 0) {
      setEntryStage('uploading');
    } else {
      setEntryStage('scanning');
    }
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleDuty = (duty: DeoDutyType) => {
    setDuties((prev) =>
      prev.includes(duty) ? prev.filter((d) => d !== duty) : [...prev, duty]
    );
  };

  const filtered = useMemo(() => {
    return deoSchedules.filter((s) => {
      if (shiftFilter !== 'all' && s.shift !== shiftFilter) return false;
      if (dateFilter && s.scheduleDate !== dateFilter) return false;
      return true;
    });
  }, [deoSchedules, shiftFilter, dateFilter]);

  const sumScanTarget = filtered.reduce((acc, s) => acc + (s.assignedScanning ?? 0), 0);
  const sumScanDone = filtered.reduce((acc, s) => acc + (s.scannedFiles ?? 0), 0);
  const sumUploadTarget = filtered.reduce((acc, s) => acc + (s.assignedUploading ?? 0), 0);
  const sumUploadDone = filtered.reduce((acc, s) => acc + (s.uploadedFiles ?? 0), 0);
  const sumFwdTarget = filtered.reduce((acc, s) => acc + (s.assignedForwarding ?? 0), 0);
  const sumFwdDone = filtered.reduce((acc, s) => acc + (s.forwardedFiles ?? 0), 0);

  const morningCount = filtered.filter((s) => s.shift === 'Morning').length;
  const eveningCount = filtered.filter((s) => s.shift === 'Evening').length;
  const nightCount = filtered.filter((s) => s.shift === 'Night').length;

  const parsedEntryQty = parseInt(entryQty || '0', 10) || 0;

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip: Separate Scanned, Uploaded & Forwarded Targets vs Done */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Scheduled DEO Shifts</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {filtered.length.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Morning: {morningCount} · Evening: {eveningCount} · Night: {nightCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-blue-700">Scanned (Done / Target)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-700">
            {sumScanDone.toLocaleString('en-IN')}
            <span className="text-sm font-normal text-slate-500">
              {' '}
              / {sumScanTarget.toLocaleString('en-IN')}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {sumScanTarget > 0 ? `${((sumScanDone / sumScanTarget) * 100).toFixed(1)}%` : '0%'}{' '}
            Scanning target achieved
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-cyan-700">Uploaded (Done / Target)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-cyan-700">
            {sumUploadDone.toLocaleString('en-IN')}
            <span className="text-sm font-normal text-slate-500">
              {' '}
              / {sumUploadTarget.toLocaleString('en-IN')}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {sumUploadTarget > 0
              ? `${((sumUploadDone / sumUploadTarget) * 100).toFixed(1)}%`
              : '0%'}{' '}
            Uploading target achieved
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-amber-700">Forwarded to SIB (Done / Target)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {sumFwdDone.toLocaleString('en-IN')}
            <span className="text-sm font-normal text-slate-500">
              {' '}
              / {sumFwdTarget.toLocaleString('en-IN')}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Auto-synced from DEO Uploading entries
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs font-medium flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{feedback.msg}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Column: Schedule/Modify Form OR Integrated DEO Entry Form */}
        {showLeftPanel && (
          <div
            className={`xl:col-span-4 bg-white border rounded-xl p-6 h-fit space-y-4 ${
              editingId ? 'border-[#1E3A8A] ring-1 ring-blue-100' : 'border-slate-200'
            }`}
          >
            {/* Mode Switcher for Admin / BDMO (Schedule/Modify vs Integrated DEO Entry) */}
            {canEdit && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPanelMode('schedule')}
                  className={`flex-1 py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    panelMode === 'schedule'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {editingId ? 'Modify Schedule' : 'Schedule / Target'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setPanelMode('entry');
                  }}
                  className={`flex-1 py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    panelMode === 'entry'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  DEO Scan / Upload Entry
                </button>
              </div>
            )}

            {panelMode === 'schedule' && canEdit ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {editingId ? (
                      <Pencil className="w-4 h-4 text-[#1E3A8A]" />
                    ) : (
                      <CalendarClock className="w-4 h-4 text-[#1E3A8A]" />
                    )}
                    <h2 className="text-base font-semibold text-slate-900">
                      {editingId
                        ? 'Modify Assigned DEO Schedule'
                        : 'Schedule DEO Shift & Stage Targets'}
                    </h2>
                  </div>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <form
                  className="space-y-4"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setFeedback(null);
                    const tScan = Math.max(0, parseInt(assignedScanning || '0', 10) || 0);
                    const tUpload = Math.max(0, parseInt(assignedUploading || '0', 10) || 0);
                    const tFwd = Math.max(0, parseInt(assignedForwarding || '0', 10) || 0);
                    const totalTarget = tScan + tUpload + tFwd;

                    const dScan = Math.max(0, parseInt(scannedFiles || '0', 10) || 0);
                    const dUpload = Math.max(0, parseInt(uploadedFiles || '0', 10) || 0);
                    const dFwd = Math.max(0, parseInt(forwardedFiles || '0', 10) || 0);

                    if (deoName.trim().length < 2) {
                      setFeedback({ type: 'err', msg: 'Enter the DEO name.' });
                      return;
                    }
                    if (totalTarget < 1) {
                      setFeedback({
                        type: 'err',
                        msg: 'Enter a target count (> 0) for at least one stage: Scanned, Uploaded, or Forwarded.',
                      });
                      return;
                    }

                    const activeDuties: DeoDutyType[] = Array.from(
                      new Set([
                        ...duties,
                        ...(tScan > 0 ? (['Scanning'] as DeoDutyType[]) : []),
                        ...(tUpload > 0 ? (['Uploading'] as DeoDutyType[]) : []),
                        ...(tFwd > 0 ? (['Forwarding'] as DeoDutyType[]) : []),
                      ])
                    );

                    setSaving(true);
                    try {
                      if (editingId) {
                        await apiClient.updateDeoSchedule(token, editingId, {
                          deoName: deoName.trim(),
                          shift,
                          duties: activeDuties,
                          iasOfficer,
                          assignedFiles: totalTarget,
                          assignedScanning: tScan,
                          assignedUploading: tUpload,
                          assignedForwarding: tFwd,
                          scannedFiles: dScan,
                          uploadedFiles: dUpload,
                          forwardedFiles: dFwd,
                          status: editStatus,
                          workstation: workstation.trim(),
                          remarks: remarks.trim(),
                        });
                        await onDataChanged();
                        const updatedName = deoName.trim();
                        resetForm();
                        setFeedback({
                          type: 'ok',
                          msg: `Modified DEO schedule for ${updatedName} (Scanned: ${tScan}, Uploaded: ${tUpload}, Forwarded: ${tFwd}).`,
                        });
                      } else {
                        await apiClient.createDeoSchedule(token, {
                          scheduleDate,
                          deoName: deoName.trim(),
                          shift,
                          duties: activeDuties,
                          iasOfficer,
                          assignedFiles: totalTarget,
                          assignedScanning: tScan,
                          assignedUploading: tUpload,
                          assignedForwarding: tFwd,
                          workstation: workstation.trim(),
                          remarks: remarks.trim(),
                        });
                        await onDataChanged();
                        const savedName = deoName.trim();
                        setDeoName('');
                        setWorkstation('');
                        setRemarks('');
                        setFeedback({
                          type: 'ok',
                          msg: `Scheduled ${savedName} for ${shift} Shift (Targets — Scanned: ${tScan}, Uploaded: ${tUpload}, Forwarded: ${tFwd}).`,
                        });
                      }
                    } catch (err) {
                      setFeedback({
                        type: 'err',
                        msg: err instanceof Error ? err.message : 'Unable to save schedule.',
                      });
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        {editingId ? 'Date (Locked)' : 'Date'}
                      </label>
                      <input
                        type="date"
                        required
                        disabled={Boolean(editingId)}
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                        className={`w-full px-3 py-2 text-sm font-mono border rounded-lg ${
                          editingId
                            ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                            : 'border-slate-300'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Shift
                      </label>
                      <select
                        value={shift}
                        onChange={(e) => setShift(e.target.value as ShiftName)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {SHIFTS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.id} ({s.window})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      DEO Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={deoName}
                      onChange={(e) => setDeoName(e.target.value)}
                      placeholder="e.g. Asit Kumar Saha, Suman Roy"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Separate Stage File Targets (Scanned · Uploaded · Forwarded)
                    </label>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <span className="block text-[11px] font-medium text-blue-700 mb-1">
                          Scanned Target
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={assignedScanning}
                          onChange={(e) => setAssignedScanning(e.target.value)}
                          className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <span className="block text-[11px] font-medium text-cyan-700 mb-1">
                          Uploaded Target
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={assignedUploading}
                          onChange={(e) => setAssignedUploading(e.target.value)}
                          className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <span className="block text-[11px] font-medium text-amber-700 mb-1">
                          Forwarded Target
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={assignedForwarding}
                          onChange={(e) => setAssignedForwarding(e.target.value)}
                          className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  {editingId && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Achieved Counts (Scanned · Uploaded · Forwarded)
                      </label>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <span className="block text-[11px] text-slate-500 mb-1">
                            Scanned Done
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            value={scannedFiles}
                            onChange={(e) => setScannedFiles(e.target.value)}
                            className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <span className="block text-[11px] text-slate-500 mb-1">
                            Uploaded Done
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            value={uploadedFiles}
                            onChange={(e) => setUploadedFiles(e.target.value)}
                            className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <span className="block text-[11px] text-slate-500 mb-1">
                            Forwarded Done
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            value={forwardedFiles}
                            onChange={(e) => setForwardedFiles(e.target.value)}
                            className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Duty Tags
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {DEO_DUTY_TYPES.map((duty) => {
                        const checked = duties.includes(duty);
                        return (
                          <button
                            key={duty}
                            type="button"
                            onClick={() => toggleDuty(duty)}
                            className={`py-1.5 px-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                              checked
                                ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {duty}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        IAS Lot Scope
                      </label>
                      <select
                        value={iasOfficer}
                        onChange={(e) => setIasOfficer(e.target.value as LotOfficerKey)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="suboor">Mohd Suboor Khan, IAS</option>
                        <option value="saksham">Saksham Bhatia, IAS</option>
                        <option value="combined">Combined</option>
                      </select>
                    </div>
                    {editingId ? (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Schedule Status
                        </label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as DeoScheduleStatus)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="scheduled">Scheduled</option>
                          <option value="on_duty">On Duty</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Workstation (Opt.)
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={workstation}
                          onChange={(e) => setWorkstation(e.target.value)}
                          placeholder="e.g. Laptop-1"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                    )}
                  </div>

                  {editingId && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Workstation / Scanner Desk (Opt.)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={workstation}
                        onChange={(e) => setWorkstation(e.target.value)}
                        placeholder="e.g. Laptop-1 / Scanner-A"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Duty Instructions (Opt.)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="GP file range or SIB forwarding note..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      {saving
                        ? 'Saving...'
                        : editingId
                        ? 'Save Schedule Changes'
                        : 'Assign DEO Shift Duty'}
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        onClick={resetForm}
                        className="py-2.5 px-3.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              </>
            ) : (
              /* Integrated DEO Scanning / Uploading Entry Panel */
              <>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Integrated DEO Scanning & Uploading Entry
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Updates the DEO&apos;s Scanned / Uploaded / Forwarded schedule columns, the
                    6-stage pipeline, and all SITREP reports simultaneously.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEntryStage('scanning')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      entryStage === 'scanning'
                        ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs">
                      <ScanLine className="w-4 h-4 text-blue-700" />
                      Scanned
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Updates Scanned</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEntryStage('uploading')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      entryStage === 'uploading'
                        ? 'border-cyan-700 bg-cyan-50/70 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs">
                      <FileUp className="w-4 h-4 text-cyan-700" />
                      Uploaded
                    </div>
                    <p className="text-[11px] text-cyan-800 mt-0.5">+ Auto Forwarded</p>
                  </button>
                </div>

                <form
                  className="space-y-3.5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setFeedback(null);
                    const qty = parseInt(entryQty, 10);
                    if (!Number.isFinite(qty) || qty < 1) {
                      setFeedback({
                        type: 'err',
                        msg: 'Enter a valid number of files (at least 1).',
                      });
                      return;
                    }
                    const operatorName = isDeoUser
                      ? session.deoName || session.displayName
                      : entryDeoName.trim();
                    const operatorShift = isDeoUser
                      ? session.deoShift || entryShift
                      : entryShift;

                    if (operatorName.length < 2) {
                      setFeedback({ type: 'err', msg: 'Enter the DEO operator name.' });
                      return;
                    }

                    setEntrySaving(true);
                    try {
                      const res = await apiClient.submitDeoEntry(token, {
                        logDate: entryDate,
                        iasOfficer: entryOfficer,
                        stage: entryStage,
                        filesProcessed: qty,
                        memoRef: entryMemo,
                        remarks: entryRemarks,
                        deoName: operatorName,
                        shift: operatorShift,
                      });
                      await onDataChanged();
                      setEntryQty('');
                      setEntryMemo('');
                      setEntryRemarks('');
                      setFeedback({
                        type: 'ok',
                        msg: res.autoForwardedSib
                          ? `Logged +${qty.toLocaleString('en-IN')} Uploaded & Auto-Forwarded to SIB for ${operatorName} (${IAS_BASELINES[entryOfficer].shortName}). Schedule & reports updated.`
                          : `Logged +${qty.toLocaleString('en-IN')} Scanned for ${operatorName} (${IAS_BASELINES[entryOfficer].shortName}). Schedule & reports updated.`,
                      });
                    } catch (err) {
                      setFeedback({
                        type: 'err',
                        msg: err instanceof Error ? err.message : 'Unable to save DEO entry.',
                      });
                    } finally {
                      setEntrySaving(false);
                    }
                  }}
                >
                  {!isDeoUser && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          DEO Name
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={entryDeoName}
                          onChange={(e) => setEntryDeoName(e.target.value)}
                          placeholder="Match scheduled DEO"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Shift
                        </label>
                        <select
                          value={entryShift}
                          onChange={(e) => setEntryShift(e.target.value as ShiftName)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          {SHIFTS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.id}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                      <input
                        type="date"
                        required
                        value={entryDate}
                        onChange={(e) => setEntryDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        IAS Officer
                      </label>
                      <select
                        value={entryOfficer}
                        onChange={(e) => setEntryOfficer(e.target.value as IasOfficerKey)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="suboor">Mohd Suboor Khan, IAS</option>
                        <option value="saksham">Saksham Bhatia, IAS</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {entryStage === 'scanning' ? 'Scanned Count' : 'Uploaded Count'}
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={50000}
                        value={entryQty}
                        onChange={(e) => setEntryQty(e.target.value)}
                        placeholder="Files count"
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Memo Ref (Opt.)
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={entryMemo}
                        onChange={(e) => setEntryMemo(e.target.value)}
                        placeholder="Optional ref"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {entryStage === 'uploading' && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-2">
                      <span>Automatically adds identical count to Forwarded to SIB.</span>
                      {parsedEntryQty > 0 && (
                        <span className="font-mono font-bold text-amber-800 whitespace-nowrap inline-flex items-center gap-1">
                          +{parsedEntryQty.toLocaleString('en-IN')}
                          <ArrowRight className="w-3 h-3" />
                          Fwd
                        </span>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Remarks (Opt.)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={entryRemarks}
                      onChange={(e) => setEntryRemarks(e.target.value)}
                      placeholder="Workstation or batch note"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={entrySaving}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {entrySaving
                      ? 'Submitting...'
                      : entryStage === 'uploading'
                      ? 'Submit Uploaded & Auto-Forwarded'
                      : 'Submit Scanned Count'}
                  </button>
                </form>
              </>
            )}
          </div>
        )}

        {/* Right: DEO Shift Duty Roster Table with Separate Scanned, Uploaded, Forwarded Columns */}
        <div
          className={`${
            showLeftPanel ? 'xl:col-span-8' : 'xl:col-span-12'
          } bg-white border border-slate-200 rounded-xl overflow-hidden`}
        >
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'Morning', 'Evening', 'Night'] as const).map((sh) => (
                <button
                  key={sh}
                  type="button"
                  onClick={() => setShiftFilter(sh)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    shiftFilter === sh
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sh === 'all' ? 'All Shifts' : sh}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-slate-500">
                Historical schedules retained permanently
              </span>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-2.5 py-1 text-xs font-mono border border-slate-300 rounded-lg"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="text-sm font-medium text-slate-700">No DEO shift duties scheduled yet</p>
              <p className="text-xs text-slate-500 mt-1">
                {canEdit
                  ? 'Assign DEOs to Morning, Evening, or Night shifts with separate Scanned, Uploaded, and Forwarded targets.'
                  : 'Scheduled DEO shift assignments from Admin and BDMO will appear here.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 font-medium">
                    <th className="text-left py-3 px-4">Date & Shift</th>
                    <th className="text-left py-3 px-3">DEO & IAS Lot</th>
                    <th className="text-right py-3 px-3 text-blue-700">Scanned</th>
                    <th className="text-right py-3 px-3 text-cyan-700">Uploaded</th>
                    <th className="text-right py-3 px-3 text-amber-700">Forwarded</th>
                    <th className="text-left py-3 px-3">Status</th>
                    {showLeftPanel && <th className="text-right py-3 px-4">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.map((item) => {
                    const stMeta = STATUS_STYLE[item.status];
                    const isBusy = busyId === item.id;
                    const isEditingRow = editingId === item.id;
                    const scDone = item.scannedFiles ?? 0;
                    const scTgt = item.assignedScanning ?? 0;
                    const upDone = item.uploadedFiles ?? 0;
                    const upTgt = item.assignedUploading ?? 0;
                    const fwDone = item.forwardedFiles ?? 0;
                    const fwTgt = item.assignedForwarding ?? 0;

                    return (
                      <tr
                        key={item.id}
                        className={`align-top ${
                          isEditingRow ? 'bg-blue-50/60' : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono text-xs text-slate-900">
                            {item.scheduleDate}
                          </div>
                          <div className="text-xs font-medium text-slate-600 mt-0.5">
                            {item.shift} Shift
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900 text-xs">{item.deoName}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {formatOfficerName(item.iasOfficer)}
                            {item.workstation ? ` · ${item.workstation}` : ''}
                          </div>
                          {item.remarks && (
                            <div className="text-[11px] text-slate-500 mt-0.5 max-w-[180px]">
                              {item.remarks}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          <span className="font-semibold text-blue-700">
                            {scDone.toLocaleString('en-IN')}
                          </span>
                          <span className="text-slate-400">
                            {' '}
                            / {scTgt.toLocaleString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          <span className="font-semibold text-cyan-800">
                            {upDone.toLocaleString('en-IN')}
                          </span>
                          <span className="text-slate-400">
                            {' '}
                            / {upTgt.toLocaleString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          <span className="font-semibold text-amber-700">
                            {fwDone.toLocaleString('en-IN')}
                          </span>
                          <span className="text-slate-400">
                            {' '}
                            / {fwTgt.toLocaleString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                          <span className={stMeta.tone}>{stMeta.label}</span>
                        </td>
                        {showLeftPanel && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEntryForSchedule(item)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-cyan-800 border border-cyan-200 rounded-md hover:bg-cyan-50 disabled:opacity-50"
                              >
                                <ScanLine className="w-3.5 h-3.5" />
                                {isDeoUser ? 'Enter Count' : 'Log'}
                              </button>
                              {canEdit && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => startModify(item)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#1E3A8A] border border-blue-200 rounded-md hover:bg-blue-50 disabled:opacity-50"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Modify
                                  </button>
                                  {item.status !== 'completed' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={async () => {
                                        setBusyId(item.id);
                                        try {
                                          await apiClient.updateDeoSchedule(token, item.id, {
                                            status:
                                              item.status === 'scheduled'
                                                ? 'on_duty'
                                                : 'completed',
                                          });
                                          await onDataChanged();
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-800 border border-emerald-200 rounded-md hover:bg-emerald-50 disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      {item.status === 'scheduled' ? 'Start' : 'Done'}
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
