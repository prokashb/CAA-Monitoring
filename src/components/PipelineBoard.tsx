import React, { useState } from 'react';
import { Check, Pencil, Plus, Save, X } from 'lucide-react';
import {
  IAS_BASELINES,
  PIPELINE_STAGES,
  SHIFTS,
  getTodayIsoDate,
  type DeskPipelineFields,
  type DeskState,
  type IasOfficerKey,
  type PipelineStageKey,
  type ShiftName,
  type StakeholderUnit,
} from '../types/caa';
import { apiClient } from '../lib/apiClient';

interface PipelineBoardProps {
  token: string;
  desk: DeskState;
  activeUnit: StakeholderUnit;
  canEdit: boolean;
  isAdmin: boolean;
  onDataChanged: () => Promise<void>;
}

export function PipelineBoard({
  token,
  desk,
  activeUnit,
  canEdit,
  isAdmin,
  onDataChanged,
}: PipelineBoardProps) {
  const [officerFilter, setOfficerFilter] = useState<'combined' | IasOfficerKey>('combined');
  const [editingSnapshot, setEditingSnapshot] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [snapshotDraft, setSnapshotDraft] = useState<DeskPipelineFields>({
    suboorScanning: desk.suboorScanning,
    suboorUploading: desk.suboorUploading,
    suboorForwardedSib: desk.suboorForwardedSib,
    suboorSibInvestigated: desk.suboorSibInvestigated,
    suboorScreening: desk.suboorScreening,
    suboorForwardedDm: desk.suboorForwardedDm,
    sakshamScanning: desk.sakshamScanning,
    sakshamUploading: desk.sakshamUploading,
    sakshamForwardedSib: desk.sakshamForwardedSib,
    sakshamSibInvestigated: desk.sakshamSibInvestigated,
    sakshamScreening: desk.sakshamScreening,
    sakshamForwardedDm: desk.sakshamForwardedDm,
  });
  const [baselineDraft, setBaselineDraft] = useState({
    suboorBaselineTotal: desk.suboorBaselineTotal,
    suboorBaselineAttended: desk.suboorBaselineAttended,
    sakshamBaselineTotal: desk.sakshamBaselineTotal,
    sakshamBaselineAttended: desk.sakshamBaselineAttended,
  });

  const [quickStage, setQuickStage] = useState<PipelineStageKey>('scanning');
  const [quickOfficer, setQuickOfficer] = useState<IasOfficerKey>('suboor');
  const [quickShift, setQuickShift] = useState<ShiftName>(desk.activeShift);
  const [quickCount, setQuickCount] = useState<string>('25');
  const [quickMemo, setQuickMemo] = useState<string>('');
  const [submittingQuick, setSubmittingQuick] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const openEditSnapshot = () => {
    setSnapshotDraft({
      suboorScanning: desk.suboorScanning,
      suboorUploading: desk.suboorUploading,
      suboorForwardedSib: desk.suboorForwardedSib,
      suboorSibInvestigated: desk.suboorSibInvestigated,
      suboorScreening: desk.suboorScreening,
      suboorForwardedDm: desk.suboorForwardedDm,
      sakshamScanning: desk.sakshamScanning,
      sakshamUploading: desk.sakshamUploading,
      sakshamForwardedSib: desk.sakshamForwardedSib,
      sakshamSibInvestigated: desk.sakshamSibInvestigated,
      sakshamScreening: desk.sakshamScreening,
      sakshamForwardedDm: desk.sakshamForwardedDm,
    });
    setBaselineDraft({
      suboorBaselineTotal: desk.suboorBaselineTotal,
      suboorBaselineAttended: desk.suboorBaselineAttended,
      sakshamBaselineTotal: desk.sakshamBaselineTotal,
      sakshamBaselineAttended: desk.sakshamBaselineAttended,
    });
    setEditingSnapshot(true);
    setFeedback(null);
  };

  const denominator =
    officerFilter === 'suboor'
      ? desk.suboorBaselineAttended
      : officerFilter === 'saksham'
      ? desk.sakshamBaselineAttended
      : desk.suboorBaselineAttended + desk.sakshamBaselineAttended;

  const getStageValue = (stageKey: PipelineStageKey) => {
    const meta = PIPELINE_STAGES.find((s) => s.key === stageKey)!;
    if (officerFilter === 'suboor') return desk[meta.suboorField];
    if (officerFilter === 'saksham') return desk[meta.sakshamField];
    return desk[meta.suboorField] + desk[meta.sakshamField];
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              {
                id: 'combined',
                label: `Combined (${(
                  desk.suboorBaselineAttended + desk.sakshamBaselineAttended
                ).toLocaleString('en-IN')} Attended)`,
              },
              {
                id: 'suboor',
                label: `Mohd Suboor Khan, IAS (${desk.suboorBaselineAttended.toLocaleString('en-IN')})`,
              },
              {
                id: 'saksham',
                label: `Saksham Bhatia, IAS (${desk.sakshamBaselineAttended.toLocaleString('en-IN')})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOfficerFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                officerFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {canEdit ? (
          <div className="flex items-center gap-3">
            {!editingSnapshot ? (
              <button
                type="button"
                onClick={openEditSnapshot}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                {isAdmin ? 'Modify Pipeline & Baselines' : 'Reconcile Stage Counts'}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSnapshot(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingSnapshot}
                  onClick={async () => {
                    setSavingSnapshot(true);
                    setFeedback(null);
                    try {
                      await apiClient.reconcilePipeline(token, {
                        unit: activeUnit,
                        activeShift: desk.activeShift,
                        counts: snapshotDraft,
                        ...(isAdmin ? { baselines: baselineDraft } : {}),
                      });
                      await onDataChanged();
                      setEditingSnapshot(false);
                      setFeedback({
                        type: 'ok',
                        msg: isAdmin
                          ? 'Pipeline stage counts and IAS hearing baselines saved permanently.'
                          : 'Live pipeline stage counts reconciled and saved.',
                      });
                    } catch (err) {
                      setFeedback({
                        type: 'err',
                        msg: err instanceof Error ? err.message : 'Failed to save counts.',
                      });
                    } finally {
                      setSavingSnapshot(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingSnapshot ? 'Saving...' : 'Save All Changes'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-500">Read-only monitoring view</span>
        )}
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

      {/* Multicolor 6-Stage Progression Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {PIPELINE_STAGES.map((stage, idx) => {
          const val = getStageValue(stage.key);
          const prevVal = idx === 0 ? denominator : getStageValue(PIPELINE_STAGES[idx - 1].key);
          const backlog = Math.max(0, prevVal - val);
          const pct = Math.min(100, (val / Math.max(1, denominator)) * 100);
          return (
            <div
              key={stage.key}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono font-semibold" style={{ color: stage.colorHex }}>
                    Stage 0{stage.order}
                  </span>
                  <span>{stage.ownerUnit}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{stage.label}</h3>
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {val.toLocaleString('en-IN')}
                  </span>
                  <span
                    className="text-xs font-mono tabular-nums font-semibold"
                    style={{ color: stage.colorHex }}
                  >
                    {pct.toFixed(1)}% of attended
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: stage.colorHex }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span>Pending from prior stage</span>
                  <span className="font-mono tabular-nums text-amber-700 font-medium">
                    {backlog.toLocaleString('en-IN')} files
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Admin-Only IAS Hearing Baseline Editor (Visible when editingSnapshot && isAdmin) */}
      {isAdmin && editingSnapshot && (
        <div className="bg-white border-2 border-[#1E3A8A] rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Admin Override · IAS Hearing Baseline Totals (Prokash Barman Only)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Modify scheduled hearing totals or attended figures if official baseline counts are
              revised. Saved permanently alongside the 6-stage counts below.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-blue-800 mb-1">
                Mohd Suboor Khan — Total Hearings
              </label>
              <input
                type="number"
                min={0}
                max={200000}
                value={baselineDraft.suboorBaselineTotal}
                onChange={(e) =>
                  setBaselineDraft((p) => ({
                    ...p,
                    suboorBaselineTotal: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                  }))
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-blue-800 mb-1">
                Mohd Suboor Khan — Attended
              </label>
              <input
                type="number"
                min={0}
                max={200000}
                value={baselineDraft.suboorBaselineAttended}
                onChange={(e) =>
                  setBaselineDraft((p) => ({
                    ...p,
                    suboorBaselineAttended: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                  }))
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-teal-800 mb-1">
                Saksham Bhatia — Total Hearings
              </label>
              <input
                type="number"
                min={0}
                max={200000}
                value={baselineDraft.sakshamBaselineTotal}
                onChange={(e) =>
                  setBaselineDraft((p) => ({
                    ...p,
                    sakshamBaselineTotal: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                  }))
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-teal-800 mb-1">
                Saksham Bhatia — Attended
              </label>
              <input
                type="number"
                min={0}
                max={200000}
                value={baselineDraft.sakshamBaselineAttended}
                onChange={(e) =>
                  setBaselineDraft((p) => ({
                    ...p,
                    sakshamBaselineAttended: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                  }))
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Officer-Wise 6-Stage Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Officer-Wise 6-Stage Pipeline Matrix
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {editingSnapshot
              ? 'Edit verified counts directly and click Save All Changes.'
              : 'Live figures synchronized across Ranaghat-I BDO Office, IAS Nodal, and DEO desks.'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 font-medium">
                <th className="text-left py-3 px-6">Pipeline Stage</th>
                <th className="text-left py-3 px-4">Lead Unit</th>
                <th className="text-right py-3 px-4">{IAS_BASELINES.suboor.fullName}</th>
                <th className="text-right py-3 px-4">Suboor %</th>
                <th className="text-right py-3 px-4">{IAS_BASELINES.saksham.fullName}</th>
                <th className="text-right py-3 px-4">Saksham %</th>
                <th className="text-right py-3 px-6">Combined Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {PIPELINE_STAGES.map((stage) => {
                const subVal = editingSnapshot
                  ? snapshotDraft[stage.suboorField]
                  : desk[stage.suboorField];
                const sakVal = editingSnapshot
                  ? snapshotDraft[stage.sakshamField]
                  : desk[stage.sakshamField];
                const comb = subVal + sakVal;
                return (
                  <tr key={stage.key} className="hover:bg-slate-50/60">
                    <td className="py-3 px-6 font-medium text-slate-900">
                      <span className="font-mono mr-1.5" style={{ color: stage.colorHex }}>
                        0{stage.order}.
                      </span>
                      {stage.label}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{stage.ownerUnit}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {editingSnapshot ? (
                        <input
                          type="number"
                          min={0}
                          max={200000}
                          value={snapshotDraft[stage.suboorField]}
                          onChange={(e) =>
                            setSnapshotDraft((prev) => ({
                              ...prev,
                              [stage.suboorField]: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                            }))
                          }
                          className="w-24 px-2 py-1 text-right font-mono text-sm border border-slate-300 rounded-md"
                        />
                      ) : (
                        <span className="text-slate-900">{subVal.toLocaleString('en-IN')}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                      {((subVal / Math.max(1, desk.suboorBaselineAttended)) * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {editingSnapshot ? (
                        <input
                          type="number"
                          min={0}
                          max={200000}
                          value={snapshotDraft[stage.sakshamField]}
                          onChange={(e) =>
                            setSnapshotDraft((prev) => ({
                              ...prev,
                              [stage.sakshamField]: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                            }))
                          }
                          className="w-24 px-2 py-1 text-right font-mono text-sm border border-slate-300 rounded-md"
                        />
                      ) : (
                        <span className="text-slate-900">{sakVal.toLocaleString('en-IN')}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                      {((sakVal / Math.max(1, desk.sakshamBaselineAttended)) * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-[#1E3A8A]">
                      {comb.toLocaleString('en-IN')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Movement Logger (Admin / BDMO only) */}
      {canEdit && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Log Incremental Stage Movement
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Selecting Uploading automatically updates Forwarded to SIB with the same value.
            </p>
          </div>

          <form
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
            onSubmit={async (e) => {
              e.preventDefault();
              setFeedback(null);
              const qty = parseInt(quickCount, 10);
              if (!Number.isFinite(qty) || qty < 1) {
                setFeedback({ type: 'err', msg: 'Enter a valid file count of at least 1.' });
                return;
              }
              setSubmittingQuick(true);
              try {
                await apiClient.createShiftLog(token, {
                  logDate: getTodayIsoDate(),
                  shift: quickShift,
                  iasOfficer: quickOfficer,
                  stage: quickStage,
                  filesProcessed: qty,
                  unit: activeUnit,
                  memoRef: quickMemo,
                  remarks: `Stage movement logged from ${activeUnit}`,
                  autoSyncSib: quickStage === 'uploading',
                });
                await onDataChanged();
                setQuickMemo('');
                setFeedback({
                  type: 'ok',
                  msg:
                    quickStage === 'uploading'
                      ? `Logged +${qty.toLocaleString('en-IN')} Uploading and auto-updated Forwarded to SIB (+${qty.toLocaleString('en-IN')}).`
                      : `Logged +${qty.toLocaleString('en-IN')} files under ${
                          PIPELINE_STAGES.find((s) => s.key === quickStage)?.label
                        }.`,
                });
              } catch (err) {
                setFeedback({
                  type: 'err',
                  msg: err instanceof Error ? err.message : 'Unable to log movement.',
                });
              } finally {
                setSubmittingQuick(false);
              }
            }}
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">IAS Officer</label>
              <select
                value={quickOfficer}
                onChange={(e) => setQuickOfficer(e.target.value as IasOfficerKey)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="suboor">Mohd Suboor Khan, IAS</option>
                <option value="saksham">Saksham Bhatia, IAS</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Stage</label>
              <select
                value={quickStage}
                onChange={(e) => setQuickStage(e.target.value as PipelineStageKey)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {PIPELINE_STAGES.map((st) => (
                  <option key={st.key} value={st.key}>
                    {st.order}. {st.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Shift</label>
              <select
                value={quickShift}
                onChange={(e) => setQuickShift(e.target.value as ShiftName)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {SHIFTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} ({s.window})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Files</label>
              <input
                type="number"
                min={1}
                max={50000}
                required
                value={quickCount}
                onChange={(e) => setQuickCount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Memo Ref</label>
              <input
                type="text"
                maxLength={80}
                value={quickMemo}
                onChange={(e) => setQuickMemo(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <button
                type="submit"
                disabled={submittingQuick}
                className="w-full py-2 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
              >
                {submittingQuick ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {submittingQuick ? 'Logging...' : 'Add Movement'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
