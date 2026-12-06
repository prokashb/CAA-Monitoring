export const DESK_ID = 'ranaghat1_bdo_caa';
export const OFFICE_NAME = 'Ranaghat-I BDO Office';
export const DISTRICT_NAME = 'District Nadia';
export const PORTAL_TITLE = 'CAA Hearing Monitoring System';

export type BuiltInAccountId =
  | 'suboor_ias'
  | 'saksham_ias'
  | 'amit_bdo'
  | 'prokash_admin'
  | 'subrata_bdmo'
  | 'deo';

export type LoginAccountId = BuiltInAccountId | (string & {});

export type ExcelMergeMode = 'merge_append' | 'update_existing_only';

export type AccessLevel = 'admin' | 'full' | 'view' | 'deo';

export type StakeholderUnit =
  | 'BDO Desk'
  | 'IAS Nodal'
  | 'SIB Office'
  | 'Screening Cell'
  | 'DM Office Nadia';

export const STAKEHOLDER_UNITS: StakeholderUnit[] = [
  'BDO Desk',
  'IAS Nodal',
  'SIB Office',
  'Screening Cell',
  'DM Office Nadia',
];

export const UNIT_DESCRIPTIONS: Record<StakeholderUnit, string> = {
  'BDO Desk': 'Document intake, scanning, portal uploading, and inter-unit dispatch coordination',
  'IAS Nodal': 'Hearing baseline oversight, cross-officer progress monitoring, and SITREP review',
  'SIB Office': 'Field inquiry receipt, intelligence verification, and investigated file return',
  'Screening Cell': 'Post-SIB scrutiny, verification checklist clearance, and DM dossier preparation',
  'DM Office Nadia': 'District Magistrate final receipt, acknowledgement, and statutory disposal',
};

export interface LoginAccountMeta {
  id: LoginAccountId;
  slNo: number;
  label: string;
  displayName: string;
  roleTitle: string;
  accessLevel: AccessLevel;
  accessDescription: string;
  defaultUnit: StakeholderUnit;
  requiresPassword: boolean;
  isBuiltIn: boolean;
  isActive: boolean;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
}

export const LOGIN_ACCOUNTS: LoginAccountMeta[] = [
  {
    id: 'suboor_ias',
    slNo: 1,
    label: '1. Mohd Suboor Khan, IAS',
    displayName: 'Mohd Suboor Khan, IAS',
    roleTitle: 'IAS Hearing Officer',
    accessLevel: 'view',
    accessDescription: 'Level 1 · View-only executive monitoring & report downloads (Direct Access)',
    defaultUnit: 'IAS Nodal',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
  },
  {
    id: 'saksham_ias',
    slNo: 2,
    label: '2. Saksham Bhatia, IAS',
    displayName: 'Saksham Bhatia, IAS',
    roleTitle: 'IAS Hearing Officer',
    accessLevel: 'view',
    accessDescription: 'Level 1 · View-only executive monitoring & report downloads (Direct Access)',
    defaultUnit: 'IAS Nodal',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
  },
  {
    id: 'amit_bdo',
    slNo: 3,
    label: '3. Amit Ghosh, BDO',
    displayName: 'Amit Ghosh, BDO',
    roleTitle: 'Block Development Officer',
    accessLevel: 'view',
    accessDescription: 'Level 1 · View-only executive monitoring & report downloads (Direct Access)',
    defaultUnit: 'BDO Desk',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
  },
  {
    id: 'prokash_admin',
    slNo: 4,
    label: '4. Prokash Barman, Admin',
    displayName: 'Prokash Barman, Admin',
    roleTitle: 'System Administrator',
    accessLevel: 'admin',
    accessDescription:
      'Sole Super Admin · All portal accessibility, full data modification & user access management (Password Protected)',
    defaultUnit: 'BDO Desk',
    requiresPassword: true,
    isBuiltIn: true,
    isActive: true,
  },
  {
    id: 'subrata_bdmo',
    slNo: 5,
    label: '5. Subrata, BDMO',
    displayName: 'Subrata, BDMO',
    roleTitle: 'Block Disaster Management Officer',
    accessLevel: 'view',
    accessDescription: 'Level 1 · View-only executive monitoring & report downloads (Direct Access)',
    defaultUnit: 'BDO Desk',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
  },
  {
    id: 'deo',
    slNo: 6,
    label: '6. DEO',
    displayName: 'Data Entry Operator (DEO)',
    roleTitle: 'Data Entry Operator',
    accessLevel: 'deo',
    accessDescription: 'Level 3 · Scanning & Uploading entry (auto-syncs Forwarded to SIB · Direct Access)',
    defaultUnit: 'BDO Desk',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
  },
];

export type ShiftName = 'Morning' | 'Evening' | 'Night';

export const SHIFTS: { id: ShiftName; label: string; window: string }[] = [
  { id: 'Morning', label: 'Morning Shift', window: '06:00 – 14:00' },
  { id: 'Evening', label: 'Evening Shift', window: '14:00 – 22:00' },
  { id: 'Night', label: 'Night Shift', window: '22:00 – 06:00' },
];

export interface AuthSession {
  accountId: LoginAccountId;
  displayName: string;
  roleTitle: string;
  accessLevel: AccessLevel;
  unit: StakeholderUnit;
  deoName?: string;
  deoShift?: ShiftName;
}

export interface AccountPasswordStatus {
  id: LoginAccountId;
  slNo: number;
  label: string;
  displayName: string;
  roleTitle: string;
  accessLevel: AccessLevel;
  defaultUnit: StakeholderUnit;
  requiresPassword: boolean;
  isBuiltIn: boolean;
  isActive: boolean;
  passwordConfigured: boolean;
  envManaged: boolean;
  contactPhone: string;
  contactEmail: string;
  notes: string;
  updatedAtIso: string | null;
  updatedBy: string | null;
}

export type IasOfficerKey = 'suboor' | 'saksham';
export type LotOfficerKey = 'suboor' | 'saksham' | 'combined';

export interface IasOfficerBaseline {
  id: IasOfficerKey;
  fullName: string;
  shortName: string;
  totalHeardScheduled: number;
  attended: number;
  absent: number;
}

export const IAS_BASELINES: Record<IasOfficerKey, IasOfficerBaseline> = {
  suboor: {
    id: 'suboor',
    fullName: 'Mohd Suboor Khan, IAS',
    shortName: 'M. Suboor Khan, IAS',
    totalHeardScheduled: 4301,
    attended: 2726,
    absent: 4301 - 2726,
  },
  saksham: {
    id: 'saksham',
    fullName: 'Saksham Bhatia, IAS',
    shortName: 'S. Bhatia, IAS',
    totalHeardScheduled: 3331,
    attended: 2177,
    absent: 3331 - 2177,
  },
};

export const COMBINED_BASELINE = {
  total: IAS_BASELINES.suboor.totalHeardScheduled + IAS_BASELINES.saksham.totalHeardScheduled,
  attended: IAS_BASELINES.suboor.attended + IAS_BASELINES.saksham.attended,
  absent: IAS_BASELINES.suboor.absent + IAS_BASELINES.saksham.absent,
};

export type PipelineStageKey =
  | 'scanning'
  | 'uploading'
  | 'forwarded_sib'
  | 'sib_investigated'
  | 'screening'
  | 'forwarded_dm';

export interface DeskPipelineFields {
  suboorScanning: number;
  suboorUploading: number;
  suboorForwardedSib: number;
  suboorSibInvestigated: number;
  suboorScreening: number;
  suboorForwardedDm: number;
  sakshamScanning: number;
  sakshamUploading: number;
  sakshamForwardedSib: number;
  sakshamSibInvestigated: number;
  sakshamScreening: number;
  sakshamForwardedDm: number;
}

export interface PipelineStageMeta {
  key: PipelineStageKey;
  order: number;
  label: string;
  shortLabel: string;
  ownerUnit: StakeholderUnit;
  colorHex: string;
  suboorField: keyof DeskPipelineFields;
  sakshamField: keyof DeskPipelineFields;
}

export const PIPELINE_STAGES: PipelineStageMeta[] = [
  {
    key: 'scanning',
    order: 1,
    label: 'Scanning',
    shortLabel: 'Scanning',
    ownerUnit: 'BDO Desk',
    colorHex: '#2563EB',
    suboorField: 'suboorScanning',
    sakshamField: 'sakshamScanning',
  },
  {
    key: 'uploading',
    order: 2,
    label: 'Uploading',
    shortLabel: 'Uploading',
    ownerUnit: 'BDO Desk',
    colorHex: '#0891B2',
    suboorField: 'suboorUploading',
    sakshamField: 'sakshamUploading',
  },
  {
    key: 'forwarded_sib',
    order: 3,
    label: 'Forwarded to SIB',
    shortLabel: 'Fwd to SIB',
    ownerUnit: 'BDO Desk',
    colorHex: '#D97706',
    suboorField: 'suboorForwardedSib',
    sakshamField: 'sakshamForwardedSib',
  },
  {
    key: 'sib_investigated',
    order: 4,
    label: 'SIB Investigated',
    shortLabel: 'SIB Invest.',
    ownerUnit: 'SIB Office',
    colorHex: '#0D9488',
    suboorField: 'suboorSibInvestigated',
    sakshamField: 'sakshamSibInvestigated',
  },
  {
    key: 'screening',
    order: 5,
    label: 'Screening',
    shortLabel: 'Screening',
    ownerUnit: 'Screening Cell',
    colorHex: '#7C3AED',
    suboorField: 'suboorScreening',
    sakshamField: 'sakshamScreening',
  },
  {
    key: 'forwarded_dm',
    order: 6,
    label: 'Forwarded to DM, Nadia',
    shortLabel: 'Fwd to DM',
    ownerUnit: 'DM Office Nadia',
    colorHex: '#059669',
    suboorField: 'suboorForwardedDm',
    sakshamField: 'sakshamForwardedDm',
  },
];

export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  memoPattern: /^[a-zA-Z0-9_\-/().\s]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  maxId: 128,
  maxDeskId: 64,
  maxDisplayName: 120,
  maxDesignation: 120,
  maxMemoNumber: 80,
  maxMessenger: 100,
  maxRemarks: 500,
  maxSummaryNotes: 1200,
  maxBottlenecks: 800,
  maxPendingMemoRefs: 400,
  maxNextShiftActions: 1000,
  maxFileName: 200,
  maxSheetName: 120,
  maxMappingSummary: 800,
  maxGpBreakdownSummary: 1500,
  maxChunkRecords: 100,
  maxFileCount: 50000,
} as const;

export interface DeskState extends DeskPipelineFields {
  deskId: string;
  officeName: string;
  district: string;
  portalTitle: string;
  reportDate: string;
  activeShift: ShiftName;
  suboorBaselineTotal: number;
  suboorBaselineAttended: number;
  sakshamBaselineTotal: number;
  sakshamBaselineAttended: number;
  lastUpdatedBy: string;
  lastUpdatedUnit: StakeholderUnit;
  updatedAtIso?: string;
}

export type DeoDutyType = 'Scanning' | 'Uploading' | 'Forwarding';
export const DEO_DUTY_TYPES: DeoDutyType[] = ['Scanning', 'Uploading', 'Forwarding'];
export type DeoScheduleStatus = 'scheduled' | 'on_duty' | 'completed';

export interface DeoSchedule {
  id: string;
  deskId: string;
  scheduleDate: string;
  deoName: string;
  shift: ShiftName;
  duties: DeoDutyType[];
  iasOfficer: LotOfficerKey;
  assignedFiles: number;
  completedFiles: number;
  assignedScanning: number;
  assignedUploading: number;
  assignedForwarding: number;
  scannedFiles: number;
  uploadedFiles: number;
  forwardedFiles: number;
  status: DeoScheduleStatus;
  workstation: string;
  remarks: string;
  createdByName: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export type DispatchLotStatus = 'dispatched' | 'in_transit' | 'acknowledged' | 'returned';

export interface DispatchLot {
  id: string;
  deskId: string;
  memoNumber: string;
  dispatchDate: string;
  iasOfficer: LotOfficerKey;
  fromStage: PipelineStageKey;
  toStage: PipelineStageKey;
  fileCount: number;
  sendingUnit: StakeholderUnit;
  receivingUnit: StakeholderUnit;
  messengerName: string;
  remarks: string;
  status: DispatchLotStatus;
  createdByName: string;
  acknowledgedByName: string;
  acknowledgedAtStr: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ShiftLog {
  id: string;
  deskId: string;
  logDate: string;
  shift: ShiftName;
  iasOfficer: IasOfficerKey;
  stage: PipelineStageKey;
  filesProcessed: number;
  unit: StakeholderUnit;
  memoRef: string;
  remarks: string;
  createdByName: string;
  deoName?: string;
  autoForwardedSib?: boolean;
  createdAtIso: string;
}

export type HandoverStatus = 'pending' | 'acknowledged';

export interface ShiftHandover {
  id: string;
  deskId: string;
  handoverDate: string;
  outgoingShift: ShiftName;
  incomingShift: ShiftName;
  unit: StakeholderUnit;
  summaryNotes: string;
  bottlenecks: string;
  pendingPriorityCount: number;
  pendingMemoRefs: string;
  nextShiftActions: string;
  status: HandoverStatus;
  outgoingByName: string;
  incomingByName: string;
  acknowledgedAtStr: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ExcelImportRecord {
  id: string;
  deskId: string;
  iasOfficer: IasOfficerKey;
  fileName: string;
  sheetName: string;
  totalRows: number;
  attendedCount: number;
  absentCount: number;
  mappedScanning: number;
  mappedUploading: number;
  mappedForwardedSib: number;
  mappedSibInvestigated: number;
  mappedScreening: number;
  mappedForwardedDm: number;
  syncAppliedToPipeline: boolean;
  archivedRecordCount: number;
  updatedRecordCount?: number;
  addedRecordCount?: number;
  preservedRecordCount?: number;
  mergeMode?: ExcelMergeMode;
  mappingSummary: string;
  gpBreakdownSummary: string;
  importedByName: string;
  createdAtIso: string;
}

export interface MappedCaseRecord {
  appId: string;
  name: string;
  gp: string;
  hearingDate: string;
  attendance: 'Attended' | 'Absent' | 'Unknown';
  stage: PipelineStageKey | 'unassigned';
  memoNo: string;
  remarks: string;
}

export interface PortalUrlConfig {
  activePath: string;
  retiredPaths: string[];
  resetCount: number;
  updatedAtIso: string;
  updatedBy: string;
}

export interface DeskSnapshotPayload {
  desk: DeskState;
  dispatchLots: DispatchLot[];
  shiftLogs: ShiftLog[];
  handovers: ShiftHandover[];
  deoSchedules: DeoSchedule[];
  excelImports: ExcelImportRecord[];
  archivedRecordTotal: number;
  portalUrl?: PortalUrlConfig;
}

export function getCurrentShiftByClock(date: Date = new Date()): ShiftName {
  const hour = date.getHours();
  if (hour >= 6 && hour < 14) return 'Morning';
  if (hour >= 14 && hour < 22) return 'Evening';
  return 'Night';
}

export function getTodayIsoDate(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatReportDateDisplay(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || 'Locked Date';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatSavedTimestamp(iso?: string, fallbackDate?: string): string {
  if (iso) {
    const dt = new Date(iso);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    }
  }
  return formatReportDateDisplay(fallbackDate);
}

export function formatOfficerName(officer: LotOfficerKey): string {
  if (officer === 'suboor') return IAS_BASELINES.suboor.fullName;
  if (officer === 'saksham') return IAS_BASELINES.saksham.fullName;
  return 'Combined (Both IAS)';
}

export function formatStageLabel(stage: PipelineStageKey | 'unassigned'): string {
  if (stage === 'unassigned') return 'Not Assigned';
  return PIPELINE_STAGES.find((s) => s.key === stage)?.label ?? stage;
}
