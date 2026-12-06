import * as XLSX from 'xlsx';
import {
  COMBINED_BASELINE,
  DESK_ID,
  DISTRICT_NAME,
  IAS_BASELINES,
  OFFICE_NAME,
  PIPELINE_STAGES,
  PORTAL_TITLE,
  formatOfficerName,
  formatReportDateDisplay,
  formatSavedTimestamp,
  formatStageLabel,
  type DeoSchedule,
  type DeskState,
  type DispatchLot,
  type IasOfficerKey,
  type MappedCaseRecord,
  type PipelineStageKey,
  type ShiftHandover,
  type ShiftLog,
} from '../types/caa';

export interface ParsedWorkbookSheet {
  name: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

export interface ParsedWorkbook {
  fileName: string;
  sheets: ParsedWorkbookSheet[];
}

export interface ColumnMapping {
  appId: string;
  name: string;
  gp: string;
  hearingDate: string;
  attendance: string;
  stage: string;
  memoNo: string;
  remarks: string;
}

export interface ExcelMappingStats {
  totalRows: number;
  attendedCount: number;
  absentCount: number;
  unknownAttendanceCount: number;
  stageCounts: Record<PipelineStageKey, number>;
  unassignedStageCount: number;
  gpBreakdown: { gp: string; count: number; attended: number }[];
  uniqueStageRawValues: string[];
}

export async function parseExcelFile(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

  const sheets: ParsedWorkbookSheet[] = workbook.SheetNames.map((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });

    if (matrix.length === 0) {
      return { name: sheetName, headers: [], rows: [] };
    }

    // Find the first non-empty header row (handles title rows in govt spreadsheets)
    let headerIdx = 0;
    let bestScore = 0;
    for (let i = 0; i < Math.min(matrix.length, 8); i++) {
      const row = matrix[i] ?? [];
      const nonEmpty = row.filter((cell) => String(cell ?? '').trim().length > 0).length;
      if (nonEmpty > bestScore) {
        bestScore = nonEmpty;
        headerIdx = i;
      }
    }

    const rawHeaders = (matrix[headerIdx] ?? []).map((cell, idx) => {
      const cleaned = String(cell ?? '').trim();
      return cleaned || `Column_${idx + 1}`;
    });

    // Deduplicate identical header names
    const seen = new Map<string, number>();
    const headers = rawHeaders.map((h) => {
      const count = seen.get(h) ?? 0;
      seen.set(h, count + 1);
      return count === 0 ? h : `${h} (${count + 1})`;
    });

    const rows: Record<string, unknown>[] = [];
    for (let r = headerIdx + 1; r < matrix.length; r++) {
      const rowArr = matrix[r] ?? [];
      const hasData = rowArr.some((cell) => String(cell ?? '').trim().length > 0);
      if (!hasData) continue;
      const obj: Record<string, unknown> = {};
      headers.forEach((header, idx) => {
        const val = rowArr[idx];
        if (val instanceof Date) {
          const yyyy = val.getFullYear();
          const mm = String(val.getMonth() + 1).padStart(2, '0');
          const dd = String(val.getDate()).padStart(2, '0');
          obj[header] = `${yyyy}-${mm}-${dd}`;
        } else {
          obj[header] = val ?? '';
        }
      });
      rows.push(obj);
    }

    return { name: sheetName, headers, rows };
  });

  return { fileName: file.name, sheets };
}

function matchHeader(headers: string[], patterns: RegExp[]): string {
  for (const pat of patterns) {
    const found = headers.find((h) => pat.test(h.toLowerCase()));
    if (found) return found;
  }
  return '';
}

export function autoGuessMapping(headers: string[]): ColumnMapping {
  return {
    appId: matchHeader(headers, [
      /app.*(no|id|num)/,
      /arn/,
      /file.*(no|id|num)/,
      /case.*(no|id)/,
      /ref.*(no|id)/,
      /sl\.?\s*no/,
      /^id$/,
    ]),
    name: matchHeader(headers, [
      /applicant.*name/,
      /candidate.*name/,
      /^name$/,
      /full.*name/,
      /person/,
    ]),
    gp: matchHeader(headers, [
      /gram\s*panchayat/,
      /\bgp\b/,
      /municipality/,
      /ward/,
      /mouza/,
      /village/,
      /block/,
      /address/,
    ]),
    hearingDate: matchHeader(headers, [/hearing.*date/, /date.*hearing/, /\bdate\b/, /\bdt\b/]),
    attendance: matchHeader(headers, [/attend/, /present/, /appear/, /hearing.*status/]),
    stage: matchHeader(headers, [
      /pipeline/,
      /current.*stage/,
      /\bstage\b/,
      /movement/,
      /sib.*status/,
      /file.*status/,
      /\bstatus\b/,
    ]),
    memoNo: matchHeader(headers, [/memo/, /dispatch/, /lot/, /letter.*no/]),
    remarks: matchHeader(headers, [/remark/, /comment/, /note/, /observation/]),
  };
}

export function normalizeAttendance(raw: unknown): 'Attended' | 'Absent' | 'Unknown' {
  const v = String(raw ?? '').trim().toLowerCase();
  if (!v) return 'Unknown';
  if (
    v === 'p' ||
    v === 'y' ||
    v === 'yes' ||
    v === '1' ||
    v.includes('present') ||
    v.includes('attended') ||
    v.includes('appeared') ||
    v.includes('heard') ||
    v.includes('completed')
  ) {
    return 'Attended';
  }
  if (
    v === 'a' ||
    v === 'n' ||
    v === 'no' ||
    v === '0' ||
    v.includes('absent') ||
    v.includes('not attended') ||
    v.includes('unattended') ||
    v.includes('not present') ||
    v.includes('did not appear')
  ) {
    return 'Absent';
  }
  return 'Unknown';
}

export function normalizeStage(
  raw: unknown,
  overrides?: Record<string, PipelineStageKey | 'unassigned'>
): PipelineStageKey | 'unassigned' {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return 'unassigned';
  if (overrides && overrides[trimmed]) {
    return overrides[trimmed];
  }
  const v = trimmed.toLowerCase();
  if (v.includes('dm') || v.includes('magistrate') || v.includes('nadia') || v.includes('disposed')) {
    return 'forwarded_dm';
  }
  if (v.includes('screen')) {
    return 'screening';
  }
  if (
    (v.includes('sib') && (v.includes('invest') || v.includes('report') || v.includes('receiv') || v.includes('verif') || v.includes('done') || v.includes('return'))) ||
    v.includes('investigated')
  ) {
    return 'sib_investigated';
  }
  if (v.includes('sib') || v.includes('forward')) {
    return 'forwarded_sib';
  }
  if (v.includes('upload') || v.includes('portal') || v.includes('digit')) {
    return 'uploading';
  }
  if (v.includes('scan')) {
    return 'scanning';
  }
  return 'unassigned';
}

export function applyColumnMapping(
  rows: Record<string, unknown>[],
  mapping: ColumnMapping,
  stageOverrides?: Record<string, PipelineStageKey | 'unassigned'>
): { records: MappedCaseRecord[]; stats: ExcelMappingStats } {
  const stageCounts: Record<PipelineStageKey, number> = {
    scanning: 0,
    uploading: 0,
    forwarded_sib: 0,
    sib_investigated: 0,
    screening: 0,
    forwarded_dm: 0,
  };
  let attendedCount = 0;
  let absentCount = 0;
  let unknownAttendanceCount = 0;
  let unassignedStageCount = 0;
  const gpMap = new Map<string, { count: number; attended: number }>();
  const rawStagesSet = new Set<string>();

  const records: MappedCaseRecord[] = rows.map((row, idx) => {
    const appIdRaw = mapping.appId ? String(row[mapping.appId] ?? '').trim() : `ROW-${idx + 1}`;
    const nameRaw = mapping.name ? String(row[mapping.name] ?? '').trim() : '';
    const gpRaw = mapping.gp ? String(row[mapping.gp] ?? '').trim() : 'Unspecified';
    const hearingDateRaw = mapping.hearingDate ? String(row[mapping.hearingDate] ?? '').trim() : '';
    const attendance = mapping.attendance ? normalizeAttendance(row[mapping.attendance]) : 'Unknown';
    const rawStageStr = mapping.stage ? String(row[mapping.stage] ?? '').trim() : '';
    if (rawStageStr) rawStagesSet.add(rawStageStr);
    const stage = mapping.stage ? normalizeStage(rawStageStr, stageOverrides) : 'unassigned';
    const memoNoRaw = mapping.memoNo ? String(row[mapping.memoNo] ?? '').trim() : '';
    const remarksRaw = mapping.remarks ? String(row[mapping.remarks] ?? '').trim() : '';

    if (attendance === 'Attended') attendedCount++;
    else if (attendance === 'Absent') absentCount++;
    else unknownAttendanceCount++;

    if (stage === 'unassigned') {
      unassignedStageCount++;
    } else {
      stageCounts[stage]++;
    }

    const gpKey = gpRaw || 'Unspecified';
    const existingGp = gpMap.get(gpKey) ?? { count: 0, attended: 0 };
    existingGp.count++;
    if (attendance === 'Attended') existingGp.attended++;
    gpMap.set(gpKey, existingGp);

    return {
      appId: appIdRaw.slice(0, 60) || `ROW-${idx + 1}`,
      name: nameRaw.slice(0, 80),
      gp: gpKey.slice(0, 60),
      hearingDate: hearingDateRaw.slice(0, 24),
      attendance,
      stage,
      memoNo: memoNoRaw.slice(0, 60),
      remarks: remarksRaw.slice(0, 120),
    };
  });

  const gpBreakdown = Array.from(gpMap.entries())
    .map(([gp, val]) => ({ gp, count: val.count, attended: val.attended }))
    .sort((a, b) => b.count - a.count);

  return {
    records,
    stats: {
      totalRows: rows.length,
      attendedCount,
      absentCount,
      unknownAttendanceCount,
      stageCounts,
      unassignedStageCount,
      gpBreakdown,
      uniqueStageRawValues: Array.from(rawStagesSet).slice(0, 40),
    },
  };
}

export function downloadOfficialTemplate(officer: IasOfficerKey) {
  const officerMeta = IAS_BASELINES[officer];
  const sampleRows = [
    {
      'Sl No': 1,
      'Application No': officer === 'suboor' ? 'CAA/RGT1/MSK/0001' : 'CAA/RGT1/SB/0001',
      'Applicant Name': 'Sample Applicant Record',
      'GP / Municipality': 'Habibpur GP',
      'Hearing Date': '2026-11-18',
      'Attendance Status': 'Attended',
      'Current Stage': 'Scanning',
      'Dispatch Memo No': 'Memo No. 101/BDO/RGT-I/CAA',
      Remarks: `Template row for ${officerMeta.fullName} (Baseline Total: ${officerMeta.totalHeardScheduled}, Attended: ${officerMeta.attended})`,
    },
    {
      'Sl No': 2,
      'Application No': officer === 'suboor' ? 'CAA/RGT1/MSK/0002' : 'CAA/RGT1/SB/0002',
      'Applicant Name': 'Second Sample Record',
      'GP / Municipality': 'Payradanga GP',
      'Hearing Date': '2026-11-19',
      'Attendance Status': 'Attended',
      'Current Stage': 'Forwarded to SIB',
      'Dispatch Memo No': 'Memo No. 104/BDO/RGT-I/CAA',
      Remarks: 'Valid stages: Scanning, Uploading, Forwarded to SIB, SIB Investigated, Screening, Forwarded to DM, Nadia',
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws, officer === 'suboor' ? 'Mohd_Suboor_Khan_IAS' : 'Saksham_Bhatia_IAS');
  XLSX.writeFile(wb, `CAA_Desk_Template_${officer === 'suboor' ? 'Mohd_Suboor_Khan_IAS' : 'Saksham_Bhatia_IAS'}.xlsx`);
}

export function exportSituationReportExcel(
  desk: DeskState,
  lots: DispatchLot[],
  shiftLogs: ShiftLog[],
  handovers: ShiftHandover[],
  deoSchedules: DeoSchedule[],
  generatedBy: string
) {
  const wb = XLSX.utils.book_new();
  const reportDateLabel = formatReportDateDisplay(desk.reportDate);
  const lastSavedStr = formatSavedTimestamp(desk.updatedAtIso, desk.reportDate);

  // Sheet 1: Executive Summary & IAS Baselines
  const summaryRows = [
    { Metric: 'Portal', Value: `${PORTAL_TITLE} — ${OFFICE_NAME}, ${DISTRICT_NAME}` },
    { Metric: 'Desk ID', Value: DESK_ID },
    { Metric: 'Report Date (Locked)', Value: reportDateLabel },
    { Metric: 'Last Saved Update', Value: lastSavedStr },
    { Metric: 'Prepared By', Value: generatedBy },
    { Metric: 'Active 24x7 Shift', Value: desk.activeShift },
    { Metric: '', Value: '' },
    { Metric: 'Mohd Suboor Khan, IAS — Hearing Total', Value: desk.suboorBaselineTotal },
    { Metric: 'Mohd Suboor Khan, IAS — Attended', Value: desk.suboorBaselineAttended },
    { Metric: 'Mohd Suboor Khan, IAS — Attendance %', Value: `${((desk.suboorBaselineAttended / Math.max(1, desk.suboorBaselineTotal)) * 100).toFixed(2)}%` },
    { Metric: 'Saksham Bhatia, IAS — Hearing Total', Value: desk.sakshamBaselineTotal },
    { Metric: 'Saksham Bhatia, IAS — Attended', Value: desk.sakshamBaselineAttended },
    { Metric: 'Saksham Bhatia, IAS — Attendance %', Value: `${((desk.sakshamBaselineAttended / Math.max(1, desk.sakshamBaselineTotal)) * 100).toFixed(2)}%` },
    { Metric: 'Combined Baseline Total', Value: desk.suboorBaselineTotal + desk.sakshamBaselineTotal },
    { Metric: 'Combined Baseline Attended', Value: desk.suboorBaselineAttended + desk.sakshamBaselineAttended },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'SITREP_Summary');

  // Sheet 2: 6-Stage Pipeline Matrix
  const totalAttended = Math.max(1, desk.suboorBaselineAttended + desk.sakshamBaselineAttended);
  const pipelineRows = PIPELINE_STAGES.map((stage) => {
    const suboorVal = desk[stage.suboorField];
    const sakshamVal = desk[stage.sakshamField];
    const combined = suboorVal + sakshamVal;
    return {
      'Stage #': stage.order,
      'Pipeline Stage': stage.label,
      'Primary Stakeholder Unit': stage.ownerUnit,
      'Mohd Suboor Khan, IAS': suboorVal,
      'Suboor % of Attended': `${((suboorVal / Math.max(1, desk.suboorBaselineAttended)) * 100).toFixed(1)}%`,
      'Saksham Bhatia, IAS': sakshamVal,
      'Saksham % of Attended': `${((sakshamVal / Math.max(1, desk.sakshamBaselineAttended)) * 100).toFixed(1)}%`,
      'Combined Files': combined,
      'Combined % of Attended': `${((combined / totalAttended) * 100).toFixed(1)}%`,
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pipelineRows), 'Pipeline_6_Stages');

  // Sheet 3: Tracked Dispatch Lots
  const lotRows = lots.map((lot) => ({
    'Memo Number': lot.memoNumber,
    'Dispatch Date': lot.dispatchDate,
    'IAS Officer': formatOfficerName(lot.iasOfficer),
    'From Stage': formatStageLabel(lot.fromStage),
    'To Stage': formatStageLabel(lot.toStage),
    'File Count': lot.fileCount,
    'Sending Unit': lot.sendingUnit,
    'Receiving Unit': lot.receivingUnit,
    'Messenger': lot.messengerName,
    'Status': lot.status.replace('_', ' ').toUpperCase(),
    'Dispatched By': lot.createdByName,
    'Acknowledged By': lot.acknowledgedByName || 'Pending',
    'Acknowledged At': lot.acknowledgedAtStr || '-',
    'Remarks': lot.remarks,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(lotRows.length ? lotRows : [{ Info: 'No dispatch lots recorded yet' }]),
    'Dispatch_Lots'
  );

  // Sheet 4: 24x7 Shift Movement Logs
  const shiftRows = shiftLogs.map((log) => ({
    Date: log.logDate,
    Shift: log.shift,
    'IAS Officer': formatOfficerName(log.iasOfficer),
    Stage: formatStageLabel(log.stage),
    'Files Processed': log.filesProcessed,
    'Auto Forwarded SIB': log.autoForwardedSib ? 'YES' : 'NO',
    'DEO / Operator': log.deoName || log.createdByName,
    'Stakeholder Unit': log.unit,
    'Memo Ref': log.memoRef || '-',
    Remarks: log.remarks,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(shiftRows.length ? shiftRows : [{ Info: 'No shift logs recorded yet' }]),
    'Shift_Movement_Logs'
  );

  // Sheet 5: Shift Handovers
  const handoverRows = handovers.map((h) => ({
    Date: h.handoverDate,
    'Outgoing Shift': h.outgoingShift,
    'Incoming Shift': h.incomingShift,
    Unit: h.unit,
    'Pending Priority Files': h.pendingPriorityCount,
    'Pending Memos': h.pendingMemoRefs,
    Summary: h.summaryNotes,
    Bottlenecks: h.bottlenecks,
    'Next Shift Actions': h.nextShiftActions,
    Status: h.status.toUpperCase(),
    'Handed Over By': h.outgoingByName,
    'Acknowledged By': h.incomingByName || 'Pending',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(handoverRows.length ? handoverRows : [{ Info: 'No handovers recorded yet' }]),
    'Shift_Handovers'
  );

  // Sheet 6: DEO Shift Schedule & File Targets
  const deoRows = deoSchedules.map((s) => ({
    Date: s.scheduleDate,
    Shift: s.shift,
    'DEO Name': s.deoName,
    'Assigned Duties': s.duties.join(' + '),
    'IAS Lot Scope': formatOfficerName(s.iasOfficer),
    'Scanned Done': s.scannedFiles ?? 0,
    'Scanned Target': s.assignedScanning ?? 0,
    'Uploaded Done': s.uploadedFiles ?? 0,
    'Uploaded Target': s.assignedUploading ?? 0,
    'Forwarded Done': s.forwardedFiles ?? 0,
    'Forwarded Target': s.assignedForwarding ?? 0,
    'Total Completed': s.completedFiles,
    'Total Target': s.assignedFiles,
    Status: s.status.replace('_', ' ').toUpperCase(),
    Workstation: s.workstation || '-',
    Remarks: s.remarks || '-',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(deoRows.length ? deoRows : [{ Info: 'No DEO schedules assigned yet' }]),
    'DEO_Shift_Schedule'
  );

  // Sheet 7: DEO-Wise Scanning & Uploading Output Summary
  const deoPerfMap = new Map<
    string,
    {
      Date: string;
      Shift: string;
      'DEO / Operator': string;
      'IAS Officer': string;
      'Scanned Files': number;
      'Uploaded Files': number;
      'Auto Forwarded to SIB': number;
    }
  >();
  shiftLogs
    .filter((l) => l.stage === 'scanning' || l.stage === 'uploading')
    .forEach((l) => {
      const name = (l.deoName || l.createdByName || 'DEO').trim();
      const key = `${l.logDate}|${l.shift}|${name.toLowerCase()}|${l.iasOfficer}`;
      const row = deoPerfMap.get(key) ?? {
        Date: l.logDate,
        Shift: l.shift,
        'DEO / Operator': name,
        'IAS Officer': formatOfficerName(l.iasOfficer),
        'Scanned Files': 0,
        'Uploaded Files': 0,
        'Auto Forwarded to SIB': 0,
      };
      if (l.stage === 'scanning') row['Scanned Files'] += l.filesProcessed;
      if (l.stage === 'uploading') {
        row['Uploaded Files'] += l.filesProcessed;
        if (l.autoForwardedSib !== false) row['Auto Forwarded to SIB'] += l.filesProcessed;
      }
      deoPerfMap.set(key, row);
    });
  const deoPerfRows = Array.from(deoPerfMap.values());
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      deoPerfRows.length ? deoPerfRows : [{ Info: 'No DEO Scanning/Uploading entries logged yet' }]
    ),
    'DEO_Scan_Upload_Report'
  );

  const dateTag = desk.reportDate || 'saved';
  XLSX.writeFile(wb, `CAA_Hearing_Monitoring_SITREP_${dateTag}.xlsx`);
}

export function buildSitrepPlainText(
  desk: DeskState,
  lots: DispatchLot[],
  shiftLogs: ShiftLog[],
  handovers: ShiftHandover[],
  deoSchedules: DeoSchedule[] = []
): string {
  const reportDateLabel = formatReportDateDisplay(desk.reportDate);
  const lastSavedLabel = formatSavedTimestamp(desk.updatedAtIso, desk.reportDate);
  const totalBaseline = desk.suboorBaselineTotal + desk.sakshamBaselineTotal;
  const totalAttended = desk.suboorBaselineAttended + desk.sakshamBaselineAttended;
  const openLots = lots.filter((l) => l.status === 'dispatched' || l.status === 'in_transit');
  const latestHandover = handovers[0];

  const stageLines = PIPELINE_STAGES.map((st) => {
    const s = desk[st.suboorField];
    const k = desk[st.sakshamField];
    const tot = s + k;
    const pct = ((tot / Math.max(1, totalAttended)) * 100).toFixed(1);
    return `${st.order}. ${st.label}: ${tot.toLocaleString('en-IN')} (${pct}% of attended) | Suboor: ${s.toLocaleString('en-IN')}, Saksham: ${k.toLocaleString('en-IN')}`;
  }).join('\n');

  const reportDay = desk.reportDate;
  const reportDayLogs = shiftLogs.filter((l) => l.logDate === reportDay);
  const morningSum = reportDayLogs.filter((l) => l.shift === 'Morning').reduce((a, b) => a + b.filesProcessed, 0);
  const eveningSum = reportDayLogs.filter((l) => l.shift === 'Evening').reduce((a, b) => a + b.filesProcessed, 0);
  const nightSum = reportDayLogs.filter((l) => l.shift === 'Night').reduce((a, b) => a + b.filesProcessed, 0);
  const deoLoggedScan = shiftLogs
    .filter((l) => l.stage === 'scanning')
    .reduce((a, b) => a + b.filesProcessed, 0);
  const deoLoggedUpload = shiftLogs
    .filter((l) => l.stage === 'uploading')
    .reduce((a, b) => a + b.filesProcessed, 0);
  const totalDeoAssigned = deoSchedules.reduce((s, d) => s + d.assignedFiles, 0);
  const totalDeoCompleted = deoSchedules.reduce((s, d) => s + d.completedFiles, 0);

  return [
    `${PORTAL_TITLE.toUpperCase()} — OFFICIAL SITUATION REPORT (SITREP)`,
    `${OFFICE_NAME}, ${DISTRICT_NAME} | Desk ID: ${DESK_ID}`,
    `Report Date (Locked): ${reportDateLabel} | Last Saved: ${lastSavedLabel} | Active Shift: ${desk.activeShift}`,
    `------------------------------------------------------------`,
    `1. COMPLETED IAS HEARING BASELINES`,
    `- Mohd Suboor Khan, IAS: Total ${desk.suboorBaselineTotal.toLocaleString('en-IN')} | Attended ${desk.suboorBaselineAttended.toLocaleString('en-IN')} (${((desk.suboorBaselineAttended / Math.max(1, desk.suboorBaselineTotal)) * 100).toFixed(2)}%)`,
    `- Saksham Bhatia, IAS: Total ${desk.sakshamBaselineTotal.toLocaleString('en-IN')} | Attended ${desk.sakshamBaselineAttended.toLocaleString('en-IN')} (${((desk.sakshamBaselineAttended / Math.max(1, desk.sakshamBaselineTotal)) * 100).toFixed(2)}%)`,
    `- Combined Baseline: Total ${totalBaseline.toLocaleString('en-IN')} | Attended ${totalAttended.toLocaleString('en-IN')} (Ref: ${COMBINED_BASELINE.total.toLocaleString('en-IN')} / ${COMBINED_BASELINE.attended.toLocaleString('en-IN')})`,
    ``,
    `2. 6-STAGE FILE MOVEMENT PIPELINE`,
    stageLines,
    ``,
    `3. DEO SCHEDULE, SCANNING/UPLOADING & SHIFT ACTIVITY`,
    `- DEO Shift Roster: ${deoSchedules.length} duties scheduled | Completed ${totalDeoCompleted.toLocaleString('en-IN')} / ${totalDeoAssigned.toLocaleString('en-IN')} assigned files`,
    `- DEO Logged Entries: Scanned ${deoLoggedScan.toLocaleString('en-IN')} | Uploaded ${deoLoggedUpload.toLocaleString('en-IN')} (Auto-Forwarded to SIB)`,
    `- Tracked Lots: ${lots.length} total | ${openLots.length} open/in-transit | ${lots.filter((l) => l.status === 'acknowledged').length} acknowledged`,
    `- Report Date 24x7 Shift Throughput (${reportDay}): Morning ${morningSum.toLocaleString('en-IN')} | Evening ${eveningSum.toLocaleString('en-IN')} | Night ${nightSum.toLocaleString('en-IN')}`,
    latestHandover
      ? `- Latest Handover (${latestHandover.outgoingShift} -> ${latestHandover.incomingShift}, ${latestHandover.status.toUpperCase()}): ${latestHandover.summaryNotes.slice(0, 220)}`
      : `- Latest Handover: None logged yet`,
    `------------------------------------------------------------`,
  ].join('\n');
}
