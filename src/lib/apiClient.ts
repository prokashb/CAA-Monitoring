import type {
  AccessLevel,
  AccountPasswordStatus,
  AuthSession,
  DeoDutyType,
  DeoSchedule,
  DeoScheduleStatus,
  DeskPipelineFields,
  DeskSnapshotPayload,
  DispatchLotStatus,
  ExcelMergeMode,
  IasOfficerKey,
  LoginAccountId,
  LotOfficerKey,
  MappedCaseRecord,
  PipelineStageKey,
  PortalUrlConfig,
  ShiftName,
  StakeholderUnit,
} from '../types/caa';

export interface AuthStatusAccount {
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
  passwordConfigured: boolean;
}

export interface AuthStatusResponse {
  adminConfigured: boolean;
  envAdminSet: boolean;
  portalUrl: PortalUrlConfig;
  accounts: AuthStatusAccount[];
}

async function requestJson<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof payload?.error === 'string' ? payload.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return payload as T;
}

export const apiClient = {
  getAuthStatus: () => requestJson<AuthStatusResponse>('/api/auth/status'),

  getPortalUrl: () => requestJson<{ portalUrl: PortalUrlConfig }>('/api/portal/url'),

  resetPortalUrl: (token: string, customSlug?: string) =>
    requestJson<{ ok: boolean; portalUrl: PortalUrlConfig }>('/api/portal/url/reset', {
      method: 'POST',
      token,
      body: customSlug ? { customSlug } : {},
    }),

  login: (input: {
    accountId: LoginAccountId;
    password?: string;
    deoName?: string;
    deoShift?: ShiftName;
  }) =>
    requestJson<{ token: string; session: AuthSession }>('/api/auth/login', {
      method: 'POST',
      body: input,
    }),

  getAccounts: (token: string) =>
    requestJson<{ accounts: AccountPasswordStatus[] }>('/api/auth/accounts', { token }),

  createUser: (
    token: string,
    input: {
      displayName: string;
      roleTitle: string;
      accessLevel: Exclude<AccessLevel, 'admin'>;
      defaultUnit: StakeholderUnit;
      requiresPassword?: boolean;
      password?: string;
      contactPhone?: string;
      contactEmail?: string;
      notes?: string;
    }
  ) =>
    requestJson<{ ok: boolean; account: AccountPasswordStatus }>('/api/auth/users', {
      method: 'POST',
      token,
      body: input,
    }),

  updateUser: (
    token: string,
    id: string,
    input: {
      displayName?: string;
      roleTitle?: string;
      accessLevel?: AccessLevel;
      defaultUnit?: StakeholderUnit;
      isActive?: boolean;
      requiresPassword?: boolean;
      password?: string;
      contactPhone?: string;
      contactEmail?: string;
      notes?: string;
    }
  ) =>
    requestJson<{ ok: boolean; account: AccountPasswordStatus }>(
      `/api/auth/users/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        token,
        body: input,
      }
    ),

  setAccountPassword: (token: string, accountId: LoginAccountId, password: string) =>
    requestJson<{ ok: boolean; accountId: LoginAccountId; updatedAtIso: string }>(
      '/api/auth/set-password',
      {
        method: 'POST',
        token,
        body: { accountId, password },
      }
    ),

  getDeskState: (token: string) => requestJson<DeskSnapshotPayload>('/api/desk/state', { token }),

  submitDeoEntry: (
    token: string,
    input: {
      logDate: string;
      iasOfficer: IasOfficerKey;
      stage: 'scanning' | 'uploading';
      filesProcessed: number;
      memoRef?: string;
      remarks?: string;
      deoName?: string;
      shift?: ShiftName;
    }
  ) =>
    requestJson<{ ok: boolean; autoForwardedSib: boolean; snapshot?: DeskSnapshotPayload }>(
      '/api/desk/deo-entry',
      {
        method: 'POST',
        token,
        body: input,
      }
    ),

  createShiftLog: (
    token: string,
    input: {
      logDate: string;
      shift: ShiftName;
      iasOfficer: IasOfficerKey;
      stage: PipelineStageKey;
      filesProcessed: number;
      unit: StakeholderUnit;
      memoRef: string;
      remarks: string;
      autoSyncSib?: boolean;
    }
  ) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>('/api/desk/shift-logs', {
      method: 'POST',
      token,
      body: input,
    }),

  updateShiftLog: (
    token: string,
    id: string,
    input: {
      shift?: ShiftName;
      iasOfficer?: IasOfficerKey;
      stage?: PipelineStageKey;
      filesProcessed?: number;
      unit?: StakeholderUnit;
      deoName?: string;
      memoRef?: string;
      remarks?: string;
    }
  ) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>(
      `/api/desk/shift-logs/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        token,
        body: input,
      }
    ),

  reconcilePipeline: (
    token: string,
    input: {
      unit: StakeholderUnit;
      activeShift: ShiftName;
      counts: DeskPipelineFields;
      baselines?: {
        suboorBaselineTotal: number;
        suboorBaselineAttended: number;
        sakshamBaselineTotal: number;
        sakshamBaselineAttended: number;
      };
    }
  ) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>('/api/desk/pipeline', {
      method: 'PUT',
      token,
      body: input,
    }),

  createDeoSchedule: (
    token: string,
    input: {
      scheduleDate: string;
      deoName: string;
      shift: ShiftName;
      duties: DeoDutyType[];
      iasOfficer: LotOfficerKey;
      assignedFiles: number;
      assignedScanning: number;
      assignedUploading: number;
      assignedForwarding: number;
      workstation: string;
      remarks: string;
    }
  ) =>
    requestJson<{ ok: boolean; schedule: DeoSchedule; snapshot?: DeskSnapshotPayload }>(
      '/api/desk/deo-schedules',
      {
        method: 'POST',
        token,
        body: input,
      }
    ),

  updateDeoSchedule: (
    token: string,
    id: string,
    input: {
      deoName?: string;
      shift?: ShiftName;
      iasOfficer?: LotOfficerKey;
      workstation?: string;
      status?: DeoScheduleStatus;
      assignedFiles?: number;
      completedFiles?: number;
      assignedScanning?: number;
      assignedUploading?: number;
      assignedForwarding?: number;
      scannedFiles?: number;
      uploadedFiles?: number;
      forwardedFiles?: number;
      duties?: DeoDutyType[];
      remarks?: string;
    }
  ) =>
    requestJson<{ ok: boolean; schedule: DeoSchedule; snapshot?: DeskSnapshotPayload }>(
      `/api/desk/deo-schedules/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        token,
        body: input,
      }
    ),

  createDispatchLot: (
    token: string,
    input: {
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
    }
  ) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>('/api/desk/dispatch-lots', {
      method: 'POST',
      token,
      body: input,
    }),

  transitionDispatchLot: (
    token: string,
    id: string,
    status: DispatchLotStatus,
    remarks?: string
  ) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>(
      `/api/desk/dispatch-lots/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        token,
        body: { status, remarks },
      }
    ),

  updateDispatchLot: (
    token: string,
    id: string,
    input: {
      memoNumber?: string;
      iasOfficer?: LotOfficerKey;
      fromStage?: PipelineStageKey;
      toStage?: PipelineStageKey;
      fileCount?: number;
      sendingUnit?: StakeholderUnit;
      receivingUnit?: StakeholderUnit;
      messengerName?: string;
      status?: DispatchLotStatus;
      remarks?: string;
    }
  ) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>(
      `/api/desk/dispatch-lots/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        token,
        body: input,
      }
    ),

  createHandover: (
    token: string,
    input: {
      handoverDate: string;
      outgoingShift: ShiftName;
      incomingShift: ShiftName;
      unit: StakeholderUnit;
      summaryNotes: string;
      bottlenecks: string;
      pendingPriorityCount: number;
      pendingMemoRefs: string;
      nextShiftActions: string;
    }
  ) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>('/api/desk/handovers', {
      method: 'POST',
      token,
      body: input,
    }),

  updateHandover: (
    token: string,
    id: string,
    input: {
      outgoingShift?: ShiftName;
      incomingShift?: ShiftName;
      unit?: StakeholderUnit;
      summaryNotes?: string;
      bottlenecks?: string;
      pendingPriorityCount?: number;
      pendingMemoRefs?: string;
      nextShiftActions?: string;
      status?: 'pending' | 'acknowledged';
    }
  ) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>(
      `/api/desk/handovers/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        token,
        body: input,
      }
    ),

  acknowledgeHandover: (token: string, id: string) =>
    requestJson<{ ok: boolean; snapshot?: DeskSnapshotPayload }>(
      `/api/desk/handovers/${encodeURIComponent(id)}/acknowledge`,
      {
        method: 'PATCH',
        token,
      }
    ),

  commitExcelImport: (
    token: string,
    input: {
      iasOfficer: IasOfficerKey;
      fileName: string;
      sheetName: string;
      totalRows: number;
      attendedCount: number;
      absentCount: number;
      stageCounts: Record<PipelineStageKey, number>;
      mappingSummary: string;
      gpBreakdownSummary: string;
      syncAppliedToPipeline: boolean;
      archiveRecords: boolean;
      mergeMode: ExcelMergeMode;
      activeUnit: StakeholderUnit;
      records: MappedCaseRecord[];
    }
  ) =>
    requestJson<{
      ok: boolean;
      summary: {
        updatedCount: number;
        addedCount: number;
        preservedCount: number;
        totalOfficerRecords: number;
      };
      snapshot?: DeskSnapshotPayload;
    }>('/api/desk/excel-imports', {
      method: 'POST',
      token,
      body: input,
    }),

  searchCaseRecords: (
    token: string,
    params: { q: string; officer: string; stage: string }
  ) => {
    const qs = new URLSearchParams(params).toString();
    return requestJson<{
      totalArchived: number;
      matchedCount: number;
      records: (MappedCaseRecord & { iasOfficer: IasOfficerKey })[];
    }>(`/api/desk/case-records?${qs}`, { token });
  },

  updateCaseRecord: (
    token: string,
    input: {
      iasOfficer: IasOfficerKey;
      appId: string;
      name?: string;
      gp?: string;
      attendance?: 'Attended' | 'Absent' | 'Unknown';
      stage?: PipelineStageKey | 'unassigned';
      memoNo?: string;
      remarks?: string;
    }
  ) =>
    requestJson<{ ok: boolean; record: MappedCaseRecord & { iasOfficer: IasOfficerKey } }>(
      '/api/desk/case-records',
      {
        method: 'PATCH',
        token,
        body: input,
      }
    ),
};
