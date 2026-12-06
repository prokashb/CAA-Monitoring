import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DESK_ID = 'ranaghat1_bdo_caa';
const OFFICE_NAME = 'Ranaghat-I BDO Office';
const DISTRICT_NAME = 'District Nadia';
const PORTAL_TITLE = 'CAA Hearing Monitoring System';

type BuiltInAccountId =
  | 'suboor_ias'
  | 'saksham_ias'
  | 'amit_bdo'
  | 'prokash_admin'
  | 'subrata_bdmo'
  | 'deo';

type LoginAccountId = BuiltInAccountId | (string & {});

type AccessLevel = 'admin' | 'full' | 'view' | 'deo';
type ShiftName = 'Morning' | 'Evening' | 'Night';
type StakeholderUnit = 'BDO Desk' | 'IAS Nodal' | 'SIB Office' | 'Screening Cell' | 'DM Office Nadia';
type IasOfficerKey = 'suboor' | 'saksham';
type LotOfficerKey = 'suboor' | 'saksham' | 'combined';
type PipelineStageKey =
  | 'scanning'
  | 'uploading'
  | 'forwarded_sib'
  | 'sib_investigated'
  | 'screening'
  | 'forwarded_dm';
type DeoDutyType = 'Scanning' | 'Uploading' | 'Forwarding';
type ExcelMergeMode = 'merge_append' | 'update_existing_only';

interface AccountDefinition {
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
  contactPhone: string;
  contactEmail: string;
  notes: string;
  createdBy?: string | null;
  createdAtIso?: string | null;
  updatedAtIso?: string | null;
  updatedBy?: string | null;
}

interface UserProfileOverride {
  displayName?: string;
  roleTitle?: string;
  accessLevel?: AccessLevel;
  defaultUnit?: StakeholderUnit;
  isActive?: boolean;
  requiresPassword?: boolean;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
  updatedAtIso?: string;
  updatedBy?: string;
}

const BUILT_IN_ACCOUNTS: AccountDefinition[] = [
  {
    id: 'suboor_ias',
    slNo: 1,
    label: '1. Mohd Suboor Khan, IAS',
    displayName: 'Mohd Suboor Khan, IAS',
    roleTitle: 'IAS Hearing Officer',
    accessLevel: 'view',
    accessDescription: 'Level 1 · View-only executive monitoring & report downloads',
    defaultUnit: 'IAS Nodal',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
    contactPhone: '',
    contactEmail: '',
    notes: '',
  },
  {
    id: 'saksham_ias',
    slNo: 2,
    label: '2. Saksham Bhatia, IAS',
    displayName: 'Saksham Bhatia, IAS',
    roleTitle: 'IAS Hearing Officer',
    accessLevel: 'view',
    accessDescription: 'Level 1 · View-only executive monitoring & report downloads',
    defaultUnit: 'IAS Nodal',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
    contactPhone: '',
    contactEmail: '',
    notes: '',
  },
  {
    id: 'amit_bdo',
    slNo: 3,
    label: '3. Amit Ghosh, BDO',
    displayName: 'Amit Ghosh, BDO',
    roleTitle: 'Block Development Officer',
    accessLevel: 'view',
    accessDescription: 'Level 1 · View-only executive monitoring & report downloads',
    defaultUnit: 'BDO Desk',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
    contactPhone: '',
    contactEmail: '',
    notes: '',
  },
  {
    id: 'prokash_admin',
    slNo: 4,
    label: '4. Prokash Barman, Admin',
    displayName: 'Prokash Barman, Admin',
    roleTitle: 'System Administrator',
    accessLevel: 'admin',
    accessDescription:
      'Sole Super Admin · All portal accessibility, full data modification & user management (Password Protected)',
    defaultUnit: 'BDO Desk',
    requiresPassword: true,
    isBuiltIn: true,
    isActive: true,
    contactPhone: '',
    contactEmail: '',
    notes: 'Primary System Administrator',
  },
  {
    id: 'subrata_bdmo',
    slNo: 5,
    label: '5. Subrata, BDMO',
    displayName: 'Subrata, BDMO',
    roleTitle: 'Block Disaster Management Officer',
    accessLevel: 'view',
    accessDescription: 'Level 1 · View-only executive monitoring & report downloads',
    defaultUnit: 'BDO Desk',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
    contactPhone: '',
    contactEmail: '',
    notes: '',
  },
  {
    id: 'deo',
    slNo: 6,
    label: '6. DEO',
    displayName: 'Data Entry Operator (DEO)',
    roleTitle: 'Data Entry Operator',
    accessLevel: 'deo',
    accessDescription: 'Level 3 · Scanning & Uploading entry (auto-syncs Forwarded to SIB)',
    defaultUnit: 'BDO Desk',
    requiresPassword: false,
    isBuiltIn: true,
    isActive: true,
    contactPhone: '',
    contactEmail: '',
    notes: '',
  },
];

const VALID_UNITS = new Set<StakeholderUnit>([
  'BDO Desk',
  'IAS Nodal',
  'SIB Office',
  'Screening Cell',
  'DM Office Nadia',
]);
const VALID_SHIFTS = new Set<ShiftName>(['Morning', 'Evening', 'Night']);
const VALID_STAGES = new Set<PipelineStageKey>([
  'scanning',
  'uploading',
  'forwarded_sib',
  'sib_investigated',
  'screening',
  'forwarded_dm',
]);
const VALID_DUTIES = new Set<DeoDutyType>(['Scanning', 'Uploading', 'Forwarding']);
const VALID_ASSIGNABLE_ACCESS = new Set<Exclude<AccessLevel, 'admin'>>(['view', 'full', 'deo']);

interface StoredPasswordHash {
  salt: string;
  hash: string;
  updatedAtIso: string;
  updatedBy: string;
}

interface SessionPayload {
  accountId: LoginAccountId;
  displayName: string;
  roleTitle: string;
  accessLevel: AccessLevel;
  unit: StakeholderUnit;
  deoName?: string;
  deoShift?: ShiftName;
  exp: number;
}

interface CustomUserRecord {
  id: string;
  slNo: number;
  displayName: string;
  roleTitle: string;
  accessLevel: Exclude<AccessLevel, 'admin'>;
  defaultUnit: StakeholderUnit;
  requiresPassword?: boolean;
  isActive: boolean;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
  createdBy: string;
  createdAtIso: string;
  updatedAtIso?: string;
  updatedBy?: string;
}

interface PortalUrlConfig {
  activePath: string;
  retiredPaths: string[];
  resetCount: number;
  updatedAtIso: string;
  updatedBy: string;
}

interface OperationalDataStore {
  passwords: Partial<Record<LoginAccountId, StoredPasswordHash>>;
  portalUrl: PortalUrlConfig;
  customUsers: CustomUserRecord[];
  userOverrides: Partial<Record<LoginAccountId, UserProfileOverride>>;
  desk: {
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
    lastUpdatedBy: string;
    lastUpdatedUnit: StakeholderUnit;
    updatedAtIso: string;
  };
  dispatchLots: Record<string, unknown>[];
  shiftLogs: Record<string, unknown>[];
  handovers: Record<string, unknown>[];
  deoSchedules: Record<string, unknown>[];
  excelImports: Record<string, unknown>[];
  caseRecords: (Record<string, unknown> & { iasOfficer: IasOfficerKey })[];
}

interface AuthSecretsStore {
  passwords: Partial<Record<LoginAccountId, StoredPasswordHash>>;
}

type PersistentStore = OperationalDataStore;

const DEFAULT_PORTAL_ACTIVE_PATH = '/caa-rgt1-v2';
const RESERVED_URL_SLUGS = new Set([
  'api',
  'src',
  'assets',
  'node_modules',
  'storage',
  'data',
  'dist',
  'public',
  'favicon.ico',
  'robots.txt',
]);

function normalizePortalPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(cleaned)) return null;
  if (RESERVED_URL_SLUGS.has(cleaned)) return null;
  return `/${cleaned}`;
}

function normalizePortalUrlConfig(raw: Partial<PortalUrlConfig> | undefined): PortalUrlConfig {
  const activePath = normalizePortalPath(raw?.activePath) ?? DEFAULT_PORTAL_ACTIVE_PATH;
  const retiredSet = new Set<string>(['/']);
  if (Array.isArray(raw?.retiredPaths)) {
    for (const item of raw.retiredPaths) {
      if (item === '/') {
        retiredSet.add('/');
      } else {
        const norm = normalizePortalPath(item);
        if (norm && norm !== activePath) {
          retiredSet.add(norm);
        }
      }
    }
  }
  retiredSet.delete(activePath);
  return {
    activePath,
    retiredPaths: Array.from(retiredSet),
    resetCount:
      typeof raw?.resetCount === 'number' && Number.isFinite(raw.resetCount) && raw.resetCount >= 1
        ? Math.floor(raw.resetCount)
        : 1,
    updatedAtIso:
      typeof raw?.updatedAtIso === 'string' && raw.updatedAtIso
        ? raw.updatedAtIso
        : new Date().toISOString(),
    updatedBy:
      typeof raw?.updatedBy === 'string' && raw.updatedBy
        ? raw.updatedBy
        : 'Prokash Barman, Admin',
  };
}

// Permanent durable database lives in /storage/caa-desk-data.json (or STORAGE_DIR on external servers).
// Never reinitialises or overwrites existing records on server start.
const STORAGE_DIR = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : path.resolve(__dirname, 'storage');
const DESK_DATA_PATH = path.resolve(STORAGE_DIR, 'caa-desk-data.json');
const SECRETS_DIR = path.resolve(__dirname, 'data');
const SECRETS_PATH = path.resolve(SECRETS_DIR, 'auth-secrets.json');
const LEGACY_STORE_PATH = path.resolve(SECRETS_DIR, 'portal-store.json');

function getClockShift(): ShiftName {
  const h = new Date().getHours();
  if (h >= 6 && h < 14) return 'Morning';
  if (h >= 14 && h < 22) return 'Evening';
  return 'Night';
}

function getIsoDateString(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function createBaselineFallbackStructure(): OperationalDataStore {
  const lockedDate = getIsoDateString();
  const nowIso = new Date().toISOString();
  return {
    passwords: {},
    portalUrl: {
      activePath: DEFAULT_PORTAL_ACTIVE_PATH,
      retiredPaths: ['/'],
      resetCount: 1,
      updatedAtIso: nowIso,
      updatedBy: 'Prokash Barman, Admin',
    },
    customUsers: [],
    userOverrides: {},
    desk: {
      deskId: DESK_ID,
      officeName: OFFICE_NAME,
      district: DISTRICT_NAME,
      portalTitle: PORTAL_TITLE,
      reportDate: lockedDate,
      activeShift: getClockShift(),
      suboorBaselineTotal: 4301,
      suboorBaselineAttended: 2726,
      sakshamBaselineTotal: 3331,
      sakshamBaselineAttended: 2177,
      suboorScanning: 0,
      suboorUploading: 0,
      suboorForwardedSib: 0,
      suboorSibInvestigated: 0,
      suboorScreening: 0,
      suboorForwardedDm: 0,
      sakshamScanning: 0,
      sakshamUploading: 0,
      sakshamForwardedSib: 0,
      sakshamSibInvestigated: 0,
      sakshamScreening: 0,
      sakshamForwardedDm: 0,
      lastUpdatedBy: 'System Baseline',
      lastUpdatedUnit: 'BDO Desk',
      updatedAtIso: nowIso,
    },
    dispatchLots: [],
    shiftLogs: [],
    handovers: [],
    deoSchedules: [],
    excelImports: [],
    caseRecords: [],
  };
}

function loadStore(): PersistentStore {
  const fallback = createBaselineFallbackStructure();
  let opData: Partial<OperationalDataStore> = {};
  let passwords: Partial<Record<LoginAccountId, StoredPasswordHash>> = {};

  // 1. Read permanent database from /storage/caa-desk-data.json.
  // CRITICAL: If the database file already exists and fails to parse, refuse to wipe or reinitialise it!
  if (fs.existsSync(DESK_DATA_PATH)) {
    const rawText = fs.readFileSync(DESK_DATA_PATH, 'utf8');
    opData = JSON.parse(rawText) as Partial<OperationalDataStore>;
    if (opData.passwords && typeof opData.passwords === 'object') {
      passwords = { ...opData.passwords };
    }
  }

  // 2. Non-destructive fallback merge from legacy /data/auth-secrets.json if any account hash is missing
  try {
    if (fs.existsSync(SECRETS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SECRETS_PATH, 'utf8')) as Partial<AuthSecretsStore>;
      if (parsed.passwords && typeof parsed.passwords === 'object') {
        for (const [accId, hashObj] of Object.entries(parsed.passwords)) {
          if (hashObj && !passwords[accId as LoginAccountId]) {
            passwords[accId as LoginAccountId] = hashObj;
          }
        }
      }
    }
  } catch (err) {
    console.error('Failed to read legacy auth secrets fallback:', err);
  }

  // 3. Non-destructive fallback merge from legacy /data/portal-store.json ONLY when DESK_DATA_PATH does not exist
  try {
    if (!fs.existsSync(DESK_DATA_PATH) && fs.existsSync(LEGACY_STORE_PATH)) {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_STORE_PATH, 'utf8')) as Partial<PersistentStore>;
      opData = {
        customUsers: legacy.customUsers,
        userOverrides: legacy.userOverrides,
        desk: legacy.desk,
        dispatchLots: legacy.dispatchLots,
        shiftLogs: legacy.shiftLogs,
        handovers: legacy.handovers,
        deoSchedules: legacy.deoSchedules,
        excelImports: legacy.excelImports,
        caseRecords: legacy.caseRecords,
        portalUrl: legacy.portalUrl,
      };
      if (legacy.passwords && typeof legacy.passwords === 'object') {
        passwords = { ...legacy.passwords, ...passwords };
      }
    }
  } catch (err) {
    console.error('Failed to read legacy store fallback:', err);
  }

  const mergedDesk = {
    ...fallback.desk,
    ...(opData.desk ?? {}),
    portalTitle: PORTAL_TITLE,
    // Preserve locked reportDate permanently
    reportDate:
      typeof opData.desk?.reportDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(opData.desk.reportDate)
        ? opData.desk.reportDate
        : typeof opData.desk?.updatedAtIso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(opData.desk.updatedAtIso)
        ? opData.desk.updatedAtIso.slice(0, 10)
        : fallback.desk.reportDate,
  };

  return {
    passwords,
    portalUrl: normalizePortalUrlConfig(opData.portalUrl),
    customUsers: Array.isArray(opData.customUsers) ? opData.customUsers : [],
    userOverrides:
      opData.userOverrides && typeof opData.userOverrides === 'object' ? opData.userOverrides : {},
    desk: mergedDesk,
    dispatchLots: Array.isArray(opData.dispatchLots) ? opData.dispatchLots : [],
    shiftLogs: Array.isArray(opData.shiftLogs) ? opData.shiftLogs : [],
    handovers: Array.isArray(opData.handovers) ? opData.handovers : [],
    deoSchedules: Array.isArray(opData.deoSchedules) ? opData.deoSchedules : [],
    excelImports: Array.isArray(opData.excelImports) ? opData.excelImports : [],
    caseRecords: Array.isArray(opData.caseRecords) ? opData.caseRecords : [],
  };
}

const store: PersistentStore = loadStore();

function saveStore() {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
  const payload: PersistentStore = {
    passwords: store.passwords,
    portalUrl: store.portalUrl,
    customUsers: store.customUsers,
    userOverrides: store.userOverrides,
    desk: store.desk,
    dispatchLots: store.dispatchLots,
    shiftLogs: store.shiftLogs,
    handovers: store.handovers,
    deoSchedules: store.deoSchedules,
    excelImports: store.excelImports,
    caseRecords: store.caseRecords,
  };
  const tmpPath = `${DESK_DATA_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8' });
  fs.renameSync(tmpPath, DESK_DATA_PATH);
}

// Never reinitialise or overwrite an existing database file on server startup.

function describeAccessLevel(level: AccessLevel, requiresPassword: boolean): string {
  if (level === 'admin') {
    return 'Sole Super Admin · All portal accessibility, full data modification & user management (Password Protected)';
  }
  const passSuffix = requiresPassword ? ' (Password Protected)' : ' (Direct Access)';
  if (level === 'full') {
    return `Operational Editor · Authorized to update desk modules & schedules${passSuffix}`;
  }
  if (level === 'deo') {
    return `Level 3 · Scanning & Uploading entry (auto-syncs Forwarded to SIB)${passSuffix}`;
  }
  return `Level 1 · View-only executive monitoring & report downloads${passSuffix}`;
}

function getAllAccounts(): AccountDefinition[] {
  const builtIns: AccountDefinition[] = BUILT_IN_ACCOUNTS.map((base) => {
    const ov = store.userOverrides[base.id];
    const isSuperAdmin = base.id === 'prokash_admin';
    const displayName = ov?.displayName?.trim() ? ov.displayName.trim() : base.displayName;
    const roleTitle = ov?.roleTitle?.trim() ? ov.roleTitle.trim() : base.roleTitle;
    const accessLevel: AccessLevel = isSuperAdmin
      ? 'admin'
      : ov?.accessLevel && VALID_ASSIGNABLE_ACCESS.has(ov.accessLevel as Exclude<AccessLevel, 'admin'>)
      ? ov.accessLevel
      : base.accessLevel;
    const defaultUnit: StakeholderUnit =
      ov?.defaultUnit && VALID_UNITS.has(ov.defaultUnit) ? ov.defaultUnit : base.defaultUnit;
    const isActive = isSuperAdmin ? true : ov?.isActive !== undefined ? Boolean(ov.isActive) : base.isActive;
    const requiresPassword = isSuperAdmin
      ? true
      : ov?.requiresPassword !== undefined
      ? Boolean(ov.requiresPassword)
      : base.requiresPassword;

    return {
      ...base,
      displayName,
      label: `${base.slNo}. ${displayName}`,
      roleTitle,
      accessLevel,
      accessDescription: describeAccessLevel(accessLevel, requiresPassword),
      defaultUnit,
      requiresPassword,
      isActive,
      contactPhone: ov?.contactPhone ?? base.contactPhone ?? '',
      contactEmail: ov?.contactEmail ?? base.contactEmail ?? '',
      notes: ov?.notes ?? base.notes ?? '',
      updatedAtIso: ov?.updatedAtIso ?? null,
      updatedBy: ov?.updatedBy ?? null,
    };
  });

  const custom: AccountDefinition[] = store.customUsers.map((u) => {
    const ov = store.userOverrides[u.id];
    const displayName = ov?.displayName?.trim() ? ov.displayName.trim() : u.displayName;
    const roleTitle = ov?.roleTitle?.trim() ? ov.roleTitle.trim() : u.roleTitle;
    const rawLevel = ov?.accessLevel ?? u.accessLevel;
    const accessLevel: AccessLevel = VALID_ASSIGNABLE_ACCESS.has(
      rawLevel as Exclude<AccessLevel, 'admin'>
    )
      ? rawLevel
      : 'view';
    const defaultUnit =
      ov?.defaultUnit && VALID_UNITS.has(ov.defaultUnit) ? ov.defaultUnit : u.defaultUnit;
    const isActive = ov?.isActive !== undefined ? Boolean(ov.isActive) : u.isActive !== false;
    const requiresPassword =
      ov?.requiresPassword !== undefined
        ? Boolean(ov.requiresPassword)
        : Boolean(u.requiresPassword);

    return {
      id: u.id,
      slNo: u.slNo,
      label: `${u.slNo}. ${displayName}`,
      displayName,
      roleTitle,
      accessLevel,
      accessDescription: describeAccessLevel(accessLevel, requiresPassword),
      defaultUnit,
      requiresPassword,
      isBuiltIn: false,
      isActive,
      contactPhone: ov?.contactPhone ?? u.contactPhone ?? '',
      contactEmail: ov?.contactEmail ?? u.contactEmail ?? '',
      notes: ov?.notes ?? u.notes ?? '',
      createdBy: u.createdBy,
      createdAtIso: u.createdAtIso,
      updatedAtIso: ov?.updatedAtIso ?? u.updatedAtIso ?? u.createdAtIso,
      updatedBy: ov?.updatedBy ?? u.updatedBy ?? u.createdBy,
    };
  });

  return [...builtIns, ...custom];
}

// =========================================================================
// Cryptographic Password Hashing (scrypt) & HMAC Bearer Session Tokens
// =========================================================================
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasswordHash(password: string, stored: StoredPasswordHash): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyPlaintextConstantTime(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = { ...payload, exp: Date.now() + SESSION_TTL_MS };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    // Live account check ensures Prokash Barman's user access/profile changes take effect immediately
    const liveAcc = getAllAccounts().find((a) => a.id === parsed.accountId && a.isActive);
    if (!liveAcc) return null;
    return {
      ...parsed,
      accessLevel: liveAcc.accessLevel,
      roleTitle: liveAcc.roleTitle,
      displayName: liveAcc.id === 'deo' && parsed.deoName ? parsed.deoName : liveAcc.displayName,
      unit: liveAcc.defaultUnit,
    };
  } catch {
    return null;
  }
}

function getEnvAdminPassword(): string {
  const val = process.env.CAA_ADMIN_PASSWORD;
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : '';
}

function isAdminBootstrapped(): boolean {
  return Boolean(getEnvAdminPassword() || store.passwords.prokash_admin);
}

// =========================================================================
// Live SSE Broadcaster (Real-time sync across all logged-in browsers)
// =========================================================================
const sseClients = new Set<Response>();

function normalizeDeoScheduleRecord(raw: Record<string, unknown>) {
  const duties = Array.isArray(raw.duties) ? (raw.duties as DeoDutyType[]) : [];
  const assignedFiles = typeof raw.assignedFiles === 'number' ? raw.assignedFiles : 0;
  const completedFiles = typeof raw.completedFiles === 'number' ? raw.completedFiles : 0;
  const hasExplicitStageTargets =
    typeof raw.assignedScanning === 'number' ||
    typeof raw.assignedUploading === 'number' ||
    typeof raw.assignedForwarding === 'number';

  let assignedScanning = typeof raw.assignedScanning === 'number' ? raw.assignedScanning : 0;
  let assignedUploading = typeof raw.assignedUploading === 'number' ? raw.assignedUploading : 0;
  let assignedForwarding = typeof raw.assignedForwarding === 'number' ? raw.assignedForwarding : 0;

  if (!hasExplicitStageTargets && assignedFiles > 0) {
    if (duties.length === 1 && duties[0] === 'Scanning') {
      assignedScanning = assignedFiles;
    } else if (duties.length === 1 && duties[0] === 'Uploading') {
      assignedUploading = assignedFiles;
    } else if (duties.length === 1 && duties[0] === 'Forwarding') {
      assignedForwarding = assignedFiles;
    } else if (duties.includes('Scanning') && duties.includes('Uploading') && !duties.includes('Forwarding')) {
      assignedScanning = assignedFiles;
      assignedUploading = assignedFiles;
    }
  }

  const scannedFiles = typeof raw.scannedFiles === 'number' ? raw.scannedFiles : 0;
  const uploadedFiles = typeof raw.uploadedFiles === 'number' ? raw.uploadedFiles : 0;
  const forwardedFiles = typeof raw.forwardedFiles === 'number' ? raw.forwardedFiles : 0;

  return {
    ...raw,
    assignedFiles,
    completedFiles,
    assignedScanning,
    assignedUploading,
    assignedForwarding,
    scannedFiles,
    uploadedFiles,
    forwardedFiles,
  };
}

function buildPublicSnapshot() {
  return {
    desk: store.desk,
    dispatchLots: store.dispatchLots,
    shiftLogs: store.shiftLogs,
    handovers: store.handovers,
    deoSchedules: store.deoSchedules.map(normalizeDeoScheduleRecord),
    excelImports: store.excelImports,
    archivedRecordTotal: store.caseRecords.length,
    portalUrl: store.portalUrl,
  };
}

function broadcastSnapshot() {
  const data = `event: snapshot\ndata: ${JSON.stringify(buildPublicSnapshot())}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

// =========================================================================
// Input Validation & Helpers
// =========================================================================
function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanInt(val: unknown, min: number, max: number): number | null {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.floor(n);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function getStageField(officer: IasOfficerKey, stage: PipelineStageKey): keyof PersistentStore['desk'] {
  const map: Record<IasOfficerKey, Record<PipelineStageKey, keyof PersistentStore['desk']>> = {
    suboor: {
      scanning: 'suboorScanning',
      uploading: 'suboorUploading',
      forwarded_sib: 'suboorForwardedSib',
      sib_investigated: 'suboorSibInvestigated',
      screening: 'suboorScreening',
      forwarded_dm: 'suboorForwardedDm',
    },
    saksham: {
      scanning: 'sakshamScanning',
      uploading: 'sakshamUploading',
      forwarded_sib: 'sakshamForwardedSib',
      sib_investigated: 'sakshamSibInvestigated',
      screening: 'sakshamScreening',
      forwarded_dm: 'sakshamForwardedDm',
    },
  };
  return map[officer][stage];
}

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.session = session;
  next();
}

// Strictly ONLY 4. Prokash Barman, Admin
function requireAdminOnly(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.session || req.session.accountId !== 'prokash_admin' || req.session.accessLevel !== 'admin') {
    res.status(403).json({
      error: 'Restricted strictly to Prokash Barman, Admin login.',
    });
    return;
  }
  next();
}

// Prokash Barman (Admin) or any user explicitly granted Operational Editor ('full') access by Prokash Barman
function requireEditorAccess(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.session || (req.session.accessLevel !== 'admin' && req.session.accessLevel !== 'full')) {
    res.status(403).json({
      error: 'Only Prokash Barman, Admin (or Admin-authorized editors) can perform this action.',
    });
    return;
  }
  next();
}

function requireDeoOrEditorAccess(req: AuthedRequest, res: Response, next: NextFunction) {
  if (
    !req.session ||
    (req.session.accessLevel !== 'deo' &&
      req.session.accessLevel !== 'full' &&
      req.session.accessLevel !== 'admin')
  ) {
    res.status(403).json({ error: 'View-only accounts cannot modify portal figures.' });
    return;
  }
  next();
}

function toAccountStatusRow(acc: AccountDefinition, envAdminSet: boolean) {
  const stored = store.passwords[acc.id];
  const envManaged = acc.id === 'prokash_admin' && envAdminSet;
  return {
    id: acc.id,
    slNo: acc.slNo,
    label: acc.label,
    displayName: acc.displayName,
    roleTitle: acc.roleTitle,
    accessLevel: acc.accessLevel,
    defaultUnit: acc.defaultUnit,
    requiresPassword: acc.requiresPassword,
    isBuiltIn: acc.isBuiltIn,
    isActive: acc.isActive,
    passwordConfigured: acc.requiresPassword ? envManaged || Boolean(stored) : Boolean(stored),
    envManaged,
    contactPhone: acc.contactPhone ?? '',
    contactEmail: acc.contactEmail ?? '',
    notes: acc.notes ?? '',
    createdBy: acc.createdBy ?? null,
    updatedAtIso: acc.updatedAtIso ?? stored?.updatedAtIso ?? acc.createdAtIso ?? null,
    updatedBy: acc.updatedBy ?? stored?.updatedBy ?? acc.createdBy ?? null,
  };
}

// In-memory brute-force protection for password login attempts (15 failures per 5 min per IP)
const loginFailureMap = new Map<string, { count: number; resetAt: number }>();

function isLoginRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = loginFailureMap.get(ip);
  if (!entry || entry.resetAt <= now) return false;
  return entry.count >= 15;
}

function recordLoginFailure(ip: string) {
  const now = Date.now();
  const entry = loginFailureMap.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginFailureMap.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailures(ip: string) {
  loginFailureMap.delete(ip);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '12mb' }));

  // =========================================================================
  // Auth & Admin-Only User Management API
  // =========================================================================
  app.get('/api/auth/status', (_req, res) => {
    const adminConfigured = isAdminBootstrapped();
    const envAdminSet = Boolean(getEnvAdminPassword());

    res.json({
      adminConfigured,
      envAdminSet,
      portalUrl: store.portalUrl,
      accounts: getAllAccounts()
        .filter((acc) => acc.isActive)
        .map((acc) => ({
          id: acc.id,
          slNo: acc.slNo,
          label: acc.label,
          displayName: acc.displayName,
          roleTitle: acc.roleTitle,
          accessLevel: acc.accessLevel,
          accessDescription: acc.accessDescription,
          defaultUnit: acc.defaultUnit,
          requiresPassword: acc.requiresPassword,
          isBuiltIn: acc.isBuiltIn,
          isActive: acc.isActive,
          passwordConfigured:
            acc.id === 'prokash_admin'
              ? adminConfigured
              : acc.requiresPassword
              ? Boolean(store.passwords[acc.id])
              : true,
        })),
    });
  });

  // Public canonical URL status (used by client guard to enforce active portal URL)
  app.get('/api/portal/url', (_req, res) => {
    res.json({ portalUrl: store.portalUrl });
  });

  // Admin-Only Portal URL Reset — retires current URL permanently & redirects all old URLs to new URL
  app.post('/api/portal/url/reset', requireAuth, requireAdminOnly, (req: AuthedRequest, res) => {
    const requestedSlug = typeof req.body?.customSlug === 'string' ? req.body.customSlug.trim() : '';
    let nextPath: string | null = null;

    if (requestedSlug.length > 0) {
      nextPath = normalizePortalPath(requestedSlug);
      if (!nextPath) {
        res.status(400).json({
          error:
            'Custom URL path must be 3–40 lowercase letters, numbers, or hyphens (e.g. caa-nadia-2026) and cannot use reserved system names.',
        });
        return;
      }
      if (nextPath === store.portalUrl.activePath || store.portalUrl.retiredPaths.includes(nextPath)) {
        res.status(409).json({
          error: 'That URL path is already active or was previously retired. Choose a fresh URL path.',
        });
        return;
      }
    } else {
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = `/caa-rgt1-${crypto.randomBytes(4).toString('hex')}`;
        if (candidate !== store.portalUrl.activePath && !store.portalUrl.retiredPaths.includes(candidate)) {
          nextPath = candidate;
          break;
        }
      }
    }

    if (!nextPath) {
      res.status(500).json({ error: 'Unable to generate a fresh portal URL. Please try again.' });
      return;
    }

    const retiredSet = new Set<string>(store.portalUrl.retiredPaths);
    retiredSet.add('/');
    retiredSet.add(store.portalUrl.activePath);
    retiredSet.delete(nextPath);

    store.portalUrl = {
      activePath: nextPath,
      retiredPaths: Array.from(retiredSet),
      resetCount: (store.portalUrl.resetCount || 1) + 1,
      updatedAtIso: new Date().toISOString(),
      updatedBy: req.session!.displayName,
    };
    saveStore();
    broadcastSnapshot();
    res.json({ ok: true, portalUrl: store.portalUrl });
  });

  // Direct Dropdown Login — Password checked only for accounts requiring a password (Prokash Barman by default)
  app.post('/api/auth/login', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const accountId = cleanStr(req.body?.accountId, 80) as LoginAccountId;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const deoName = cleanStr(req.body?.deoName, 80);
    const deoShift = cleanStr(req.body?.deoShift, 20) as ShiftName;

    const acc = getAllAccounts().find((a) => a.id === accountId && a.isActive);
    if (!acc) {
      res.status(400).json({ error: 'Please select a valid active user profile from the dropdown.' });
      return;
    }

    if (acc.accessLevel === 'deo') {
      const effectiveDeoName = acc.id === 'deo' ? deoName : deoName || acc.displayName;
      if (effectiveDeoName.length < 2) {
        res.status(400).json({ error: 'Please enter the DEO name before entering the portal.' });
        return;
      }
      if (!VALID_SHIFTS.has(deoShift)) {
        res.status(400).json({ error: 'Please select your duty shift (Morning, Evening, or Night).' });
        return;
      }
    }

    if (acc.requiresPassword) {
      if (isLoginRateLimited(clientIp)) {
        res.status(429).json({
          error: 'Too many failed login attempts. Please wait 5 minutes and try again.',
        });
        return;
      }
      if (!password) {
        res.status(400).json({ error: `Password is required for ${acc.displayName}.` });
        return;
      }
      let valid = false;
      if (acc.id === 'prokash_admin') {
        const envPass = getEnvAdminPassword();
        if (envPass) {
          valid = verifyPlaintextConstantTime(password, envPass);
        } else if (store.passwords.prokash_admin) {
          valid = verifyPasswordHash(password, store.passwords.prokash_admin);
        } else {
          res.status(503).json({
            error: 'Super Admin credential is missing from the database.',
          });
          return;
        }
      } else {
        const storedHash = store.passwords[acc.id];
        if (!storedHash) {
          res.status(403).json({
            error: `No password has been set for ${acc.displayName} yet. Ask Prokash Barman, Admin to assign one.`,
          });
          return;
        }
        valid = verifyPasswordHash(password, storedHash);
      }

      if (!valid) {
        recordLoginFailure(clientIp);
        res.status(401).json({ error: `Incorrect password for ${acc.displayName}.` });
        return;
      }
      clearLoginFailures(clientIp);
    }

    const effectiveDeoName =
      acc.accessLevel === 'deo' ? (acc.id === 'deo' ? deoName : deoName || acc.displayName) : undefined;

    const sessionData: Omit<SessionPayload, 'exp'> = {
      accountId: acc.id,
      displayName: acc.id === 'deo' && effectiveDeoName ? effectiveDeoName : acc.displayName,
      roleTitle: acc.roleTitle,
      accessLevel: acc.accessLevel,
      unit: acc.defaultUnit,
      ...(acc.accessLevel === 'deo' ? { deoName: effectiveDeoName, deoShift } : {}),
    };
    const token = signSessionToken(sessionData);
    res.json({ token, session: sessionData });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ session: req.session });
  });

  // =========================================================================
  // Admin-Only User Access & Profile Management (Prokash Barman ONLY)
  // =========================================================================
  app.get('/api/auth/accounts', requireAuth, requireAdminOnly, (_req, res) => {
    const envAdminSet = Boolean(getEnvAdminPassword());
    res.json({
      accounts: getAllAccounts().map((acc) => toAccountStatusRow(acc, envAdminSet)),
    });
  });

  // Create New User (Prokash Barman, Admin ONLY)
  app.post('/api/auth/users', requireAuth, requireAdminOnly, (req: AuthedRequest, res) => {
    const displayName = cleanStr(req.body?.displayName, 80);
    const roleTitle = cleanStr(req.body?.roleTitle, 80);
    const accessLevel = cleanStr(req.body?.accessLevel, 20) as Exclude<AccessLevel, 'admin'>;
    const defaultUnit = cleanStr(req.body?.defaultUnit, 40) as StakeholderUnit;
    const requiresPassword = Boolean(req.body?.requiresPassword);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const contactPhone = cleanStr(req.body?.contactPhone, 30);
    const contactEmail = cleanStr(req.body?.contactEmail, 120);
    const notes = cleanStr(req.body?.notes, 240);

    if (displayName.length < 2) {
      res.status(400).json({ error: 'Enter a valid full name (at least 2 characters).' });
      return;
    }
    if (roleTitle.length < 2) {
      res.status(400).json({ error: 'Enter a valid designation / role title.' });
      return;
    }
    if (!VALID_ASSIGNABLE_ACCESS.has(accessLevel)) {
      res.status(400).json({
        error: 'Select a valid access level (View Only, Operational Editor, or DEO Entry).',
      });
      return;
    }
    if (!VALID_UNITS.has(defaultUnit)) {
      res.status(400).json({ error: 'Select a valid stakeholder reporting unit.' });
      return;
    }
    if (requiresPassword && (password.length < 4 || password.length > 128)) {
      res.status(400).json({
        error: 'When password protection is enabled, provide a password between 4 and 128 characters.',
      });
      return;
    }

    const exists = getAllAccounts().some(
      (a) => a.displayName.trim().toLowerCase() === displayName.toLowerCase()
    );
    if (exists) {
      res.status(409).json({ error: `A user profile named "${displayName}" already exists.` });
      return;
    }

    const maxSl = getAllAccounts().reduce((m, a) => Math.max(m, a.slNo), 6);
    const nowIso = new Date().toISOString();
    const id = makeId('usr');
    const newUser: CustomUserRecord = {
      id,
      slNo: maxSl + 1,
      displayName,
      roleTitle,
      accessLevel,
      defaultUnit,
      requiresPassword,
      isActive: true,
      contactPhone,
      contactEmail,
      notes,
      createdBy: req.session!.displayName,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      updatedBy: req.session!.displayName,
    };

    store.customUsers.push(newUser);
    if (requiresPassword && password.length >= 4) {
      store.passwords[id] = {
        ...hashPassword(password),
        updatedAtIso: nowIso,
        updatedBy: req.session!.displayName,
      };
    }
    saveStore();

    const createdAcc = getAllAccounts().find((a) => a.id === id)!;
    res.json({
      ok: true,
      account: toAccountStatusRow(createdAcc, Boolean(getEnvAdminPassword())),
    });
  });

  // Modify ANY User's Access & Complete Information (Built-in OR Custom — Prokash Barman ONLY)
  app.patch('/api/auth/users/:id', requireAuth, requireAdminOnly, (req: AuthedRequest, res) => {
    const id = cleanStr(req.params.id, 80) as LoginAccountId;
    const allAccounts = getAllAccounts();
    const targetAcc = allAccounts.find((a) => a.id === id);
    if (!targetAcc) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const isSuperAdminTarget = id === 'prokash_admin';
    const existingOverride = store.userOverrides[id] ?? {};
    const nextOverride: UserProfileOverride = { ...existingOverride };
    const nowIso = new Date().toISOString();

    if (typeof req.body?.displayName === 'string') {
      const displayName = cleanStr(req.body.displayName, 80);
      if (displayName.length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      const duplicate = allAccounts.some(
        (a) => a.id !== id && a.displayName.trim().toLowerCase() === displayName.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({ error: `Another profile already uses the name "${displayName}".` });
        return;
      }
      nextOverride.displayName = displayName;
    }

    if (typeof req.body?.roleTitle === 'string') {
      const roleTitle = cleanStr(req.body.roleTitle, 80);
      if (roleTitle.length < 2) {
        res.status(400).json({ error: 'Designation / role title must be at least 2 characters.' });
        return;
      }
      nextOverride.roleTitle = roleTitle;
    }

    if (typeof req.body?.accessLevel === 'string') {
      const level = cleanStr(req.body.accessLevel, 20) as AccessLevel;
      if (isSuperAdminTarget) {
        nextOverride.accessLevel = 'admin';
      } else if (!VALID_ASSIGNABLE_ACCESS.has(level as Exclude<AccessLevel, 'admin'>)) {
        res.status(400).json({
          error:
            'Only Prokash Barman holds Super Admin access. Assign View Only, Operational Editor, or DEO Entry.',
        });
        return;
      } else {
        nextOverride.accessLevel = level;
      }
    }

    if (typeof req.body?.defaultUnit === 'string') {
      const defaultUnit = cleanStr(req.body.defaultUnit, 40) as StakeholderUnit;
      if (!VALID_UNITS.has(defaultUnit)) {
        res.status(400).json({ error: 'Select a valid stakeholder reporting unit.' });
        return;
      }
      nextOverride.defaultUnit = defaultUnit;
    }

    if (typeof req.body?.isActive === 'boolean') {
      if (isSuperAdminTarget && !req.body.isActive) {
        res.status(400).json({ error: 'Prokash Barman, Admin cannot be deactivated.' });
        return;
      }
      nextOverride.isActive = isSuperAdminTarget ? true : req.body.isActive;
    }

    if (typeof req.body?.contactPhone === 'string') {
      nextOverride.contactPhone = cleanStr(req.body.contactPhone, 30);
    }
    if (typeof req.body?.contactEmail === 'string') {
      nextOverride.contactEmail = cleanStr(req.body.contactEmail, 120);
    }
    if (typeof req.body?.notes === 'string') {
      nextOverride.notes = cleanStr(req.body.notes, 240);
    }

    const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (typeof req.body?.requiresPassword === 'boolean') {
      if (isSuperAdminTarget) {
        nextOverride.requiresPassword = true;
      } else {
        nextOverride.requiresPassword = req.body.requiresPassword;
        if (req.body.requiresPassword && !newPassword && !store.passwords[id]) {
          res.status(400).json({
            error: 'Provide a password (min 4 characters) when enabling password protection for this user.',
          });
          return;
        }
      }
    }

    if (newPassword.length > 0) {
      if (isSuperAdminTarget && getEnvAdminPassword()) {
        res.status(400).json({
          error: 'Admin password is controlled by server environment variable CAA_ADMIN_PASSWORD.',
        });
        return;
      }
      if (newPassword.length < 4 || newPassword.length > 128) {
        res.status(400).json({ error: 'Password must be between 4 and 128 characters.' });
        return;
      }
      store.passwords[id] = {
        ...hashPassword(newPassword),
        updatedAtIso: nowIso,
        updatedBy: req.session!.displayName,
      };
    }

    nextOverride.updatedAtIso = nowIso;
    nextOverride.updatedBy = req.session!.displayName;
    store.userOverrides[id] = nextOverride;

    // Mirror onto customUser entry when editing a custom user
    const customTarget = store.customUsers.find((u) => u.id === id);
    if (customTarget) {
      if (nextOverride.displayName) customTarget.displayName = nextOverride.displayName;
      if (nextOverride.roleTitle) customTarget.roleTitle = nextOverride.roleTitle;
      if (
        nextOverride.accessLevel &&
        VALID_ASSIGNABLE_ACCESS.has(nextOverride.accessLevel as Exclude<AccessLevel, 'admin'>)
      ) {
        customTarget.accessLevel = nextOverride.accessLevel as Exclude<AccessLevel, 'admin'>;
      }
      if (nextOverride.defaultUnit) customTarget.defaultUnit = nextOverride.defaultUnit;
      if (nextOverride.isActive !== undefined) customTarget.isActive = nextOverride.isActive;
      if (nextOverride.requiresPassword !== undefined) {
        customTarget.requiresPassword = nextOverride.requiresPassword;
      }
      if (nextOverride.contactPhone !== undefined) customTarget.contactPhone = nextOverride.contactPhone;
      if (nextOverride.contactEmail !== undefined) customTarget.contactEmail = nextOverride.contactEmail;
      if (nextOverride.notes !== undefined) customTarget.notes = nextOverride.notes;
      customTarget.updatedAtIso = nowIso;
      customTarget.updatedBy = req.session!.displayName;
    }

    saveStore();
    const updatedAcc = getAllAccounts().find((a) => a.id === id)!;
    res.json({
      ok: true,
      account: toAccountStatusRow(updatedAcc, Boolean(getEnvAdminPassword())),
    });
  });

  // Password Update (Prokash Barman, Admin ONLY)
  app.post('/api/auth/set-password', requireAuth, requireAdminOnly, (req: AuthedRequest, res) => {
    const accountId = cleanStr(req.body?.accountId, 80) as LoginAccountId;
    const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const target = getAllAccounts().find((a) => a.id === accountId);

    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (accountId === 'prokash_admin' && getEnvAdminPassword()) {
      res.status(400).json({
        error: 'Admin password is controlled by server environment variable CAA_ADMIN_PASSWORD.',
      });
      return;
    }
    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'Password must be between 4 and 128 characters.' });
      return;
    }

    const nowIso = new Date().toISOString();
    store.passwords[accountId] = {
      ...hashPassword(newPassword),
      updatedAtIso: nowIso,
      updatedBy: req.session!.displayName,
    };
    saveStore();
    res.json({
      ok: true,
      accountId,
      updatedAtIso: nowIso,
    });
  });

  // =========================================================================
  // Live Desk State & Authenticated SSE Stream
  // =========================================================================
  app.get('/api/desk/state', requireAuth, (_req, res) => {
    res.json(buildPublicSnapshot());
  });

  app.get('/api/desk/stream', requireAuth, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(`event: snapshot\ndata: ${JSON.stringify(buildPublicSnapshot())}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // =========================================================================
  // DEO Entry Endpoint (Strictly Scanning & Uploading ONLY;
  // Uploading AUTOMATICALLY increments Forwarded to SIB by same value!)
  // =========================================================================
  app.post('/api/desk/deo-entry', requireAuth, requireDeoOrEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const iasOfficer = cleanStr(req.body?.iasOfficer, 20) as IasOfficerKey;
    const stage = cleanStr(req.body?.stage, 30) as PipelineStageKey;
    const filesProcessed = cleanInt(req.body?.filesProcessed, 1, 50000);
    const logDate = cleanStr(req.body?.logDate, 20);
    const memoRef = cleanStr(req.body?.memoRef, 80);
    const remarks = cleanStr(req.body?.remarks, 500);

    if (iasOfficer !== 'suboor' && iasOfficer !== 'saksham') {
      res.status(400).json({ error: 'Select a valid IAS officer.' });
      return;
    }
    if (stage !== 'scanning' && stage !== 'uploading') {
      res.status(403).json({
        error: 'DEOs are only authorized to enter Scanning and Uploading figures.',
      });
      return;
    }
    if (filesProcessed === null) {
      res.status(400).json({ error: 'Enter a valid file count between 1 and 50,000.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(logDate)) {
      res.status(400).json({ error: 'Invalid date format (YYYY-MM-DD required).' });
      return;
    }

    const shift: ShiftName =
      session.accessLevel === 'deo'
        ? session.deoShift || getClockShift()
        : VALID_SHIFTS.has(req.body?.shift)
        ? req.body.shift
        : getClockShift();
    const deoName =
      session.accessLevel === 'deo'
        ? session.deoName || session.displayName
        : cleanStr(req.body?.deoName, 80) || session.displayName;

    const nowIso = new Date().toISOString();
    const stageField = getStageField(iasOfficer, stage);
    (store.desk[stageField] as number) = Math.min(200000, (store.desk[stageField] as number) + filesProcessed);

    let autoForwardedSib = false;
    if (stage === 'uploading') {
      const sibField = getStageField(iasOfficer, 'forwarded_sib');
      (store.desk[sibField] as number) = Math.min(200000, (store.desk[sibField] as number) + filesProcessed);
      autoForwardedSib = true;
    }

    store.desk.activeShift = shift;
    store.desk.lastUpdatedBy = `${deoName} (DEO)`;
    store.desk.lastUpdatedUnit = 'BDO Desk';
    store.desk.updatedAtIso = nowIso;

    const logEntry = {
      id: makeId('slog'),
      deskId: DESK_ID,
      logDate,
      shift,
      iasOfficer,
      stage,
      filesProcessed,
      unit: 'BDO Desk' as StakeholderUnit,
      memoRef,
      remarks: autoForwardedSib
        ? `${remarks ? `${remarks} · ` : ''}Auto-updated Forwarded to SIB (+${filesProcessed})`
        : remarks || 'DEO Scanning entry',
      createdByName: deoName,
      deoName,
      autoForwardedSib,
      createdAtIso: nowIso,
    };
    store.shiftLogs.unshift(logEntry);

    const normalizeName = (val: unknown) =>
      typeof val === 'string' ? val.trim().replace(/\s+/g, ' ').toLowerCase() : '';
    const targetName = normalizeName(deoName);

    const findBestSchedule = () => {
      const byName = store.deoSchedules.filter((s) => normalizeName(s.deoName) === targetName);
      if (byName.length === 0) return null;
      return (
        byName.find(
          (s) =>
            s.scheduleDate === logDate &&
            s.shift === shift &&
            (s.iasOfficer === iasOfficer || s.iasOfficer === 'combined')
        ) ??
        byName.find((s) => s.scheduleDate === logDate && s.shift === shift) ??
        byName.find((s) => s.scheduleDate === logDate) ??
        byName.find((s) => s.status !== 'completed') ??
        byName[0]
      );
    };

    const matchedSched = findBestSchedule();
    if (matchedSched) {
      const normalized = normalizeDeoScheduleRecord(matchedSched);
      matchedSched.assignedScanning = normalized.assignedScanning;
      matchedSched.assignedUploading = normalized.assignedUploading;
      matchedSched.assignedForwarding = normalized.assignedForwarding;
      matchedSched.scannedFiles = normalized.scannedFiles;
      matchedSched.uploadedFiles = normalized.uploadedFiles;
      matchedSched.forwardedFiles = normalized.forwardedFiles;

      if (stage === 'scanning') {
        matchedSched.scannedFiles = Math.min(200000, normalized.scannedFiles + filesProcessed);
      } else if (stage === 'uploading') {
        matchedSched.uploadedFiles = Math.min(200000, normalized.uploadedFiles + filesProcessed);
        matchedSched.forwardedFiles = Math.min(200000, normalized.forwardedFiles + filesProcessed);
      }

      const nextDone = Math.min(200000, normalized.completedFiles + filesProcessed);
      matchedSched.completedFiles = nextDone;

      const scanMet =
        normalized.assignedScanning === 0 ||
        (matchedSched.scannedFiles as number) >= normalized.assignedScanning;
      const uploadMet =
        normalized.assignedUploading === 0 ||
        (matchedSched.uploadedFiles as number) >= normalized.assignedUploading;
      const fwdMet =
        normalized.assignedForwarding === 0 ||
        (matchedSched.forwardedFiles as number) >= normalized.assignedForwarding;
      const hasStageTargets =
        normalized.assignedScanning > 0 ||
        normalized.assignedUploading > 0 ||
        normalized.assignedForwarding > 0;

      const isComplete = hasStageTargets
        ? scanMet && uploadMet && fwdMet
        : normalized.assignedFiles > 0 && nextDone >= normalized.assignedFiles;

      matchedSched.status = isComplete ? 'completed' : 'on_duty';
      matchedSched.updatedAtIso = nowIso;
    }

    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, autoForwardedSib, log: logEntry, desk: store.desk, snapshot });
  });

  // =========================================================================
  // Operational & Full-Admin Data Endpoints (Prokash Barman & Authorized Editors)
  // NOTE: Zero reinitialise / clear / reset endpoints exist anywhere.
  // NOTE: All record report dates (reportDate, scheduleDate, logDate, handoverDate,
  //       dispatchDate, hearingDate) are permanently locked once created.
  // =========================================================================

  // General 6-Stage Shift Movement Log
  app.post('/api/desk/shift-logs', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const logDate = cleanStr(req.body?.logDate, 20);
    const shift = cleanStr(req.body?.shift, 20) as ShiftName;
    const iasOfficer = cleanStr(req.body?.iasOfficer, 20) as IasOfficerKey;
    const stage = cleanStr(req.body?.stage, 30) as PipelineStageKey;
    const filesProcessed = cleanInt(req.body?.filesProcessed, 1, 50000);
    const unit = cleanStr(req.body?.unit, 40) as StakeholderUnit;
    const memoRef = cleanStr(req.body?.memoRef, 80);
    const remarks = cleanStr(req.body?.remarks, 500);
    const autoSyncSib = req.body?.autoSyncSib !== false && stage === 'uploading';

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(logDate) ||
      !VALID_SHIFTS.has(shift) ||
      (iasOfficer !== 'suboor' && iasOfficer !== 'saksham') ||
      !VALID_STAGES.has(stage) ||
      filesProcessed === null ||
      !VALID_UNITS.has(unit)
    ) {
      res.status(400).json({ error: 'Invalid shift movement payload.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const field = getStageField(iasOfficer, stage);
    (store.desk[field] as number) = Math.min(200000, (store.desk[field] as number) + filesProcessed);

    if (autoSyncSib) {
      const sibField = getStageField(iasOfficer, 'forwarded_sib');
      (store.desk[sibField] as number) = Math.min(200000, (store.desk[sibField] as number) + filesProcessed);
    }

    store.desk.activeShift = shift;
    store.desk.lastUpdatedBy = session.displayName;
    store.desk.lastUpdatedUnit = unit;
    store.desk.updatedAtIso = nowIso;

    const entry = {
      id: makeId('slog'),
      deskId: DESK_ID,
      logDate,
      shift,
      iasOfficer,
      stage,
      filesProcessed,
      unit,
      memoRef,
      remarks: autoSyncSib
        ? `${remarks ? `${remarks} · ` : ''}Auto-updated Forwarded to SIB (+${filesProcessed})`
        : remarks,
      createdByName: session.displayName,
      autoForwardedSib: autoSyncSib,
      createdAtIso: nowIso,
    };
    store.shiftLogs.unshift(entry);
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, log: entry, snapshot });
  });

  // Admin-Only Shift Log Modification (Prokash Barman can modify existing logs; logDate stays locked!)
  app.patch('/api/desk/shift-logs/:id', requireAuth, requireAdminOnly, (req: AuthedRequest, res) => {
    const session = req.session!;
    const id = cleanStr(req.params.id, 80);
    const log = store.shiftLogs.find((l) => l.id === id);
    if (!log) {
      res.status(404).json({ error: 'Shift movement log not found.' });
      return;
    }

    const oldOfficer = log.iasOfficer as IasOfficerKey;
    const oldStage = log.stage as PipelineStageKey;
    const oldCount = typeof log.filesProcessed === 'number' ? log.filesProcessed : 0;
    const oldAutoSib = Boolean(log.autoForwardedSib);

    const nextShift =
      typeof req.body?.shift === 'string' && VALID_SHIFTS.has(req.body.shift as ShiftName)
        ? (req.body.shift as ShiftName)
        : (log.shift as ShiftName);
    const nextOfficer =
      req.body?.iasOfficer === 'suboor' || req.body?.iasOfficer === 'saksham'
        ? (req.body.iasOfficer as IasOfficerKey)
        : oldOfficer;
    const nextStage =
      typeof req.body?.stage === 'string' && VALID_STAGES.has(req.body.stage as PipelineStageKey)
        ? (req.body.stage as PipelineStageKey)
        : oldStage;
    const nextCount =
      req.body?.filesProcessed !== undefined
        ? cleanInt(req.body.filesProcessed, 1, 50000)
        : oldCount;
    const nextUnit =
      typeof req.body?.unit === 'string' && VALID_UNITS.has(req.body.unit as StakeholderUnit)
        ? (req.body.unit as StakeholderUnit)
        : (log.unit as StakeholderUnit);

    if (nextCount === null) {
      res.status(400).json({ error: 'Files processed must be between 1 and 50,000.' });
      return;
    }

    // Reconcile pipeline counts by removing old contribution and adding updated contribution
    const oldField = getStageField(oldOfficer, oldStage);
    (store.desk[oldField] as number) = Math.max(0, (store.desk[oldField] as number) - oldCount);
    if (oldAutoSib && oldStage === 'uploading') {
      const oldSibField = getStageField(oldOfficer, 'forwarded_sib');
      (store.desk[oldSibField] as number) = Math.max(0, (store.desk[oldSibField] as number) - oldCount);
    }

    const newField = getStageField(nextOfficer, nextStage);
    (store.desk[newField] as number) = Math.min(200000, (store.desk[newField] as number) + nextCount);
    const nextAutoSib = nextStage === 'uploading' && (oldStage !== 'uploading' || oldAutoSib);
    if (nextAutoSib) {
      const newSibField = getStageField(nextOfficer, 'forwarded_sib');
      (store.desk[newSibField] as number) = Math.min(200000, (store.desk[newSibField] as number) + nextCount);
    }

    // NOTE: log.logDate is intentionally NOT modified (Report Date Lock)
    log.shift = nextShift;
    log.iasOfficer = nextOfficer;
    log.stage = nextStage;
    log.filesProcessed = nextCount;
    log.unit = nextUnit;
    log.autoForwardedSib = nextAutoSib;
    if (typeof req.body?.deoName === 'string') {
      const cleanDeo = cleanStr(req.body.deoName, 80);
      if (cleanDeo) log.deoName = cleanDeo;
    }
    if (typeof req.body?.memoRef === 'string') {
      log.memoRef = cleanStr(req.body.memoRef, 80);
    }
    if (typeof req.body?.remarks === 'string') {
      log.remarks = cleanStr(req.body.remarks, 500);
    }

    store.desk.lastUpdatedBy = session.displayName;
    store.desk.lastUpdatedUnit = nextUnit;
    store.desk.updatedAtIso = new Date().toISOString();

    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, log, snapshot });
  });

  // Direct Pipeline & Baseline Reconciliation (Admin can also modify IAS Hearing Baselines)
  app.put('/api/desk/pipeline', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const unit = VALID_UNITS.has(req.body?.unit) ? (req.body.unit as StakeholderUnit) : session.unit;
    const activeShift = VALID_SHIFTS.has(req.body?.activeShift)
      ? (req.body.activeShift as ShiftName)
      : store.desk.activeShift;

    const fields = [
      'suboorScanning',
      'suboorUploading',
      'suboorForwardedSib',
      'suboorSibInvestigated',
      'suboorScreening',
      'suboorForwardedDm',
      'sakshamScanning',
      'sakshamUploading',
      'sakshamForwardedSib',
      'sakshamSibInvestigated',
      'sakshamScreening',
      'sakshamForwardedDm',
    ] as const;

    for (const f of fields) {
      const parsed = cleanInt(req.body?.counts?.[f], 0, 200000);
      if (parsed === null) {
        res.status(400).json({ error: `Invalid numeric value for ${f}.` });
        return;
      }
      store.desk[f] = parsed;
    }

    // Only Prokash Barman, Admin can modify IAS Hearing Baselines
    if (req.body?.baselines && session.accountId === 'prokash_admin' && session.accessLevel === 'admin') {
      const baselineFields = [
        'suboorBaselineTotal',
        'suboorBaselineAttended',
        'sakshamBaselineTotal',
        'sakshamBaselineAttended',
      ] as const;
      for (const bf of baselineFields) {
        if (req.body.baselines[bf] !== undefined) {
          const parsed = cleanInt(req.body.baselines[bf], 0, 200000);
          if (parsed === null) {
            res.status(400).json({ error: `Invalid numeric value for ${bf}.` });
            return;
          }
          store.desk[bf] = parsed;
        }
      }
    }

    store.desk.activeShift = activeShift;
    store.desk.lastUpdatedBy = session.displayName;
    store.desk.lastUpdatedUnit = unit;
    store.desk.updatedAtIso = new Date().toISOString();
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, desk: store.desk, snapshot });
  });

  // DEO Shift Scheduling & Duty / Stage Target Assignment (Scanned, Uploaded, Forwarded)
  app.post('/api/desk/deo-schedules', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const scheduleDate = cleanStr(req.body?.scheduleDate, 20);
    const deoName = cleanStr(req.body?.deoName, 80);
    const shift = cleanStr(req.body?.shift, 20) as ShiftName;
    const iasOfficer = cleanStr(req.body?.iasOfficer, 20) as LotOfficerKey;
    const workstation = cleanStr(req.body?.workstation, 60);
    const remarks = cleanStr(req.body?.remarks, 300);

    const assignedScanning = cleanInt(req.body?.assignedScanning ?? 0, 0, 50000);
    const assignedUploading = cleanInt(req.body?.assignedUploading ?? 0, 0, 50000);
    const assignedForwarding = cleanInt(req.body?.assignedForwarding ?? 0, 0, 50000);

    if (assignedScanning === null || assignedUploading === null || assignedForwarding === null) {
      res.status(400).json({
        error: 'Scanned, Uploaded, and Forwarded targets must be valid numbers between 0 and 50,000.',
      });
      return;
    }

    const stageSum = assignedScanning + assignedUploading + assignedForwarding;
    const fallbackTotal = cleanInt(req.body?.assignedFiles ?? stageSum, 1, 50000);
    const assignedFiles = stageSum > 0 ? stageSum : fallbackTotal;

    const rawDuties = Array.isArray(req.body?.duties) ? req.body.duties : [];
    const dutySet = new Set<DeoDutyType>(
      rawDuties.filter((d: unknown): d is DeoDutyType => VALID_DUTIES.has(d as DeoDutyType))
    );
    if (assignedScanning > 0) dutySet.add('Scanning');
    if (assignedUploading > 0) dutySet.add('Uploading');
    if (assignedForwarding > 0) dutySet.add('Forwarding');
    const duties = Array.from(dutySet);

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(scheduleDate) ||
      deoName.length < 2 ||
      !VALID_SHIFTS.has(shift) ||
      !['suboor', 'saksham', 'combined'].includes(iasOfficer) ||
      assignedFiles === null ||
      assignedFiles < 1 ||
      duties.length === 0
    ) {
      res.status(400).json({
        error:
          'Provide schedule date, DEO name, shift, and a target count for at least one stage (Scanned, Uploaded, or Forwarded).',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const sched = {
      id: makeId('deo'),
      deskId: DESK_ID,
      scheduleDate,
      deoName,
      shift,
      duties,
      iasOfficer,
      assignedFiles,
      completedFiles: 0,
      assignedScanning,
      assignedUploading,
      assignedForwarding,
      scannedFiles: 0,
      uploadedFiles: 0,
      forwardedFiles: 0,
      status: 'scheduled',
      workstation,
      remarks,
      createdByName: session.displayName,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    store.deoSchedules.unshift(sched);
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, schedule: sched, snapshot });
  });

  // Modify DEO Shift Schedule (scheduleDate is permanently locked and cannot be changed!)
  app.patch('/api/desk/deo-schedules/:id', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const id = cleanStr(req.params.id, 80);
    const sched = store.deoSchedules.find((s) => s.id === id);
    if (!sched) {
      res.status(404).json({ error: 'DEO schedule entry not found.' });
      return;
    }
    const base = normalizeDeoScheduleRecord(sched);
    sched.assignedScanning = base.assignedScanning;
    sched.assignedUploading = base.assignedUploading;
    sched.assignedForwarding = base.assignedForwarding;
    sched.scannedFiles = base.scannedFiles;
    sched.uploadedFiles = base.uploadedFiles;
    sched.forwardedFiles = base.forwardedFiles;

    // NOTE: sched.scheduleDate is permanently locked so report dates are never altered.
    if (typeof req.body?.deoName === 'string') {
      const deoName = cleanStr(req.body.deoName, 80);
      if (deoName.length < 2) {
        res.status(400).json({ error: 'DEO name must be at least 2 characters.' });
        return;
      }
      sched.deoName = deoName;
    }
    if (typeof req.body?.shift === 'string') {
      const shift = cleanStr(req.body.shift, 20) as ShiftName;
      if (!VALID_SHIFTS.has(shift)) {
        res.status(400).json({ error: 'Select a valid shift (Morning, Evening, or Night).' });
        return;
      }
      sched.shift = shift;
    }
    if (typeof req.body?.iasOfficer === 'string') {
      const iasOfficer = cleanStr(req.body.iasOfficer, 20) as LotOfficerKey;
      if (!['suboor', 'saksham', 'combined'].includes(iasOfficer)) {
        res.status(400).json({ error: 'Select a valid IAS officer lot scope.' });
        return;
      }
      sched.iasOfficer = iasOfficer;
    }
    if (typeof req.body?.workstation === 'string') {
      sched.workstation = cleanStr(req.body.workstation, 60);
    }
    if (req.body?.status && ['scheduled', 'on_duty', 'completed'].includes(req.body.status)) {
      sched.status = req.body.status;
    }

    let stageTargetsModified = false;
    if (req.body?.assignedScanning !== undefined) {
      const val = cleanInt(req.body.assignedScanning, 0, 50000);
      if (val === null) {
        res.status(400).json({ error: 'Scanning target must be between 0 and 50,000.' });
        return;
      }
      sched.assignedScanning = val;
      stageTargetsModified = true;
    }
    if (req.body?.assignedUploading !== undefined) {
      const val = cleanInt(req.body.assignedUploading, 0, 50000);
      if (val === null) {
        res.status(400).json({ error: 'Uploading target must be between 0 and 50,000.' });
        return;
      }
      sched.assignedUploading = val;
      stageTargetsModified = true;
    }
    if (req.body?.assignedForwarding !== undefined) {
      const val = cleanInt(req.body.assignedForwarding, 0, 50000);
      if (val === null) {
        res.status(400).json({ error: 'Forwarding target must be between 0 and 50,000.' });
        return;
      }
      sched.assignedForwarding = val;
      stageTargetsModified = true;
    }

    if (stageTargetsModified) {
      const sum =
        (sched.assignedScanning as number) +
        (sched.assignedUploading as number) +
        (sched.assignedForwarding as number);
      if (sum < 1) {
        res.status(400).json({
          error: 'At least one stage target (Scanned, Uploaded, or Forwarded) must be greater than 0.',
        });
        return;
      }
      sched.assignedFiles = sum;
    } else if (req.body?.assignedFiles !== undefined) {
      const val = cleanInt(req.body.assignedFiles, 1, 50000);
      if (val === null) {
        res.status(400).json({ error: 'Assigned files target must be between 1 and 50,000.' });
        return;
      }
      sched.assignedFiles = val;
    }

    let stageDoneModified = false;
    if (req.body?.scannedFiles !== undefined) {
      const val = cleanInt(req.body.scannedFiles, 0, 50000);
      if (val === null) {
        res.status(400).json({ error: 'Scanned files count must be between 0 and 50,000.' });
        return;
      }
      sched.scannedFiles = val;
      stageDoneModified = true;
    }
    if (req.body?.uploadedFiles !== undefined) {
      const val = cleanInt(req.body.uploadedFiles, 0, 50000);
      if (val === null) {
        res.status(400).json({ error: 'Uploaded files count must be between 0 and 50,000.' });
        return;
      }
      sched.uploadedFiles = val;
      stageDoneModified = true;
    }
    if (req.body?.forwardedFiles !== undefined) {
      const val = cleanInt(req.body.forwardedFiles, 0, 50000);
      if (val === null) {
        res.status(400).json({ error: 'Forwarded files count must be between 0 and 50,000.' });
        return;
      }
      sched.forwardedFiles = val;
      stageDoneModified = true;
    }

    if (stageDoneModified) {
      sched.completedFiles = (sched.scannedFiles as number) + (sched.uploadedFiles as number);
    } else if (req.body?.completedFiles !== undefined) {
      const val = cleanInt(req.body.completedFiles, 0, 50000);
      if (val === null) {
        res.status(400).json({ error: 'Completed files count must be between 0 and 50,000.' });
        return;
      }
      sched.completedFiles = val;
    }

    if (Array.isArray(req.body?.duties) || stageTargetsModified) {
      const dutySet = new Set<DeoDutyType>(
        Array.isArray(req.body?.duties)
          ? req.body.duties.filter((d: unknown): d is DeoDutyType => VALID_DUTIES.has(d as DeoDutyType))
          : (sched.duties as DeoDutyType[])
      );
      if ((sched.assignedScanning as number) > 0) dutySet.add('Scanning');
      if ((sched.assignedUploading as number) > 0) dutySet.add('Uploading');
      if ((sched.assignedForwarding as number) > 0) dutySet.add('Forwarding');
      const duties = Array.from(dutySet);
      if (duties.length === 0) {
        res.status(400).json({ error: 'Select at least one duty (Scanning, Uploading, or Forwarding).' });
        return;
      }
      sched.duties = duties;
    }
    if (typeof req.body?.remarks === 'string') {
      sched.remarks = cleanStr(req.body.remarks, 300);
    }
    sched.updatedAtIso = new Date().toISOString();
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, schedule: normalizeDeoScheduleRecord(sched), snapshot });
  });

  // Dispatch Lots
  app.post('/api/desk/dispatch-lots', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const memoNumber = cleanStr(req.body?.memoNumber, 80).replace(/[^a-zA-Z0-9_\-/().\s]/g, '');
    const dispatchDate = cleanStr(req.body?.dispatchDate, 20);
    const iasOfficer = cleanStr(req.body?.iasOfficer, 20) as LotOfficerKey;
    const fromStage = cleanStr(req.body?.fromStage, 30) as PipelineStageKey;
    const toStage = cleanStr(req.body?.toStage, 30) as PipelineStageKey;
    const fileCount = cleanInt(req.body?.fileCount, 1, 50000);
    const sendingUnit = cleanStr(req.body?.sendingUnit, 40) as StakeholderUnit;
    const receivingUnit = cleanStr(req.body?.receivingUnit, 40) as StakeholderUnit;
    const messengerName = cleanStr(req.body?.messengerName, 100);
    const remarks = cleanStr(req.body?.remarks, 500);

    if (
      memoNumber.length < 2 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dispatchDate) ||
      !['suboor', 'saksham', 'combined'].includes(iasOfficer) ||
      !VALID_STAGES.has(fromStage) ||
      !VALID_STAGES.has(toStage) ||
      fileCount === null ||
      !VALID_UNITS.has(sendingUnit) ||
      !VALID_UNITS.has(receivingUnit)
    ) {
      res.status(400).json({ error: 'Invalid dispatch lot details.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const lot = {
      id: makeId('lot'),
      deskId: DESK_ID,
      memoNumber,
      dispatchDate,
      iasOfficer,
      fromStage,
      toStage,
      fileCount,
      sendingUnit,
      receivingUnit,
      messengerName,
      remarks,
      status: 'dispatched',
      createdByName: session.displayName,
      acknowledgedByName: '',
      acknowledgedAtStr: '',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    store.dispatchLots.unshift(lot);
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, lot, snapshot });
  });

  // Update Dispatch Lot (Prokash Barman, Admin can modify ALL fields including on acknowledged lots; dispatchDate stays locked!)
  app.patch('/api/desk/dispatch-lots/:id', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const id = cleanStr(req.params.id, 80);
    const lot = store.dispatchLots.find((l) => l.id === id);
    if (!lot) {
      res.status(404).json({ error: 'Dispatch lot not found.' });
      return;
    }

    const isAdminUser = session.accountId === 'prokash_admin' && session.accessLevel === 'admin';
    if (lot.status === 'acknowledged' && !isAdminUser) {
      res.status(403).json({
        error: 'Only Prokash Barman, Admin can modify an acknowledged dispatch lot.',
      });
      return;
    }

    // NOTE: lot.dispatchDate is permanently locked (Report Date Lock)
    if (typeof req.body?.memoNumber === 'string' && isAdminUser) {
      const memoNumber = cleanStr(req.body.memoNumber, 80).replace(/[^a-zA-Z0-9_\-/().\s]/g, '');
      if (memoNumber.length < 2) {
        res.status(400).json({ error: 'Memo number must be at least 2 characters.' });
        return;
      }
      lot.memoNumber = memoNumber;
    }
    if (typeof req.body?.iasOfficer === 'string' && isAdminUser) {
      const iasOfficer = cleanStr(req.body.iasOfficer, 20) as LotOfficerKey;
      if (!['suboor', 'saksham', 'combined'].includes(iasOfficer)) {
        res.status(400).json({ error: 'Invalid IAS officer lot.' });
        return;
      }
      lot.iasOfficer = iasOfficer;
    }
    if (typeof req.body?.fromStage === 'string' && isAdminUser) {
      if (!VALID_STAGES.has(req.body.fromStage as PipelineStageKey)) {
        res.status(400).json({ error: 'Invalid From Stage.' });
        return;
      }
      lot.fromStage = req.body.fromStage;
    }
    if (typeof req.body?.toStage === 'string' && isAdminUser) {
      if (!VALID_STAGES.has(req.body.toStage as PipelineStageKey)) {
        res.status(400).json({ error: 'Invalid To Stage.' });
        return;
      }
      lot.toStage = req.body.toStage;
    }
    if (req.body?.fileCount !== undefined && isAdminUser) {
      const count = cleanInt(req.body.fileCount, 1, 50000);
      if (count === null) {
        res.status(400).json({ error: 'File count must be between 1 and 50,000.' });
        return;
      }
      lot.fileCount = count;
    }
    if (typeof req.body?.sendingUnit === 'string' && isAdminUser) {
      if (!VALID_UNITS.has(req.body.sendingUnit as StakeholderUnit)) {
        res.status(400).json({ error: 'Invalid sending unit.' });
        return;
      }
      lot.sendingUnit = req.body.sendingUnit;
    }
    if (typeof req.body?.receivingUnit === 'string' && isAdminUser) {
      if (!VALID_UNITS.has(req.body.receivingUnit as StakeholderUnit)) {
        res.status(400).json({ error: 'Invalid receiving unit.' });
        return;
      }
      lot.receivingUnit = req.body.receivingUnit;
    }
    if (typeof req.body?.messengerName === 'string' && isAdminUser) {
      lot.messengerName = cleanStr(req.body.messengerName, 100);
    }

    if (typeof req.body?.status === 'string') {
      const nextStatus = cleanStr(req.body.status, 20);
      const allowedStatuses = isAdminUser
        ? ['dispatched', 'in_transit', 'acknowledged', 'returned']
        : ['in_transit', 'acknowledged', 'returned'];
      if (!allowedStatuses.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid status transition.' });
        return;
      }
      lot.status = nextStatus;
      if (nextStatus === 'acknowledged' && !lot.acknowledgedByName) {
        lot.acknowledgedByName = session.displayName;
        lot.acknowledgedAtStr = new Date().toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
      }
    }

    if (typeof req.body?.remarks === 'string') {
      lot.remarks = cleanStr(req.body.remarks, 500);
    }

    lot.updatedAtIso = new Date().toISOString();
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, lot, snapshot });
  });

  // Shift Handovers
  app.post('/api/desk/handovers', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const handoverDate = cleanStr(req.body?.handoverDate, 20);
    const outgoingShift = cleanStr(req.body?.outgoingShift, 20) as ShiftName;
    const incomingShift = cleanStr(req.body?.incomingShift, 20) as ShiftName;
    const unit = cleanStr(req.body?.unit, 40) as StakeholderUnit;
    const summaryNotes = cleanStr(req.body?.summaryNotes, 1200);
    const bottlenecks = cleanStr(req.body?.bottlenecks, 800);
    const pendingPriorityCount = cleanInt(req.body?.pendingPriorityCount ?? 0, 0, 50000);
    const pendingMemoRefs = cleanStr(req.body?.pendingMemoRefs, 400);
    const nextShiftActions = cleanStr(req.body?.nextShiftActions, 1000);

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(handoverDate) ||
      !VALID_SHIFTS.has(outgoingShift) ||
      !VALID_SHIFTS.has(incomingShift) ||
      !VALID_UNITS.has(unit) ||
      !summaryNotes ||
      !nextShiftActions ||
      pendingPriorityCount === null
    ) {
      res.status(400).json({ error: 'Invalid shift handover payload.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const handover = {
      id: makeId('hnd'),
      deskId: DESK_ID,
      handoverDate,
      outgoingShift,
      incomingShift,
      unit,
      summaryNotes,
      bottlenecks,
      pendingPriorityCount,
      pendingMemoRefs,
      nextShiftActions,
      status: 'pending',
      outgoingByName: session.displayName,
      incomingByName: '',
      acknowledgedAtStr: '',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    store.handovers.unshift(handover);
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, handover, snapshot });
  });

  // Admin-Only Modify Shift Handover (handoverDate stays locked!)
  app.patch('/api/desk/handovers/:id', requireAuth, requireAdminOnly, (req: AuthedRequest, res) => {
    const session = req.session!;
    const id = cleanStr(req.params.id, 80);
    const handover = store.handovers.find((h) => h.id === id);
    if (!handover) {
      res.status(404).json({ error: 'Handover briefing not found.' });
      return;
    }

    // NOTE: handover.handoverDate is permanently locked (Report Date Lock)
    if (typeof req.body?.outgoingShift === 'string' && VALID_SHIFTS.has(req.body.outgoingShift as ShiftName)) {
      handover.outgoingShift = req.body.outgoingShift;
    }
    if (typeof req.body?.incomingShift === 'string' && VALID_SHIFTS.has(req.body.incomingShift as ShiftName)) {
      handover.incomingShift = req.body.incomingShift;
    }
    if (typeof req.body?.unit === 'string' && VALID_UNITS.has(req.body.unit as StakeholderUnit)) {
      handover.unit = req.body.unit;
    }
    if (typeof req.body?.summaryNotes === 'string') {
      const s = cleanStr(req.body.summaryNotes, 1200);
      if (!s) {
        res.status(400).json({ error: 'Summary notes cannot be empty.' });
        return;
      }
      handover.summaryNotes = s;
    }
    if (typeof req.body?.bottlenecks === 'string') {
      handover.bottlenecks = cleanStr(req.body.bottlenecks, 800);
    }
    if (req.body?.pendingPriorityCount !== undefined) {
      const p = cleanInt(req.body.pendingPriorityCount, 0, 50000);
      if (p === null) {
        res.status(400).json({ error: 'Pending priority count must be between 0 and 50,000.' });
        return;
      }
      handover.pendingPriorityCount = p;
    }
    if (typeof req.body?.pendingMemoRefs === 'string') {
      handover.pendingMemoRefs = cleanStr(req.body.pendingMemoRefs, 400);
    }
    if (typeof req.body?.nextShiftActions === 'string') {
      const a = cleanStr(req.body.nextShiftActions, 1000);
      if (!a) {
        res.status(400).json({ error: 'Next shift action items cannot be empty.' });
        return;
      }
      handover.nextShiftActions = a;
    }
    if (req.body?.status === 'pending' || req.body?.status === 'acknowledged') {
      handover.status = req.body.status;
      if (req.body.status === 'acknowledged' && !handover.incomingByName) {
        handover.incomingByName = session.displayName;
        handover.acknowledgedAtStr = new Date().toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
      }
    }

    handover.updatedAtIso = new Date().toISOString();
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, handover, snapshot });
  });

  app.patch('/api/desk/handovers/:id/acknowledge', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const id = cleanStr(req.params.id, 80);
    const handover = store.handovers.find((h) => h.id === id);
    if (!handover) {
      res.status(404).json({ error: 'Handover briefing not found.' });
      return;
    }
    handover.status = 'acknowledged';
    handover.incomingByName = session.displayName;
    handover.acknowledgedAtStr = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    handover.updatedAtIso = new Date().toISOString();
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({ ok: true, handover, snapshot });
  });

  // Non-Destructive Excel Dataset Merge & Update (NEVER removes previous data!)
  app.post('/api/desk/excel-imports', requireAuth, requireEditorAccess, (req: AuthedRequest, res) => {
    const session = req.session!;
    const iasOfficer = cleanStr(req.body?.iasOfficer, 20) as IasOfficerKey;
    const fileName = cleanStr(req.body?.fileName, 200);
    const sheetName = cleanStr(req.body?.sheetName, 120);
    const totalRows = cleanInt(req.body?.totalRows, 0, 100000);
    const attendedCount = cleanInt(req.body?.attendedCount, 0, 100000);
    const absentCount = cleanInt(req.body?.absentCount, 0, 100000);
    const stageCounts = req.body?.stageCounts ?? {};
    const syncAppliedToPipeline = Boolean(req.body?.syncAppliedToPipeline);
    const archiveRecords = req.body?.archiveRecords !== false;
    const mergeMode: ExcelMergeMode =
      req.body?.mergeMode === 'update_existing_only' ? 'update_existing_only' : 'merge_append';
    const rawRecords = Array.isArray(req.body?.records) ? req.body.records : [];
    const activeUnit = VALID_UNITS.has(req.body?.activeUnit)
      ? (req.body.activeUnit as StakeholderUnit)
      : session.unit;

    if (
      (iasOfficer !== 'suboor' && iasOfficer !== 'saksham') ||
      !fileName ||
      !sheetName ||
      totalRows === null ||
      attendedCount === null ||
      absentCount === null
    ) {
      res.status(400).json({ error: 'Invalid Excel import summary payload.' });
      return;
    }

    const sc = {
      scanning: cleanInt(stageCounts.scanning ?? 0, 0, 100000) ?? 0,
      uploading: cleanInt(stageCounts.uploading ?? 0, 0, 100000) ?? 0,
      forwarded_sib: cleanInt(stageCounts.forwarded_sib ?? 0, 0, 100000) ?? 0,
      sib_investigated: cleanInt(stageCounts.sib_investigated ?? 0, 0, 100000) ?? 0,
      screening: cleanInt(stageCounts.screening ?? 0, 0, 100000) ?? 0,
      forwarded_dm: cleanInt(stageCounts.forwarded_dm ?? 0, 0, 100000) ?? 0,
    };

    const nowIso = new Date().toISOString();
    let updatedCount = 0;
    let addedCount = 0;

    const existingIndex = new Map<string, number>();
    let existingOfficerRecordsBefore = 0;
    store.caseRecords.forEach((rec, idx) => {
      if (rec.iasOfficer === iasOfficer) {
        existingOfficerRecordsBefore += 1;
        const key = String(rec.appId ?? '').trim().toLowerCase();
        if (key) existingIndex.set(key, idx);
      }
    });

    if (archiveRecords && rawRecords.length > 0) {
      const incoming = rawRecords.slice(0, 20000);
      for (const r of incoming as Record<string, unknown>[]) {
        const appId = cleanStr(r?.appId, 60);
        if (!appId) continue;
        const normKey = appId.toLowerCase();
        const incomingName = cleanStr(r?.name, 80);
        const incomingGp = cleanStr(r?.gp, 60);
        const incomingHearingDate = cleanStr(r?.hearingDate, 24);
        const incomingAttendance =
          r?.attendance === 'Attended' || r?.attendance === 'Absent' ? r.attendance : 'Unknown';
        const incomingStage = VALID_STAGES.has(r?.stage as PipelineStageKey)
          ? (r.stage as PipelineStageKey)
          : 'unassigned';
        const incomingMemo = cleanStr(r?.memoNo, 60);
        const incomingRemarks = cleanStr(r?.remarks, 120);

        const matchIdx = existingIndex.get(normKey);
        if (matchIdx !== undefined) {
          const prev = store.caseRecords[matchIdx];
          store.caseRecords[matchIdx] = {
            ...prev,
            appId: String(prev.appId || appId),
            name: incomingName || String(prev.name ?? ''),
            gp:
              incomingGp && incomingGp !== 'Unspecified'
                ? incomingGp
                : String(prev.gp ?? 'Unspecified'),
            // Preserve original hearingDate if already present
            hearingDate: String(prev.hearingDate ?? '') || incomingHearingDate,
            attendance:
              incomingAttendance !== 'Unknown'
                ? incomingAttendance
                : (prev.attendance as string) || 'Unknown',
            stage:
              incomingStage !== 'unassigned'
                ? incomingStage
                : (prev.stage as string) || 'unassigned',
            memoNo: incomingMemo || String(prev.memoNo ?? ''),
            remarks: incomingRemarks || String(prev.remarks ?? ''),
            iasOfficer,
          };
          updatedCount += 1;
        } else if (mergeMode === 'merge_append') {
          const newRec = {
            appId,
            name: incomingName,
            gp: incomingGp || 'Unspecified',
            hearingDate: incomingHearingDate,
            attendance: incomingAttendance,
            stage: incomingStage,
            memoNo: incomingMemo,
            remarks: incomingRemarks,
            iasOfficer,
          };
          const newIndex = store.caseRecords.push(newRec) - 1;
          existingIndex.set(normKey, newIndex);
          addedCount += 1;
        }
      }
    }

    const preservedCount = Math.max(0, existingOfficerRecordsBefore - updatedCount);

    const mergedStageCounts: Record<PipelineStageKey, number> = {
      scanning: 0,
      uploading: 0,
      forwarded_sib: 0,
      sib_investigated: 0,
      screening: 0,
      forwarded_dm: 0,
    };
    let totalOfficerRecords = 0;
    for (const rec of store.caseRecords) {
      if (rec.iasOfficer !== iasOfficer) continue;
      totalOfficerRecords += 1;
      const st = rec.stage as PipelineStageKey;
      if (VALID_STAGES.has(st)) {
        mergedStageCounts[st] += 1;
      }
    }

    if (syncAppliedToPipeline) {
      const effectiveScanning = Math.max(sc.scanning, mergedStageCounts.scanning);
      const effectiveUploading = Math.max(sc.uploading, mergedStageCounts.uploading);
      const effectiveSib = Math.max(sc.forwarded_sib, mergedStageCounts.forwarded_sib, effectiveUploading);
      const effectiveSibInv = Math.max(sc.sib_investigated, mergedStageCounts.sib_investigated);
      const effectiveScreening = Math.max(sc.screening, mergedStageCounts.screening);
      const effectiveDm = Math.max(sc.forwarded_dm, mergedStageCounts.forwarded_dm);

      if (iasOfficer === 'suboor') {
        store.desk.suboorScanning = Math.max(store.desk.suboorScanning, effectiveScanning);
        store.desk.suboorUploading = Math.max(store.desk.suboorUploading, effectiveUploading);
        store.desk.suboorForwardedSib = Math.max(store.desk.suboorForwardedSib, effectiveSib);
        store.desk.suboorSibInvestigated = Math.max(store.desk.suboorSibInvestigated, effectiveSibInv);
        store.desk.suboorScreening = Math.max(store.desk.suboorScreening, effectiveScreening);
        store.desk.suboorForwardedDm = Math.max(store.desk.suboorForwardedDm, effectiveDm);
      } else {
        store.desk.sakshamScanning = Math.max(store.desk.sakshamScanning, effectiveScanning);
        store.desk.sakshamUploading = Math.max(store.desk.sakshamUploading, effectiveUploading);
        store.desk.sakshamForwardedSib = Math.max(store.desk.sakshamForwardedSib, effectiveSib);
        store.desk.sakshamSibInvestigated = Math.max(store.desk.sakshamSibInvestigated, effectiveSibInv);
        store.desk.sakshamScreening = Math.max(store.desk.sakshamScreening, effectiveScreening);
        store.desk.sakshamForwardedDm = Math.max(store.desk.sakshamForwardedDm, effectiveDm);
      }
      store.desk.lastUpdatedBy = session.displayName;
      store.desk.lastUpdatedUnit = activeUnit;
      store.desk.updatedAtIso = nowIso;
    }

    const importRecord = {
      id: makeId(`imp_${iasOfficer}`),
      deskId: DESK_ID,
      iasOfficer,
      fileName,
      sheetName,
      totalRows,
      attendedCount,
      absentCount,
      mappedScanning: sc.scanning,
      mappedUploading: sc.uploading,
      mappedForwardedSib: sc.forwarded_sib,
      mappedSibInvestigated: sc.sib_investigated,
      mappedScreening: sc.screening,
      mappedForwardedDm: sc.forwarded_dm,
      syncAppliedToPipeline,
      archivedRecordCount: updatedCount + addedCount,
      updatedRecordCount: updatedCount,
      addedRecordCount: addedCount,
      preservedRecordCount: preservedCount,
      mergeMode,
      mappingSummary: cleanStr(req.body?.mappingSummary, 800),
      gpBreakdownSummary: cleanStr(req.body?.gpBreakdownSummary, 1500),
      importedByName: session.displayName,
      createdAtIso: nowIso,
    };
    store.excelImports.unshift(importRecord);
    saveStore();
    const snapshot = buildPublicSnapshot();
    broadcastSnapshot();
    res.json({
      ok: true,
      importRecord,
      summary: {
        updatedCount,
        addedCount,
        preservedCount,
        totalOfficerRecords,
      },
      snapshot,
    });
  });

  app.get('/api/desk/case-records', requireAuth, (req, res) => {
    const q = cleanStr(req.query.q, 80).toLowerCase();
    const officer = cleanStr(req.query.officer, 20);
    const stage = cleanStr(req.query.stage, 30);

    const matched = store.caseRecords.filter((rec) => {
      if (officer && officer !== 'all' && rec.iasOfficer !== officer) return false;
      if (stage && stage !== 'all' && rec.stage !== stage) return false;
      if (!q) return true;
      return (
        String(rec.appId ?? '').toLowerCase().includes(q) ||
        String(rec.name ?? '').toLowerCase().includes(q) ||
        String(rec.gp ?? '').toLowerCase().includes(q) ||
        String(rec.memoNo ?? '').toLowerCase().includes(q)
      );
    });

    res.json({
      totalArchived: store.caseRecords.length,
      matchedCount: matched.length,
      records: matched.slice(0, 120),
    });
  });

  // Admin-Only Case Record Modification (hearingDate stays locked!)
  app.patch('/api/desk/case-records', requireAuth, requireAdminOnly, (req: AuthedRequest, res) => {
    const iasOfficer = cleanStr(req.body?.iasOfficer, 20) as IasOfficerKey;
    const appId = cleanStr(req.body?.appId, 60);
    if ((iasOfficer !== 'suboor' && iasOfficer !== 'saksham') || !appId) {
      res.status(400).json({ error: 'Valid IAS officer and Application ID are required.' });
      return;
    }

    const idx = store.caseRecords.findIndex(
      (r) =>
        r.iasOfficer === iasOfficer &&
        String(r.appId ?? '').trim().toLowerCase() === appId.toLowerCase()
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Archived case record not found.' });
      return;
    }

    const prev = store.caseRecords[idx];
    const nextRec = {
      ...prev,
      name: typeof req.body?.name === 'string' ? cleanStr(req.body.name, 80) : prev.name,
      gp: typeof req.body?.gp === 'string' ? cleanStr(req.body.gp, 60) || 'Unspecified' : prev.gp,
      attendance:
        req.body?.attendance === 'Attended' ||
        req.body?.attendance === 'Absent' ||
        req.body?.attendance === 'Unknown'
          ? req.body.attendance
          : prev.attendance,
      stage:
        req.body?.stage === 'unassigned' || VALID_STAGES.has(req.body?.stage as PipelineStageKey)
          ? req.body.stage
          : prev.stage,
      memoNo: typeof req.body?.memoNo === 'string' ? cleanStr(req.body.memoNo, 60) : prev.memoNo,
      remarks:
        typeof req.body?.remarks === 'string' ? cleanStr(req.body.remarks, 120) : prev.remarks,
      // hearingDate is intentionally preserved verbatim
      hearingDate: prev.hearingDate,
      iasOfficer,
    };

    store.caseRecords[idx] = nextRec;
    saveStore();
    broadcastSnapshot();
    res.json({ ok: true, record: nextRec });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      deskId: DESK_ID,
      portalTitle: PORTAL_TITLE,
      activePortalPath: store.portalUrl.activePath,
    });
  });

  // =========================================================================
  // Canonical Portal URL Guard — Resist & Redirect All Previous / Old URLs
  // =========================================================================
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    const reqPath = req.path || '/';
    // Never intercept API routes, Vite dev module paths, or static asset files
    if (
      reqPath === '/api' ||
      reqPath.startsWith('/api/') ||
      reqPath.startsWith('/@') ||
      reqPath.startsWith('/src/') ||
      reqPath.startsWith('/node_modules/') ||
      reqPath.startsWith('/assets/') ||
      reqPath === '/favicon.ico' ||
      reqPath === '/robots.txt' ||
      reqPath === '/manifest.webmanifest'
    ) {
      next();
      return;
    }

    if (/\.[a-zA-Z0-9]{1,8}$/.test(reqPath) && !reqPath.toLowerCase().endsWith('.html')) {
      next();
      return;
    }

    const activePath = normalizePortalPath(store.portalUrl.activePath) ?? DEFAULT_PORTAL_ACTIVE_PATH;
    if (reqPath === activePath || reqPath === `${activePath}/`) {
      next();
      return;
    }

    // Resist old/previous URL (including '/' and all retired paths) and redirect to current active URL
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-CAA-Redirected', 'retired-url');
    res.redirect(302, `${activePath}/?redirected=1`);
  });

  // =========================================================================
  // Vite Dev Middleware or Static Production Build
  // =========================================================================
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `CAA Hearing Monitoring System running on http://0.0.0.0:${PORT}${store.portalUrl.activePath}/`
    );
  });
}

void startServer();
