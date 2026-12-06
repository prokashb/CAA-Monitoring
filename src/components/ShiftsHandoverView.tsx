import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, ClipboardList, Clock, Pencil, Plus, X } from 'lucide-react';
import {
  PIPELINE_STAGES,
  SHIFTS,
  STAKEHOLDER_UNITS,
  formatOfficerName,
  formatStageLabel,
  getTodayIsoDate,
  type DeskState,
  type HandoverStatus,
  type IasOfficerKey,
  type PipelineStageKey,
  type ShiftHandover,
  type ShiftLog,
  type ShiftName,
  type StakeholderUnit,
} from '../types/caa';
import { apiClient } from '../lib/apiClient';

interface ShiftsHandoverViewProps {
  token: string;
  desk: DeskState;
  activeUnit: StakeholderUnit;
  canEdit: boolean;
  isAdmin: boolean;
  shiftLogs: ShiftLog[];
  handovers: ShiftHandover[];
  onDataChanged: () => Promise<void>;
}

export function ShiftsHandoverView({
  token,
  desk,
  activeUnit,
  canEdit,
  isAdmin,
  shiftLogs,
  handovers,
  onDataChanged,
}: ShiftsHandoverViewProps) {
  const [subTab, setSubTab] = useState<'logs' | 'handovers'>('logs');
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftName>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // New Shift Log Form
  const [logDate, setLogDate] = useState(getTodayIsoDate());
  const [shift, setShift] = useState<ShiftName>(desk.activeShift);
  const [iasOfficer, setIasOfficer] = useState<IasOfficerKey>('suboor');
  const [stage, setStage] = useState<PipelineStageKey>('scanning');
  const [filesProcessed, setFilesProcessed] = useState('30');
  const [memoRef, setMemoRef] = useState('');
  const [remarks, setRemarks] = useState('');
  const [savingLog, setSavingLog] = useState(false);

  // Admin Edit Shift Log Form (logDate permanently locked)
  const [editingLog, setEditingLog] = useState<ShiftLog | null>(null);
  const [editLogShift, setEditLogShift] = useState<ShiftName>('Morning');
  const [editLogOfficer, setEditLogOfficer] = useState<IasOfficerKey>('suboor');
  const [editLogStage, setEditLogStage] = useState<PipelineStageKey>('scanning');
  const [editLogFiles, setEditLogFiles] = useState('1');
  const [editLogUnit, setEditLogUnit] = useState<StakeholderUnit>('BDO Desk');
  const [editLogDeoName, setEditLogDeoName] = useState('');
  const [editLogMemo, setEditLogMemo] = useState('');
  const [editLogRemarks, setEditLogRemarks] = useState('');
  const [savingEditLog, setSavingEditLog] = useState(false);

  // New Shift Handover Form
  const [handoverDate, setHandoverDate] = useState(getTodayIsoDate());
  const [outgoingShift, setOutgoingShift] = useState<ShiftName>(desk.activeShift);
  const [incomingShift, setIncomingShift] = useState<ShiftName>(
    desk.activeShift === 'Morning' ? 'Evening' : desk.activeShift === 'Evening' ? 'Night' : 'Morning'
  );
  const [summaryNotes, setSummaryNotes] = useState('');
  const [bottlenecks, setBottlenecks] = useState('');
  const [pendingPriorityCount, setPendingPriorityCount] = useState('0');
  const [pendingMemoRefs, setPendingMemoRefs] = useState('');
  const [nextShiftActions, setNextShiftActions] = useState('');
  const [savingHandover, setSavingHandover] = useState(false);
  const [ackingId, setAckingId] = useState<string | null>(null);

  // Admin Edit Handover Form (handoverDate permanently locked)
  const [editingHandover, setEditingHandover] = useState<ShiftHandover | null>(null);
  const [editHoOutgoing, setEditHoOutgoing] = useState<ShiftName>('Morning');
  const [editHoIncoming, setEditHoIncoming] = useState<ShiftName>('Evening');
  const [editHoUnit, setEditHoUnit] = useState<StakeholderUnit>('BDO Desk');
  const [editHoPendingCount, setEditHoPendingCount] = useState('0');
  const [editHoMemos, setEditHoMemos] = useState('');
  const [editHoSummary, setEditHoSummary] = useState('');
  const [editHoBottlenecks, setEditHoBottlenecks] = useState('');
  const [editHoActions, setEditHoActions] = useState('');
  const [editHoStatus, setEditHoStatus] = useState<HandoverStatus>('pending');
  const [savingEditHo, setSavingEditHo] = useState(false);

  const openLogEditor = (log: ShiftLog) => {
    setEditingLog(log);
    setEditLogShift(log.shift);
    setEditLogOfficer(log.iasOfficer);
    setEditLogStage(log.stage);
    setEditLogFiles(String(log.filesProcessed));
    setEditLogUnit(log.unit);
    setEditLogDeoName(log.deoName || '');
    setEditLogMemo(log.memoRef || '');
    setEditLogRemarks(log.remarks || '');
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openHandoverEditor = (h: ShiftHandover) => {
    setEditingHandover(h);
    setEditHoOutgoing(h.outgoingShift);
    setEditHoIncoming(h.incomingShift);
    setEditHoUnit(h.unit);
    setEditHoPendingCount(String(h.pendingPriorityCount));
    setEditHoMemos(h.pendingMemoRefs || '');
    setEditHoSummary(h.summaryNotes);
    setEditHoBottlenecks(h.bottlenecks || '');
    setEditHoActions(h.nextShiftActions);
    setEditHoStatus(h.status);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reportDay = desk.reportDate || getTodayIsoDate();
  const reportDayStats = useMemo(() => {
    const dayEntries = shiftLogs.filter((l) => l.logDate === reportDay);
    return {
      Morning: dayEntries.filter((l) => l.shift === 'Morning').reduce((s, l) => s + l.filesProcessed, 0),
      Evening: dayEntries.filter((l) => l.shift === 'Evening').reduce((s, l) => s + l.filesProcessed, 0),
      Night: dayEntries.filter((l) => l.shift === 'Night').reduce((s, l) => s + l.filesProcessed, 0),
    };
  }, [shiftLogs, reportDay]);

  const filteredLogs = useMemo(() => {
    return shiftLogs.filter((l) => {
      if (shiftFilter !== 'all' && l.shift !== shiftFilter) return false;
      if (dateFilter && l.logDate !== dateFilter) return false;
      return true;
    });
  }, [shiftLogs, shiftFilter, dateFilter]);

  return (
    <div className="space-y-6">
      {/* 24x7 Shift Summary Row + Sub-Tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'logs'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            24×7 Shift Movement Logs ({shiftLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('handovers')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'handovers'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Shift Handover Briefings ({handovers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          {SHIFTS.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <span className="text-slate-500">
                {s.id} ({s.window}):
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {reportDayStats[s.id].toLocaleString('en-IN')}
              </span>
            </div>
          ))}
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

      {subTab === 'logs' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Atomic Shift Movement Logger (Full Access only) */}
          {canEdit && (
            <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 h-fit">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-[#1E3A8A]" />
                <h2 className="text-base font-semibold text-slate-900">Record Shift Movement</h2>
              </div>

              <form
                className="space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setFeedback(null);
                  const qty = parseInt(filesProcessed, 10);
                  if (!Number.isFinite(qty) || qty < 1) {
                    setFeedback({ type: 'err', msg: 'Files processed must be at least 1.' });
                    return;
                  }
                  setSavingLog(true);
                  try {
                    await apiClient.createShiftLog(token, {
                      logDate,
                      shift,
                      iasOfficer,
                      stage,
                      filesProcessed: qty,
                      unit: activeUnit,
                      memoRef,
                      remarks,
                      autoSyncSib: stage === 'uploading',
                    });
                    await onDataChanged();
                    setMemoRef('');
                    setRemarks('');
                    setFeedback({
                      type: 'ok',
                      msg:
                        stage === 'uploading'
                          ? `Recorded +${qty.toLocaleString('en-IN')} Uploading in ${shift} shift and auto-updated Forwarded to SIB.`
                          : `Recorded +${qty.toLocaleString('en-IN')} files in ${shift} shift and synced live pipeline.`,
                    });
                  } catch (err) {
                    setFeedback({
                      type: 'err',
                      msg: err instanceof Error ? err.message : 'Unable to save shift log.',
                    });
                  } finally {
                    setSavingLog(false);
                  }
                }}
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Date</label>
                    <input
                      type="date"
                      required
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Shift</label>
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
                    IAS Officer
                  </label>
                  <select
                    value={iasOfficer}
                    onChange={(e) => setIasOfficer(e.target.value as IasOfficerKey)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="suboor">Mohd Suboor Khan, IAS</option>
                    <option value="saksham">Saksham Bhatia, IAS</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Pipeline Stage Completed
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as PipelineStageKey)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PIPELINE_STAGES.map((st) => (
                      <option key={st.key} value={st.key}>
                        {st.order}. {st.label}
                      </option>
                    ))}
                  </select>
                  {stage === 'uploading' && (
                    <p className="mt-1 text-[11px] text-amber-700 font-medium">
                      Uploading automatically updates Forwarded to SIB with the same file count.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Files Processed
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={50000}
                      value={filesProcessed}
                      onChange={(e) => setFilesProcessed(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Memo Ref (Opt.)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={memoRef}
                      onChange={(e) => setMemoRef(e.target.value)}
                      placeholder="Memo No."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Shift Operational Remarks
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Scanner batch numbers, portal sync notes, or file range..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="text-xs text-slate-500">
                  Submitting as <strong className="text-slate-700">{activeUnit}</strong> · Updates
                  live pipeline atomically
                </div>

                <button
                  type="submit"
                  disabled={savingLog}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  {savingLog ? 'Recording...' : 'Commit Shift Movement'}
                </button>
              </form>
            </div>
          )}

          {/* Right: 24x7 Shift Log Audit Register */}
          <div
            className={`${
              canEdit ? 'xl:col-span-8' : 'xl:col-span-12'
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

              <div className="flex items-center gap-2">
                {!canEdit && (
                  <span className="text-xs text-slate-500 mr-2">Read-only shift register</span>
                )}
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

            {isAdmin && editingLog && (
              <div className="p-5 bg-blue-50/40 border-b-2 border-[#1E3A8A] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Admin Modify Shift Movement Log (Date Locked: {editingLog.logDate})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pipeline totals automatically reconcile the exact delta when saved.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingLog(null)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-white"
                  >
                    Cancel
                  </button>
                </div>
                <form
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setFeedback(null);
                    const qty = parseInt(editLogFiles, 10);
                    if (!Number.isFinite(qty) || qty < 1) {
                      setFeedback({ type: 'err', msg: 'Files processed must be at least 1.' });
                      return;
                    }
                    setSavingEditLog(true);
                    try {
                      await apiClient.updateShiftLog(token, editingLog.id, {
                        shift: editLogShift,
                        iasOfficer: editLogOfficer,
                        stage: editLogStage,
                        filesProcessed: qty,
                        unit: editLogUnit,
                        deoName: editLogDeoName.trim(),
                        memoRef: editLogMemo.trim(),
                        remarks: editLogRemarks.trim(),
                      });
                      await onDataChanged();
                      const lockedDate = editingLog.logDate;
                      setEditingLog(null);
                      setFeedback({
                        type: 'ok',
                        msg: `Modified shift movement log (date ${lockedDate} preserved) and reconciled live pipeline.`,
                      });
                    } catch (err) {
                      setFeedback({
                        type: 'err',
                        msg: err instanceof Error ? err.message : 'Unable to modify shift log.',
                      });
                    } finally {
                      setSavingEditLog(false);
                    }
                  }}
                >
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Log Date (Locked)
                    </label>
                    <input
                      type="date"
                      disabled
                      value={editingLog.logDate}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 bg-slate-100 text-slate-500 rounded-md cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">Shift</label>
                    <select
                      value={editLogShift}
                      onChange={(e) => setEditLogShift(e.target.value as ShiftName)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {SHIFTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      IAS Officer
                    </label>
                    <select
                      value={editLogOfficer}
                      onChange={(e) => setEditLogOfficer(e.target.value as IasOfficerKey)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="suboor">Mohd Suboor Khan, IAS</option>
                      <option value="saksham">Saksham Bhatia, IAS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Stage
                    </label>
                    <select
                      value={editLogStage}
                      onChange={(e) => setEditLogStage(e.target.value as PipelineStageKey)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {PIPELINE_STAGES.map((st) => (
                        <option key={st.key} value={st.key}>
                          {st.order}. {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Files Processed
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={50000}
                      value={editLogFiles}
                      onChange={(e) => setEditLogFiles(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">Unit</label>
                    <select
                      value={editLogUnit}
                      onChange={(e) => setEditLogUnit(e.target.value as StakeholderUnit)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {STAKEHOLDER_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      DEO / Operator Name
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={editLogDeoName}
                      onChange={(e) => setEditLogDeoName(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Memo Ref
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={editLogMemo}
                      onChange={(e) => setEditLogMemo(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Remarks
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={editLogRemarks}
                      onChange={(e) => setEditLogRemarks(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={savingEditLog}
                      className="w-full py-1.5 px-3 text-xs font-semibold text-white bg-[#1E3A8A] rounded-md hover:bg-[#172E6E] inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {savingEditLog ? 'Saving...' : 'Save Log Changes'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {filteredLogs.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <p className="text-sm font-medium text-slate-700">No shift logs recorded</p>
                <p className="text-xs text-slate-500 mt-1">
                  Morning, Evening, and Night shift processing entries from Admin, Editors, and DEOs
                  will appear here in real time.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 font-medium">
                      <th className="text-left py-3 px-5">Date & Shift</th>
                      <th className="text-left py-3 px-4">IAS Officer</th>
                      <th className="text-left py-3 px-4">Stage</th>
                      <th className="text-right py-3 px-4">Files</th>
                      <th className="text-left py-3 px-4">Unit & Operator</th>
                      <th className="text-left py-3 px-5">Memo / Remarks</th>
                      {isAdmin && <th className="text-right py-3 px-4">Admin</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredLogs.map((log) => (
                      <tr
                        key={log.id}
                        className={`align-top ${
                          editingLog?.id === log.id ? 'bg-blue-50/60' : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <td className="py-3 px-5 whitespace-nowrap">
                          <div className="font-mono text-xs text-slate-900">{log.logDate}</div>
                          <div className="text-xs font-medium text-slate-600 mt-0.5">
                            {log.shift} Shift
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-800 whitespace-nowrap">
                          {formatOfficerName(log.iasOfficer)}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <span className="font-medium text-slate-900">
                            {formatStageLabel(log.stage)}
                          </span>
                          {log.autoForwardedSib && (
                            <span className="block text-[11px] text-amber-700 font-medium">
                              + Auto-updated Forwarded to SIB
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#1E3A8A]">
                          +{log.filesProcessed.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div className="font-medium text-slate-800">{log.unit}</div>
                          <div>{log.deoName ? `DEO: ${log.deoName}` : log.createdByName}</div>
                        </td>
                        <td className="py-3 px-5 text-xs text-slate-600 max-w-xs">
                          {log.memoRef && (
                            <span className="font-mono text-slate-800 mr-1.5">{log.memoRef} ·</span>
                          )}
                          <span>{log.remarks || '—'}</span>
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openLogEditor(log)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#1E3A8A] bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                            >
                              <Pencil className="w-3 h-3" />
                              Modify
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Shift Handover Briefing Composer (Full Access only) */}
          {canEdit && (
            <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 h-fit">
              <div className="flex items-center gap-2 mb-4">
                <ClipboardList className="w-4 h-4 text-[#1E3A8A]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Submit Shift Handover Briefing
                </h2>
              </div>

              <form
                className="space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setFeedback(null);
                  if (!summaryNotes.trim() || !nextShiftActions.trim()) {
                    setFeedback({
                      type: 'err',
                      msg: 'Provide both Shift Summary Notes and Next Shift Action Items.',
                    });
                    return;
                  }
                  setSavingHandover(true);
                  try {
                    await apiClient.createHandover(token, {
                      handoverDate,
                      outgoingShift,
                      incomingShift,
                      unit: activeUnit,
                      summaryNotes,
                      bottlenecks,
                      pendingPriorityCount: parseInt(pendingPriorityCount || '0', 10) || 0,
                      pendingMemoRefs,
                      nextShiftActions,
                    });
                    await onDataChanged();
                    setSummaryNotes('');
                    setBottlenecks('');
                    setPendingPriorityCount('0');
                    setPendingMemoRefs('');
                    setNextShiftActions('');
                    setFeedback({
                      type: 'ok',
                      msg: `Shift handover (${outgoingShift} → ${incomingShift}) published for incoming team.`,
                    });
                  } catch (err) {
                    setFeedback({
                      type: 'err',
                      msg: err instanceof Error ? err.message : 'Unable to submit handover.',
                    });
                  } finally {
                    setSavingHandover(false);
                  }
                }}
              >
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Date</label>
                    <input
                      type="date"
                      required
                      value={handoverDate}
                      onChange={(e) => setHandoverDate(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Outgoing
                    </label>
                    <select
                      value={outgoingShift}
                      onChange={(e) => setOutgoingShift(e.target.value as ShiftName)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {SHIFTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Incoming
                    </label>
                    <select
                      value={incomingShift}
                      onChange={(e) => setIncomingShift(e.target.value as ShiftName)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {SHIFTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Pending Priority Files
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={pendingPriorityCount}
                      onChange={(e) => setPendingPriorityCount(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Open Memo Refs
                    </label>
                    <input
                      type="text"
                      maxLength={400}
                      value={pendingMemoRefs}
                      onChange={(e) => setPendingMemoRefs(e.target.value)}
                      placeholder="Memo 412, 415..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Outgoing Shift Summary
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={1200}
                    value={summaryNotes}
                    onChange={(e) => setSummaryNotes(e.target.value)}
                    placeholder="Key milestones completed during shift, scanning/upload volume, SIB lots received..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Bottlenecks / Exceptions Flagged
                  </label>
                  <textarea
                    rows={2}
                    maxLength={800}
                    value={bottlenecks}
                    onChange={(e) => setBottlenecks(e.target.value)}
                    placeholder="Missing annexures, scanner downtime, portal slowness, or SIB verification holds..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Priority Action Items for Incoming Shift
                  </label>
                  <textarea
                    rows={2}
                    required
                    maxLength={1000}
                    value={nextShiftActions}
                    onChange={(e) => setNextShiftActions(e.target.value)}
                    placeholder="Immediate tasks for incoming duty team..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingHandover}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors disabled:opacity-60"
                >
                  {savingHandover ? 'Publishing...' : 'Publish Shift Handover Briefing'}
                </button>
              </form>
            </div>
          )}

          {/* Right: Live Handover Briefing Feed */}
          <div className={`${canEdit ? 'xl:col-span-7' : 'xl:col-span-12'} space-y-4`}>
            {isAdmin && editingHandover && (
              <div className="bg-white border-2 border-[#1E3A8A] rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Admin Modify Shift Handover (Date Locked: {editingHandover.handoverDate})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Original handover date is permanently preserved.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingHandover(null)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
                <form
                  className="space-y-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setFeedback(null);
                    setSavingEditHo(true);
                    try {
                      await apiClient.updateHandover(token, editingHandover.id, {
                        outgoingShift: editHoOutgoing,
                        incomingShift: editHoIncoming,
                        unit: editHoUnit,
                        pendingPriorityCount: parseInt(editHoPendingCount || '0', 10) || 0,
                        pendingMemoRefs: editHoMemos.trim(),
                        summaryNotes: editHoSummary.trim(),
                        bottlenecks: editHoBottlenecks.trim(),
                        nextShiftActions: editHoActions.trim(),
                        status: editHoStatus,
                      });
                      await onDataChanged();
                      const lockedDate = editingHandover.handoverDate;
                      setEditingHandover(null);
                      setFeedback({
                        type: 'ok',
                        msg: `Modified shift handover briefing (date ${lockedDate} preserved).`,
                      });
                    } catch (err) {
                      setFeedback({
                        type: 'err',
                        msg: err instanceof Error ? err.message : 'Unable to modify handover.',
                      });
                    } finally {
                      setSavingEditHo(false);
                    }
                  }}
                >
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Date (Locked)
                      </label>
                      <input
                        type="date"
                        disabled
                        value={editingHandover.handoverDate}
                        className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 bg-slate-100 text-slate-500 rounded-md cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Outgoing Shift
                      </label>
                      <select
                        value={editHoOutgoing}
                        onChange={(e) => setEditHoOutgoing(e.target.value as ShiftName)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {SHIFTS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.id}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Incoming Shift
                      </label>
                      <select
                        value={editHoIncoming}
                        onChange={(e) => setEditHoIncoming(e.target.value as ShiftName)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {SHIFTS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.id}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Status
                      </label>
                      <select
                        value={editHoStatus}
                        onChange={(e) => setEditHoStatus(e.target.value as HandoverStatus)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        <option value="pending">Pending</option>
                        <option value="acknowledged">Acknowledged</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Unit
                      </label>
                      <select
                        value={editHoUnit}
                        onChange={(e) => setEditHoUnit(e.target.value as StakeholderUnit)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {STAKEHOLDER_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Pending Priority Files
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50000}
                        value={editHoPendingCount}
                        onChange={(e) => setEditHoPendingCount(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Open Memo Refs
                      </label>
                      <input
                        type="text"
                        maxLength={400}
                        value={editHoMemos}
                        onChange={(e) => setEditHoMemos(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Summary Notes
                    </label>
                    <textarea
                      rows={2}
                      required
                      maxLength={1200}
                      value={editHoSummary}
                      onChange={(e) => setEditHoSummary(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Bottlenecks
                      </label>
                      <input
                        type="text"
                        maxLength={800}
                        value={editHoBottlenecks}
                        onChange={(e) => setEditHoBottlenecks(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Next Shift Actions
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={1000}
                        value={editHoActions}
                        onChange={(e) => setEditHoActions(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingEditHo}
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-md hover:bg-[#172E6E] inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {savingEditHo ? 'Saving...' : 'Save Handover Changes'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {handovers.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No shift handover briefings logged yet
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Handover briefings published at the close of each 8-hour shift will appear here.
                </p>
              </div>
            ) : (
              handovers.map((h) => (
                <div
                  key={h.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-900">
                          {h.handoverDate}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-900">
                          {h.outgoingShift} → {h.incomingShift} Shift
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{h.unit}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Handed over by <strong className="text-slate-700">{h.outgoingByName}</strong>
                        {h.pendingPriorityCount > 0 && (
                          <>
                            {' '}
                            · Priority Pending:{' '}
                            <strong className="font-mono text-amber-700">
                              {h.pendingPriorityCount.toLocaleString('en-IN')} files
                            </strong>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => openHandoverEditor(h)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Modify
                        </button>
                      )}
                      {h.status === 'acknowledged' ? (
                        <div className="text-right text-xs">
                          <span className="font-semibold text-emerald-700">Acknowledged</span>
                          <div className="text-slate-500 mt-0.5">
                            {h.incomingByName} · {h.acknowledgedAtStr}
                          </div>
                        </div>
                      ) : canEdit ? (
                        <button
                          type="button"
                          disabled={ackingId === h.id}
                          onClick={async () => {
                            setAckingId(h.id);
                            setFeedback(null);
                            try {
                              await apiClient.acknowledgeHandover(token, h.id);
                              await onDataChanged();
                              setFeedback({
                                type: 'ok',
                                msg: `Handover (${h.outgoingShift} → ${h.incomingShift}) acknowledged.`,
                              });
                            } catch (err) {
                              setFeedback({
                                type: 'err',
                                msg: err instanceof Error ? err.message : 'Unable to acknowledge.',
                              });
                            } finally {
                              setAckingId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {ackingId === h.id ? 'Confirming...' : 'Acknowledge Handover'}
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-amber-700">
                          Pending Acknowledgement
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Summary</p>
                      <p className="mt-1 text-slate-800 leading-relaxed">{h.summaryNotes}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">Next Shift Actions</p>
                      <p className="mt-1 text-slate-800 leading-relaxed">{h.nextShiftActions}</p>
                    </div>
                  </div>

                  {(h.bottlenecks || h.pendingMemoRefs) && (
                    <div className="border-t border-slate-100 pt-3 flex flex-wrap gap-6 text-xs text-slate-600">
                      {h.bottlenecks && (
                        <div>
                          <span className="font-medium text-slate-700">Bottlenecks: </span>
                          {h.bottlenecks}
                        </div>
                      )}
                      {h.pendingMemoRefs && (
                        <div>
                          <span className="font-medium text-slate-700">Open Memos: </span>
                          <span className="font-mono">{h.pendingMemoRefs}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
