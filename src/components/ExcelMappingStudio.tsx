import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Pencil,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  DESK_ID,
  IAS_BASELINES,
  PIPELINE_STAGES,
  formatStageLabel,
  type ExcelImportRecord,
  type ExcelMergeMode,
  type IasOfficerKey,
  type MappedCaseRecord,
  type PipelineStageKey,
  type StakeholderUnit,
} from '../types/caa';
import {
  applyColumnMapping,
  autoGuessMapping,
  downloadOfficialTemplate,
  parseExcelFile,
  type ColumnMapping,
  type ParsedWorkbook,
} from '../lib/excelMapper';
import { apiClient } from '../lib/apiClient';

interface ExcelMappingStudioProps {
  token: string;
  activeUnit: StakeholderUnit;
  canEdit: boolean;
  isAdmin: boolean;
  excelImports: ExcelImportRecord[];
  archivedRecordTotal: number;
  onDataChanged: () => Promise<void>;
}

const MAPPING_FIELDS: { key: keyof ColumnMapping; label: string; hint: string }[] = [
  { key: 'appId', label: 'Application / File ID', hint: 'ARN, File No, Sl No' },
  { key: 'name', label: 'Applicant Name', hint: 'Candidate / Applicant' },
  { key: 'gp', label: 'GP / Municipality / Ward', hint: 'Gram Panchayat or Ward' },
  { key: 'hearingDate', label: 'Hearing Date', hint: 'Date of IAS Hearing' },
  { key: 'attendance', label: 'Attendance Status', hint: 'Present / Attended / Absent' },
  { key: 'stage', label: 'Pipeline Stage / Status', hint: 'Scanning to DM Nadia' },
  { key: 'memoNo', label: 'Dispatch Memo No', hint: 'Optional memo reference' },
  { key: 'remarks', label: 'Remarks / Notes', hint: 'Optional comments' },
];

export function ExcelMappingStudio({
  token,
  activeUnit,
  canEdit,
  isAdmin,
  excelImports,
  archivedRecordTotal,
  onDataChanged,
}: ExcelMappingStudioProps) {
  const [studioTab, setStudioTab] = useState<'import' | 'registry'>(canEdit ? 'import' : 'registry');
  const [selectedOfficer, setSelectedOfficer] = useState<IasOfficerKey>('suboor');
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [mapping, setMapping] = useState<ColumnMapping>({
    appId: '',
    name: '',
    gp: '',
    hearingDate: '',
    attendance: '',
    stage: '',
    memoNo: '',
    remarks: '',
  });
  const [stageOverrides, setStageOverrides] = useState<
    Record<string, PipelineStageKey | 'unassigned'>
  >({});
  const [syncToPipeline, setSyncToPipeline] = useState(true);
  const [archiveRecords, setArchiveRecords] = useState(true);
  const [mergeMode, setMergeMode] = useState<ExcelMergeMode>(
    archivedRecordTotal > 0 ? 'update_existing_only' : 'merge_append'
  );
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Case Registry Search state (server-side query)
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registryMatchedCount, setRegistryMatchedCount] = useState(0);
  const [registryRecords, setRegistryRecords] = useState<
    (MappedCaseRecord & { iasOfficer: IasOfficerKey })[]
  >([]);
  const [regSearch, setRegSearch] = useState('');
  const [regOfficer, setRegOfficer] = useState<'all' | IasOfficerKey>('all');
  const [regStage, setRegStage] = useState<'all' | PipelineStageKey | 'unassigned'>('all');

  // Admin Case Record Editor State (appId and hearingDate permanently locked)
  const [editingRecord, setEditingRecord] = useState<
    (MappedCaseRecord & { iasOfficer: IasOfficerKey }) | null
  >(null);
  const [editRecName, setEditRecName] = useState('');
  const [editRecGp, setEditRecGp] = useState('');
  const [editRecAttendance, setEditRecAttendance] = useState<'Attended' | 'Absent' | 'Unknown'>(
    'Attended'
  );
  const [editRecStage, setEditRecStage] = useState<PipelineStageKey | 'unassigned'>('unassigned');
  const [editRecMemo, setEditRecMemo] = useState('');
  const [editRecRemarks, setEditRecRemarks] = useState('');
  const [savingRecord, setSavingRecord] = useState(false);

  const openRecordEditor = (rec: MappedCaseRecord & { iasOfficer: IasOfficerKey }) => {
    setEditingRecord(rec);
    setEditRecName(rec.name || '');
    setEditRecGp(rec.gp || '');
    setEditRecAttendance(rec.attendance);
    setEditRecStage(rec.stage);
    setEditRecMemo(rec.memoNo || '');
    setEditRecRemarks(rec.remarks || '');
    setFeedback(null);
  };

  const activeSheet = workbook?.sheets[sheetIdx] ?? null;

  const mappedResult = useMemo(() => {
    if (!activeSheet) return null;
    return applyColumnMapping(activeSheet.rows, mapping, stageOverrides);
  }, [activeSheet, mapping, stageOverrides]);

  const baseline = IAS_BASELINES[selectedOfficer];

  const handleFileUpload = async (file: File) => {
    setParsing(true);
    setFeedback(null);
    setStageOverrides({});
    try {
      const parsed = await parseExcelFile(file);
      if (parsed.sheets.length === 0) {
        setFeedback({ type: 'err', msg: 'The selected workbook contains no readable sheets.' });
        return;
      }
      setWorkbook(parsed);
      setSheetIdx(0);
      setMapping(autoGuessMapping(parsed.sheets[0].headers));
      const lower = file.name.toLowerCase();
      if (lower.includes('saksham') || lower.includes('bhatia')) {
        setSelectedOfficer('saksham');
      } else if (lower.includes('suboor') || lower.includes('khan')) {
        setSelectedOfficer('suboor');
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to parse Excel file.',
      });
    } finally {
      setParsing(false);
    }
  };

  const loadRegistry = async () => {
    setRegistryLoading(true);
    try {
      const res = await apiClient.searchCaseRecords(token, {
        q: regSearch.trim(),
        officer: regOfficer,
        stage: regStage,
      });
      setRegistryRecords(res.records);
      setRegistryMatchedCount(res.matchedCount);
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to search case registry.',
      });
    } finally {
      setRegistryLoading(false);
    }
  };

  useEffect(() => {
    if (studioTab !== 'registry') return;
    const handle = window.setTimeout(() => {
      void loadRegistry();
    }, 180);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioTab, regSearch, regOfficer, regStage, archivedRecordTotal]);

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setStudioTab('import')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              studioTab === 'import'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {canEdit ? 'Excel Upload & Column Mapper' : 'Excel Import Audit History'}
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('registry')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              studioTab === 'registry'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Searchable Case Registry ({archivedRecordTotal.toLocaleString('en-IN')})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadOfficialTemplate('suboor')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Template: Mohd Suboor Khan, IAS
          </button>
          <button
            type="button"
            onClick={() => downloadOfficialTemplate('saksham')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Template: Saksham Bhatia, IAS
          </button>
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

      {studioTab === 'import' ? (
        <div className="space-y-6">
          {/* Step 1: Select IAS Officer & Upload Excel File (Admin / BDMO only) */}
          {canEdit && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    1. Select IAS Hearing Dataset & Upload Excel Workbook
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Upload .xlsx, .xls, or .csv files for Mohd Suboor Khan, IAS or Saksham Bhatia,
                    IAS to map columns and reconcile against completed baselines.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSelectedOfficer('suboor')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      selectedOfficer === 'suboor'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Mohd Suboor Khan, IAS (4,301 / 2,726)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedOfficer('saksham')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      selectedOfficer === 'saksham'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Saksham Bhatia, IAS (3,331 / 2,177)
                  </button>
                </div>
              </div>

              <label className="block border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:border-[#1E3A8A] hover:bg-slate-50/70 transition-colors cursor-pointer">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileUpload(file);
                    e.target.value = '';
                  }}
                />
                <Upload className="w-7 h-7 text-[#1E3A8A] mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-slate-900">
                  {parsing
                    ? 'Reading workbook sheets and headers...'
                    : workbook
                    ? `Loaded: ${workbook.fileName} (${activeSheet?.rows.length.toLocaleString('en-IN') ?? 0} rows) — Click to replace`
                    : `Upload Excel file for ${baseline.fullName}`}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Supports .xlsx, .xls, and .csv · Parsed locally before verified server commit
                </p>
              </label>

              {workbook && workbook.sheets.length > 1 && (
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <span className="text-xs font-medium text-slate-700">Active Worksheet:</span>
                  {workbook.sheets.map((sh, idx) => (
                    <button
                      key={sh.name}
                      type="button"
                      onClick={() => {
                        setSheetIdx(idx);
                        setMapping(autoGuessMapping(sh.headers));
                        setStageOverrides({});
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        sheetIdx === idx
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {sh.name} ({sh.rows.length.toLocaleString('en-IN')})
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 2 & 3: Interactive Column Mapping & Reconciliation Preview */}
          {canEdit && activeSheet && mappedResult && (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      2. Map Excel Columns to Monitoring Schema
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Detected {activeSheet.headers.length} columns in sheet &ldquo;{activeSheet.name}&rdquo;.
                      Adjust any auto-matched column below.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {MAPPING_FIELDS.map((field) => (
                      <div key={field.key}>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          {field.label}
                        </label>
                        <select
                          value={mapping[field.key]}
                          onChange={(e) =>
                            setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="">— Not Mapped —</option>
                          {activeSheet.headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                        <span className="text-[11px] text-slate-400">{field.hint}</span>
                      </div>
                    ))}
                  </div>

                  {mappedResult.stats.uniqueStageRawValues.length > 0 && (
                    <div className="border-t border-slate-200 pt-4 space-y-3">
                      <div>
                        <h3 className="text-xs font-semibold text-slate-800">
                          Stage Value Normalization ({mappedResult.stats.uniqueStageRawValues.length} distinct values found)
                        </h3>
                        <p className="text-xs text-slate-500">
                          Override how Excel status strings map into the 6 official pipeline stages.
                        </p>
                      </div>
                      <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                        {mappedResult.stats.uniqueStageRawValues.map((rawVal) => {
                          const currentTarget =
                            stageOverrides[rawVal] ??
                            mappedResult.records.find(
                              (r, idx) =>
                                String(activeSheet.rows[idx]?.[mapping.stage] ?? '').trim() ===
                                rawVal
                            )?.stage ??
                            'unassigned';
                          return (
                            <div
                              key={rawVal}
                              className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="font-mono text-slate-700 truncate">{rawVal}</span>
                              <select
                                value={currentTarget}
                                onChange={(e) =>
                                  setStageOverrides((prev) => ({
                                    ...prev,
                                    [rawVal]: e.target.value as PipelineStageKey | 'unassigned',
                                  }))
                                }
                                className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white shrink-0"
                              >
                                <option value="unassigned">Unassigned</option>
                                {PIPELINE_STAGES.map((st) => (
                                  <option key={st.key} value={st.key}>
                                    {st.order}. {st.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        3. Baseline Reconciliation ({baseline.fullName})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Comparing uploaded Excel dataset against official Ranaghat-I baseline
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
                      <div>
                        <span className="text-slate-500 block">Excel Rows Parsed</span>
                        <span className="text-lg font-mono font-bold tabular-nums text-slate-900">
                          {mappedResult.stats.totalRows.toLocaleString('en-IN')}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          Baseline: {baseline.totalHeardScheduled.toLocaleString('en-IN')} (
                          {mappedResult.stats.totalRows - baseline.totalHeardScheduled >= 0 ? '+' : ''}
                          {(
                            mappedResult.stats.totalRows - baseline.totalHeardScheduled
                          ).toLocaleString('en-IN')}
                          )
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Mapped Attended</span>
                        <span className="text-lg font-mono font-bold tabular-nums text-emerald-700">
                          {mappedResult.stats.attendedCount.toLocaleString('en-IN')}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          Baseline: {baseline.attended.toLocaleString('en-IN')} · Absent:{' '}
                          {mappedResult.stats.absentCount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-800">
                        Detected 6-Stage Breakdown
                      </p>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
                        {PIPELINE_STAGES.map((st) => (
                          <div key={st.key} className="px-3 py-2 flex items-center justify-between">
                            <span className="text-slate-700">
                              {st.order}. {st.label}
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {mappedResult.stats.stageCounts[st.key].toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 pt-2 border-t border-slate-200">
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          Non-Destructive Merge Mode (Previous Data Never Removed)
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Existing records and earlier DEO/stage totals are always kept intact.
                          Only non-empty mapped columns update matched Application IDs.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            name="excelMergeMode"
                            value="update_existing_only"
                            checked={mergeMode === 'update_existing_only'}
                            onChange={() => setMergeMode('update_existing_only')}
                            className="mt-0.5"
                          />
                          <span>
                            <strong className="text-slate-900">
                              Update Existing Records Only (Strict Match)
                            </strong>
                            <span className="block text-[11px] text-slate-500 mt-0.5">
                              Patches fields only where Application ID already exists in stored
                              data. Unmatched rows are skipped; zero old rows removed.
                            </span>
                          </span>
                        </label>

                        <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            name="excelMergeMode"
                            value="merge_append"
                            checked={mergeMode === 'merge_append'}
                            onChange={() => setMergeMode('merge_append')}
                            className="mt-0.5"
                          />
                          <span>
                            <strong className="text-slate-900">
                              Update Existing & Append New Records
                            </strong>
                            <span className="block text-[11px] text-slate-500 mt-0.5">
                              Updates matched Application IDs in place and appends new Application
                              IDs while preserving every previously stored record.
                            </span>
                          </span>
                        </label>
                      </div>

                      <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={syncToPipeline}
                          onChange={(e) => setSyncToPipeline(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300"
                        />
                        <span>
                          <strong>Merge upward into live 6-stage pipeline</strong> for{' '}
                          {baseline.fullName} (never lowers existing stage counts)
                        </span>
                      </label>

                      <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={archiveRecords}
                          onChange={(e) => setArchiveRecords(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300"
                        />
                        <span>
                          <strong>Merge mapped rows into Case Registry</strong> (
                          {mappedResult.records.length.toLocaleString('en-IN')} candidate rows)
                        </span>
                      </label>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      disabled={committing || mappedResult.records.length === 0}
                      onClick={async () => {
                        setCommitting(true);
                        setFeedback(null);
                        try {
                          const mappingSummary = MAPPING_FIELDS.filter((f) => mapping[f.key])
                            .map((f) => `${f.label}←${mapping[f.key]}`)
                            .join('; ');
                          const gpSummary = mappedResult.stats.gpBreakdown
                            .slice(0, 15)
                            .map((g) => `${g.gp}: ${g.count} (${g.attended} att.)`)
                            .join(' | ');

                          const res = await apiClient.commitExcelImport(token, {
                            iasOfficer: selectedOfficer,
                            fileName: workbook!.fileName,
                            sheetName: activeSheet.name,
                            totalRows: mappedResult.stats.totalRows,
                            attendedCount: mappedResult.stats.attendedCount,
                            absentCount: mappedResult.stats.absentCount,
                            stageCounts: mappedResult.stats.stageCounts,
                            mappingSummary,
                            gpBreakdownSummary: gpSummary,
                            syncAppliedToPipeline: syncToPipeline,
                            archiveRecords,
                            mergeMode,
                            activeUnit,
                            records: archiveRecords ? mappedResult.records : [],
                          });
                          await onDataChanged();
                          setFeedback({
                            type: 'ok',
                            msg: `Merged Excel data for ${baseline.fullName}: Updated ${res.summary.updatedCount.toLocaleString('en-IN')} existing · Added ${res.summary.addedCount.toLocaleString('en-IN')} new · Preserved ${res.summary.preservedCount.toLocaleString('en-IN')} prior records (Total stored: ${res.summary.totalOfficerRecords.toLocaleString('en-IN')}, 0 removed).`,
                          });
                        } catch (err) {
                          setFeedback({
                            type: 'err',
                            msg: err instanceof Error ? err.message : 'Excel commit failed.',
                          });
                        } finally {
                          setCommitting(false);
                        }
                      }}
                      className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Database className="w-4 h-4" />
                      {committing
                        ? 'Merging Dataset...'
                        : mergeMode === 'update_existing_only'
                        ? 'Update Existing Records Only'
                        : 'Merge & Update Mapped Dataset'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Mapped Preview Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Mapped Data Preview (Showing first 12 of{' '}
                    {mappedResult.records.length.toLocaleString('en-IN')} rows)
                  </h3>
                  <span className="text-xs text-slate-500">
                    GP / Wards detected: {mappedResult.stats.gpBreakdown.length}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                        <th className="text-left py-2.5 px-4">Application ID</th>
                        <th className="text-left py-2.5 px-4">Applicant Name</th>
                        <th className="text-left py-2.5 px-4">GP / Municipality</th>
                        <th className="text-left py-2.5 px-4">Hearing Date</th>
                        <th className="text-left py-2.5 px-4">Attendance</th>
                        <th className="text-left py-2.5 px-4">Mapped Stage</th>
                        <th className="text-left py-2.5 px-4">Memo No</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {mappedResult.records.slice(0, 12).map((rec, i) => (
                        <tr key={`${rec.appId}_${i}`} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-4 font-mono text-slate-900">{rec.appId}</td>
                          <td className="py-2.5 px-4 text-slate-800">{rec.name || '—'}</td>
                          <td className="py-2.5 px-4 text-slate-600">{rec.gp}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">
                            {rec.hearingDate || '—'}
                          </td>
                          <td className="py-2.5 px-4 font-medium">
                            <span
                              className={
                                rec.attendance === 'Attended'
                                  ? 'text-emerald-700'
                                  : rec.attendance === 'Absent'
                                  ? 'text-slate-500'
                                  : 'text-amber-700'
                              }
                            >
                              {rec.attendance}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-800">
                            {formatStageLabel(rec.stage)}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">
                            {rec.memoNo || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* Historical Excel Import Audit Log */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Excel Integration Audit History
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All Excel datasets mapped and committed to desk {DESK_ID}
              </p>
            </div>
            {excelImports.length === 0 ? (
              <div className="py-10 px-6 text-center text-xs text-slate-500">
                <FileSpreadsheet className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                No Excel datasets have been committed yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                      <th className="text-left py-3 px-5">Workbook & Sheet</th>
                      <th className="text-left py-3 px-4">IAS Officer</th>
                      <th className="text-right py-3 px-4">Total Rows</th>
                      <th className="text-right py-3 px-4">Attended</th>
                      <th className="text-left py-3 px-4">Merge Outcome</th>
                      <th className="text-left py-3 px-4">Pipeline Sync</th>
                      <th className="text-left py-3 px-5">Imported By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {excelImports.map((imp) => (
                      <tr key={imp.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-5">
                          <div className="font-medium text-slate-900">{imp.fileName}</div>
                          <div className="text-slate-500">Sheet: {imp.sheetName}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-800">
                          {IAS_BASELINES[imp.iasOfficer].fullName}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          {imp.totalRows.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {imp.attendedCount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                          {imp.mergeMode ? (
                            <div>
                              <div>
                                Upd {(imp.updatedRecordCount ?? 0).toLocaleString('en-IN')} · Add{' '}
                                {(imp.addedRecordCount ?? 0).toLocaleString('en-IN')}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Kept {(imp.preservedRecordCount ?? 0).toLocaleString('en-IN')} ·{' '}
                                {imp.mergeMode === 'update_existing_only'
                                  ? 'Existing Only'
                                  : 'Merge + Append'}
                              </div>
                            </div>
                          ) : (
                            <span>
                              {imp.archivedRecordCount.toLocaleString('en-IN')} archived
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {imp.syncAppliedToPipeline ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Merged Live
                            </span>
                          ) : (
                            <span className="text-slate-500">Audit Only</span>
                          )}
                        </td>
                        <td className="py-3 px-5 text-slate-600">{imp.importedByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Searchable Case Registry Tab */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                placeholder="Search Application ID, applicant name, GP, or memo..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={regOfficer}
                onChange={(e) => setRegOfficer(e.target.value as 'all' | IasOfficerKey)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Both IAS Officers</option>
                <option value="suboor">Mohd Suboor Khan, IAS</option>
                <option value="saksham">Saksham Bhatia, IAS</option>
              </select>

              <select
                value={regStage}
                onChange={(e) =>
                  setRegStage(e.target.value as 'all' | PipelineStageKey | 'unassigned')
                }
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">All Stages</option>
                {PIPELINE_STAGES.map((st) => (
                  <option key={st.key} value={st.key}>
                    {st.order}. {st.label}
                  </option>
                ))}
                <option value="unassigned">Unassigned</option>
              </select>

              <button
                type="button"
                disabled={registryLoading}
                onClick={() => void loadRegistry()}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                {registryLoading ? 'Loading...' : 'Refresh'}
              </button>
            </div>
          </div>

          {isAdmin && editingRecord && (
            <div className="p-5 bg-blue-50/40 border-b-2 border-[#1E3A8A] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Admin Modify Case Record — {editingRecord.appId} (
                    {IAS_BASELINES[editingRecord.iasOfficer].shortName})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Application ID and Hearing Date (
                    <span className="font-mono">{editingRecord.hearingDate || 'N/A'}</span>) are
                    locked to protect historical integrity.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-white"
                >
                  Cancel
                </button>
              </div>
              <form
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingRecord(true);
                  setFeedback(null);
                  try {
                    await apiClient.updateCaseRecord(token, {
                      iasOfficer: editingRecord.iasOfficer,
                      appId: editingRecord.appId,
                      name: editRecName.trim(),
                      gp: editRecGp.trim(),
                      attendance: editRecAttendance,
                      stage: editRecStage,
                      memoNo: editRecMemo.trim(),
                      remarks: editRecRemarks.trim(),
                    });
                    const savedId = editingRecord.appId;
                    setEditingRecord(null);
                    await loadRegistry();
                    await onDataChanged();
                    setFeedback({
                      type: 'ok',
                      msg: `Modified archived case record "${savedId}" (original hearing date preserved).`,
                    });
                  } catch (err) {
                    setFeedback({
                      type: 'err',
                      msg: err instanceof Error ? err.message : 'Unable to modify case record.',
                    });
                  } finally {
                    setSavingRecord(false);
                  }
                }}
              >
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Applicant Name
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editRecName}
                    onChange={(e) => setEditRecName(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    GP / Ward
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={editRecGp}
                    onChange={(e) => setEditRecGp(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Attendance
                  </label>
                  <select
                    value={editRecAttendance}
                    onChange={(e) =>
                      setEditRecAttendance(e.target.value as 'Attended' | 'Absent' | 'Unknown')
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Attended">Attended</option>
                    <option value="Absent">Absent</option>
                    <option value="Unknown">Unknown</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Stage</label>
                  <select
                    value={editRecStage}
                    onChange={(e) =>
                      setEditRecStage(e.target.value as PipelineStageKey | 'unassigned')
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="unassigned">Unassigned</option>
                    {PIPELINE_STAGES.map((st) => (
                      <option key={st.key} value={st.key}>
                        {st.order}. {st.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Memo No
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={editRecMemo}
                    onChange={(e) => setEditRecMemo(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    disabled={savingRecord}
                    className="w-full py-1.5 px-3 text-xs font-semibold text-white bg-[#1E3A8A] rounded-md hover:bg-[#172E6E] inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {savingRecord ? 'Saving...' : 'Save Record'}
                  </button>
                </div>
                <div className="sm:col-span-2 lg:col-span-6">
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Remarks
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={editRecRemarks}
                    onChange={(e) => setEditRecRemarks(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                </div>
              </form>
            </div>
          )}

          {registryLoading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Searching archived IAS case records...
            </div>
          ) : registryRecords.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="text-sm font-medium text-slate-700">No matching case records found</p>
              <p className="text-xs text-slate-500 mt-1">
                {archivedRecordTotal === 0
                  ? 'Upload an IAS Excel file in the Upload & Column Mapper tab with "Archive mapped rows" enabled.'
                  : 'Try adjusting your search keywords or stage filter.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="px-5 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                Showing {registryRecords.length} of {registryMatchedCount.toLocaleString('en-IN')}{' '}
                matching records ({archivedRecordTotal.toLocaleString('en-IN')} archived rows total)
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                    <th className="text-left py-2.5 px-4">Application ID</th>
                    <th className="text-left py-2.5 px-4">Applicant Name</th>
                    <th className="text-left py-2.5 px-4">IAS Officer</th>
                    <th className="text-left py-2.5 px-4">GP / Ward</th>
                    <th className="text-left py-2.5 px-4">Hearing Date</th>
                    <th className="text-left py-2.5 px-4">Attendance</th>
                    <th className="text-left py-2.5 px-4">Stage</th>
                    <th className="text-left py-2.5 px-4">Memo No</th>
                    {isAdmin && <th className="text-right py-2.5 px-4">Admin</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {registryRecords.map((rec, idx) => (
                    <tr
                      key={`${rec.appId}_${idx}`}
                      className={
                        editingRecord?.appId === rec.appId &&
                        editingRecord?.iasOfficer === rec.iasOfficer
                          ? 'bg-blue-50/60'
                          : 'hover:bg-slate-50/60'
                      }
                    >
                      <td className="py-2.5 px-4 font-mono text-slate-900">{rec.appId}</td>
                      <td className="py-2.5 px-4 text-slate-800">{rec.name || '—'}</td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {IAS_BASELINES[rec.iasOfficer].shortName}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{rec.gp}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">
                        {rec.hearingDate || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800">{rec.attendance}</td>
                      <td className="py-2.5 px-4 text-slate-800">
                        {formatStageLabel(rec.stage)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">{rec.memoNo || '—'}</td>
                      {isAdmin && (
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openRecordEditor(rec)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#1E3A8A] bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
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
      )}
    </div>
  );
}
