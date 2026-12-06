import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, FileUp, ScanLine, X } from 'lucide-react';
import {
  IAS_BASELINES,
  SHIFTS,
  formatOfficerName,
  formatStageLabel,
  getTodayIsoDate,
  type AuthSession,
  type DeoSchedule,
  type DeskState,
  type IasOfficerKey,
  type ShiftLog,
  type ShiftName,
} from '../types/caa';
import { apiClient } from '../lib/apiClient';

interface DeoEntryPortalProps {
  token: string;
  session: AuthSession;
  desk: DeskState;
  deoSchedules: DeoSchedule[];
  shiftLogs: ShiftLog[];
  onDataChanged: () => Promise<void>;
}

export function DeoEntryPortal({
  token,
  session,
  desk,
  deoSchedules,
  shiftLogs,
  onDataChanged,
}: DeoEntryPortalProps) {
  const today = getTodayIsoDate();
  const isDeoUser = session.accessLevel === 'deo';
  const [logDate, setLogDate] = useState(today);
  const [deoNameOverride, setDeoNameOverride] = useState(session.deoName || session.displayName);
  const [shiftOverride, setShiftOverride] = useState<ShiftName>(
    session.deoShift || desk.activeShift
  );
  const [iasOfficer, setIasOfficer] = useState<IasOfficerKey>('suboor');
  const [stage, setStage] = useState<'scanning' | 'uploading'>('scanning');
  const [filesProcessed, setFilesProcessed] = useState('');
  const [memoRef, setMemoRef] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const activeDeoName = isDeoUser ? session.deoName || session.displayName : deoNameOverride;
  const activeShift = isDeoUser ? session.deoShift || desk.activeShift : shiftOverride;

  // Match scheduled duties for this DEO (whitespace- and case-insensitive)
  const mySchedules = useMemo(() => {
    const norm = (v: string) => v.trim().replace(/\s+/g, ' ').toLowerCase();
    const target = norm(activeDeoName);
    return deoSchedules.filter((s) => norm(s.deoName) === target);
  }, [deoSchedules, activeDeoName]);

  const recentDeoLogs = useMemo(() => {
    return shiftLogs
      .filter((l) => l.stage === 'scanning' || l.stage === 'uploading')
      .slice(0, 25);
  }, [shiftLogs]);

  const parsedQty = parseInt(filesProcessed || '0', 10) || 0;

  return (
    <div className="space-y-6">
      {/* DEO Identity & Live Stage Snapshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Logged-In DEO & Duty Shift</p>
          <p className="mt-2 text-lg font-bold text-slate-900 truncate">{activeDeoName}</p>
          <p className="mt-1 text-xs text-blue-700 font-medium">
            {activeShift} Shift · {SHIFTS.find((s) => s.id === activeShift)?.window}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Stage 1 · Total Scanning</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-700">
            {(desk.suboorScanning + desk.sakshamScanning).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono">
            Suboor: {desk.suboorScanning.toLocaleString('en-IN')} · Saksham:{' '}
            {desk.sakshamScanning.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Stage 2 · Total Uploading</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-cyan-700">
            {(desk.suboorUploading + desk.sakshamUploading).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono">
            Suboor: {desk.suboorUploading.toLocaleString('en-IN')} · Saksham:{' '}
            {desk.sakshamUploading.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Stage 3 · Forwarded to SIB (Auto-Synced)
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {(desk.suboorForwardedSib + desk.sakshamForwardedSib).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono">
            Suboor: {desk.suboorForwardedSib.toLocaleString('en-IN')} · Saksham:{' '}
            {desk.sakshamForwardedSib.toLocaleString('en-IN')}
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
        {/* Left: Restricted DEO Scanning & Uploading Entry Form */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Enter DEO Scanning / Uploading Figure
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              DEOs can record Scanning and Uploading counts only. Entering an Uploading count
              automatically updates Forwarded to SIB by the exact same value.
            </p>
          </div>

          {/* Stage Segmented Selector (Strictly 2 Options: Scanning | Uploading) */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setStage('scanning')}
              className={`p-3.5 rounded-xl border text-left transition-colors ${
                stage === 'scanning'
                  ? 'border-blue-600 bg-blue-50/60 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <ScanLine className="w-4 h-4 text-blue-700" />
                Scanning
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Updates Stage 1 only</p>
            </button>

            <button
              type="button"
              onClick={() => setStage('uploading')}
              className={`p-3.5 rounded-xl border text-left transition-colors ${
                stage === 'uploading'
                  ? 'border-cyan-700 bg-cyan-50/70 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <FileUp className="w-4 h-4 text-cyan-700" />
                Uploading
              </div>
              <p className="text-[11px] text-cyan-800 mt-1">Auto-updates Forwarded to SIB</p>
            </button>
          </div>

          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setFeedback(null);
              const qty = parseInt(filesProcessed, 10);
              if (!Number.isFinite(qty) || qty < 1) {
                setFeedback({ type: 'err', msg: 'Enter a valid number of files (at least 1).' });
                return;
              }
              setSubmitting(true);
              try {
                const res = await apiClient.submitDeoEntry(token, {
                  logDate,
                  iasOfficer,
                  stage,
                  filesProcessed: qty,
                  memoRef,
                  remarks,
                  deoName: activeDeoName,
                  shift: activeShift,
                });
                await onDataChanged();
                setFilesProcessed('');
                setMemoRef('');
                setRemarks('');
                setFeedback({
                  type: 'ok',
                  msg: res.autoForwardedSib
                    ? `Recorded +${qty.toLocaleString('en-IN')} Uploading for ${IAS_BASELINES[iasOfficer].fullName} and automatically updated Forwarded to SIB (+${qty.toLocaleString('en-IN')}). All reports updated live.`
                    : `Recorded +${qty.toLocaleString('en-IN')} Scanning for ${IAS_BASELINES[iasOfficer].fullName}. All reports updated live.`,
                });
              } catch (err) {
                setFeedback({
                  type: 'err',
                  msg: err instanceof Error ? err.message : 'Unable to submit entry.',
                });
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {!isDeoUser && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    DEO Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={deoNameOverride}
                    onChange={(e) => setDeoNameOverride(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Shift</label>
                  <select
                    value={shiftOverride}
                    onChange={(e) => setShiftOverride(e.target.value as ShiftName)}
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
            )}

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
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  IAS Hearing Officer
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
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {stage === 'scanning' ? 'Scanned Files Count' : 'Uploaded Files Count'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={50000}
                  value={filesProcessed}
                  onChange={(e) => setFilesProcessed(e.target.value)}
                  placeholder="Enter file count"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Batch / Memo Ref (Opt.)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={memoRef}
                  onChange={(e) => setMemoRef(e.target.value)}
                  placeholder="Optional reference"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {stage === 'uploading' && (
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold block">
                    Automatic Forwarded-to-SIB Update Active
                  </span>
                  <span>
                    Submitting Uploading will also add the identical figure to Stage 3 (Forwarded
                    to SIB).
                  </span>
                </div>
                {parsedQty > 0 && (
                  <span className="font-mono font-bold text-amber-800 whitespace-nowrap flex items-center gap-1">
                    +{parsedQty.toLocaleString('en-IN')}
                    <ArrowRight className="w-3.5 h-3.5" />
                    SIB
                  </span>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Remarks (Optional)
              </label>
              <input
                type="text"
                maxLength={500}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="File range or workstation note..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting
                ? 'Saving...'
                : stage === 'uploading'
                ? 'Submit Uploading & Auto-Forward to SIB'
                : 'Submit Scanning Count'}
            </button>
          </form>
        </div>

        {/* Right: Assigned Shift Duty Schedule & Recent DEO Entries */}
        <div className="xl:col-span-7 space-y-6">
          {/* Matched DEO Duty Assignment */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Assigned Shift Duties for {activeDeoName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Shift targets and Scanning / Uploading / Forwarding assignments issued by Admin or
                BDMO
              </p>
            </div>

            {mySchedules.length === 0 ? (
              <div className="py-8 px-6 text-center text-xs text-slate-500">
                No shift duty schedule matched to &ldquo;{activeDeoName}&rdquo; yet. You can still
                submit Scanning and Uploading figures on the left.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {mySchedules.slice(0, 5).map((s) => {
                  const scDone = s.scannedFiles ?? 0;
                  const scTgt = s.assignedScanning ?? 0;
                  const upDone = s.uploadedFiles ?? 0;
                  const upTgt = s.assignedUploading ?? 0;
                  const fwDone = s.forwardedFiles ?? 0;
                  const fwTgt = s.assignedForwarding ?? 0;
                  return (
                    <div key={s.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-slate-700">
                          <span className="font-mono font-semibold text-slate-900">
                            {s.scheduleDate}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium">{s.shift} Shift</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatOfficerName(s.iasOfficer)}</span>
                        </div>
                        <span className="font-semibold text-blue-700">
                          Duties: {s.duties.join(' + ')}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <span className="block text-[11px] font-medium text-blue-700">
                            Scanned
                          </span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {scDone.toLocaleString('en-IN')} / {scTgt.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <span className="block text-[11px] font-medium text-cyan-700">
                            Uploaded
                          </span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {upDone.toLocaleString('en-IN')} / {upTgt.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <span className="block text-[11px] font-medium text-amber-700">
                            Forwarded
                          </span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {fwDone.toLocaleString('en-IN')} / {fwTgt.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Scanning & Uploading Entries */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Recent Scanning & Uploading Entries
              </h2>
            </div>
            {recentDeoLogs.length === 0 ? (
              <div className="py-8 px-6 text-center text-xs text-slate-500">
                No Scanning or Uploading entries logged yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                      <th className="text-left py-2.5 px-5">Date & Shift</th>
                      <th className="text-left py-2.5 px-4">DEO / Operator</th>
                      <th className="text-left py-2.5 px-4">IAS Officer</th>
                      <th className="text-left py-2.5 px-4">Stage</th>
                      <th className="text-right py-2.5 px-5">Files</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {recentDeoLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-5 font-mono text-slate-700 whitespace-nowrap">
                          {log.logDate} · {log.shift}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {log.deoName || log.createdByName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                          {formatOfficerName(log.iasOfficer)}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="font-medium text-slate-900">
                            {formatStageLabel(log.stage)}
                          </span>
                          {log.autoForwardedSib && (
                            <span className="block text-[11px] text-amber-700">
                              + Auto-updated Forwarded to SIB
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-[#1E3A8A]">
                          +{log.filesProcessed.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
