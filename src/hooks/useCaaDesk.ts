import { useCallback, useEffect, useState } from 'react';
import {
  DESK_ID,
  DISTRICT_NAME,
  IAS_BASELINES,
  OFFICE_NAME,
  PORTAL_TITLE,
  getCurrentShiftByClock,
  getTodayIsoDate,
  type AuthSession,
  type DeoSchedule,
  type DeskSnapshotPayload,
  type DeskState,
  type DispatchLot,
  type ExcelImportRecord,
  type LoginAccountId,
  type PortalUrlConfig,
  type ShiftHandover,
  type ShiftLog,
  type ShiftName,
  type StakeholderUnit,
} from '../types/caa';
import { apiClient, type AuthStatusResponse } from '../lib/apiClient';

function defaultDesk(): DeskState {
  return {
    deskId: DESK_ID,
    officeName: OFFICE_NAME,
    district: DISTRICT_NAME,
    portalTitle: PORTAL_TITLE,
    reportDate: getTodayIsoDate(),
    activeShift: getCurrentShiftByClock(),
    suboorBaselineTotal: IAS_BASELINES.suboor.totalHeardScheduled,
    suboorBaselineAttended: IAS_BASELINES.suboor.attended,
    sakshamBaselineTotal: IAS_BASELINES.saksham.totalHeardScheduled,
    sakshamBaselineAttended: IAS_BASELINES.saksham.attended,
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
  };
}

export interface CaaDeskContextData {
  statusLoading: boolean;
  authStatus: AuthStatusResponse | null;
  token: string | null;
  session: AuthSession | null;
  isAdmin: boolean;
  isFullAccess: boolean;
  isDeo: boolean;
  isViewOnly: boolean;
  activeUnit: StakeholderUnit;
  setActiveUnit: (unit: StakeholderUnit) => void;
  desk: DeskState;
  deskLoaded: boolean;
  dispatchLots: DispatchLot[];
  shiftLogs: ShiftLog[];
  handovers: ShiftHandover[];
  deoSchedules: DeoSchedule[];
  excelImports: ExcelImportRecord[];
  archivedRecordTotal: number;
  portalUrl: PortalUrlConfig | null;
  redirectedFromOldUrl: boolean;
  dismissRedirectBanner: () => void;
  refreshAuthStatus: () => Promise<void>;
  refreshDeskState: () => Promise<void>;
  applyPortalUrlUpdate: (next: PortalUrlConfig) => void;
  loginWithAccount: (input: {
    accountId: LoginAccountId;
    password?: string;
    deoName?: string;
    deoShift?: ShiftName;
  }) => Promise<void>;
  logout: () => void;
}

export function useCaaDesk(): CaaDeskContextData {
  const [statusLoading, setStatusLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);

  // Security: Bearer session token is kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeUnit, setActiveUnit] = useState<StakeholderUnit>('BDO Desk');

  const [desk, setDesk] = useState<DeskState>(() => defaultDesk());
  const [deskLoaded, setDeskLoaded] = useState(false);
  const [dispatchLots, setDispatchLots] = useState<DispatchLot[]>([]);
  const [shiftLogs, setShiftLogs] = useState<ShiftLog[]>([]);
  const [handovers, setHandovers] = useState<ShiftHandover[]>([]);
  const [deoSchedules, setDeoSchedules] = useState<DeoSchedule[]>([]);
  const [excelImports, setExcelImports] = useState<ExcelImportRecord[]>([]);
  const [archivedRecordTotal, setArchivedRecordTotal] = useState(0);
  const [portalUrl, setPortalUrl] = useState<PortalUrlConfig | null>(null);
  const [redirectedFromOldUrl, setRedirectedFromOldUrl] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('redirected') === '1';
    } catch {
      return false;
    }
  });

  const enforceCanonicalPortalUrl = useCallback((cfg: PortalUrlConfig | undefined | null) => {
    if (!cfg || !cfg.activePath || !/^\/[a-z0-9][a-z0-9-]{2,39}$/.test(cfg.activePath)) return;
    setPortalUrl(cfg);
    try {
      const currentPath = window.location.pathname;
      const expectedBase = cfg.activePath;
      const expectedSlash = `${expectedBase}/`;
      if (currentPath !== expectedBase && currentPath !== expectedSlash) {
        window.location.replace(`${expectedSlash}?redirected=1`);
        return;
      }
      if (window.location.search.includes('redirected=1')) {
        window.history.replaceState({}, '', expectedSlash);
      }
    } catch {
      // Ignore history/location errors in restricted environments
    }
  }, []);

  const applySnapshot = useCallback(
    (snap: DeskSnapshotPayload) => {
      setDesk(snap.desk);
      setDispatchLots(snap.dispatchLots);
      setShiftLogs(snap.shiftLogs);
      setHandovers(snap.handovers);
      setDeoSchedules(snap.deoSchedules);
      setExcelImports(snap.excelImports);
      setArchivedRecordTotal(snap.archivedRecordTotal);
      setDeskLoaded(true);
      if (snap.portalUrl) {
        enforceCanonicalPortalUrl(snap.portalUrl);
      }
    },
    [enforceCanonicalPortalUrl]
  );

  const refreshAuthStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const data = await apiClient.getAuthStatus();
      setAuthStatus(data);
      if (data.portalUrl) {
        enforceCanonicalPortalUrl(data.portalUrl);
      }
    } finally {
      setStatusLoading(false);
    }
  }, [enforceCanonicalPortalUrl]);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const refreshDeskState = useCallback(async () => {
    if (!token) return;
    const snap = await apiClient.getDeskState(token);
    applySnapshot(snap);
  }, [token, applySnapshot]);

  // Real-Time Server-Sent Events stream + proxy-proof periodic polling fallback
  useEffect(() => {
    if (!token) {
      setDeskLoaded(false);
      return;
    }

    const controller = new AbortController();
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    const pullLatest = async () => {
      if (!active || !token) return;
      try {
        const snap = await apiClient.getDeskState(token);
        if (active) applySnapshot(snap);
      } catch {
        // Ignore transient network errors
      }
    };

    void pullLatest();

    async function connectStream() {
      try {
        const res = await fetch('/api/desk/stream', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          if (res.status === 401 && active) {
            setToken(null);
            setSession(null);
            return;
          }
          throw new Error(`Stream status ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (active) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const dataLine = frame
              .split('\n')
              .find((line) => line.startsWith('data: '));
            if (dataLine) {
              try {
                const parsed = JSON.parse(dataLine.slice(6)) as DeskSnapshotPayload;
                applySnapshot(parsed);
              } catch {
                // Ignore malformed keepalive frames
              }
            }
          }
        }
      } catch {
        if (active && token) {
          void pullLatest();
          reconnectTimer = setTimeout(() => {
            if (active) void connectStream();
          }, 4000);
        }
      }
    }

    void connectStream();

    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullLatest();
      }
    }, 8000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullLatest();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      controller.abort();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [token, applySnapshot]);

  const loginWithAccount = useCallback(
    async (input: {
      accountId: LoginAccountId;
      password?: string;
      deoName?: string;
      deoShift?: ShiftName;
    }) => {
      const res = await apiClient.login(input);
      setToken(res.token);
      setSession(res.session);
      setActiveUnit(res.session.unit);
    },
    []
  );

  const logout = useCallback(() => {
    setToken(null);
    setSession(null);
    setDeskLoaded(false);
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const dismissRedirectBanner = useCallback(() => {
    setRedirectedFromOldUrl(false);
  }, []);

  const isAdmin =
    session?.accountId === 'prokash_admin' && session?.accessLevel === 'admin';
  const isFullAccess = isAdmin || session?.accessLevel === 'full';

  return {
    statusLoading,
    authStatus,
    token,
    session,
    isAdmin,
    isFullAccess,
    isDeo: session?.accessLevel === 'deo',
    isViewOnly: session?.accessLevel === 'view',
    activeUnit,
    setActiveUnit,
    desk,
    deskLoaded,
    dispatchLots,
    shiftLogs,
    handovers,
    deoSchedules,
    excelImports,
    archivedRecordTotal,
    portalUrl,
    redirectedFromOldUrl,
    dismissRedirectBanner,
    refreshAuthStatus,
    refreshDeskState,
    applyPortalUrlUpdate: enforceCanonicalPortalUrl,
    loginWithAccount,
    logout,
  };
}
