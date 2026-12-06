import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Building2,
  Eye,
  EyeOff,
  Lock,
  UserCheck,
  X,
} from 'lucide-react';
import {
  COMBINED_BASELINE,
  DESK_ID,
  DISTRICT_NAME,
  IAS_BASELINES,
  LOGIN_ACCOUNTS,
  OFFICE_NAME,
  PORTAL_TITLE,
  SHIFTS,
  getCurrentShiftByClock,
  type LoginAccountId,
  type ShiftName,
} from '../types/caa';
import type { AuthStatusAccount, AuthStatusResponse } from '../lib/apiClient';

interface AuthGateProps {
  statusLoading: boolean;
  authStatus: AuthStatusResponse | null;
  redirectedFromOldUrl: boolean;
  onDismissRedirectBanner: () => void;
  onLogin: (input: {
    accountId: LoginAccountId;
    password?: string;
    deoName?: string;
    deoShift?: ShiftName;
  }) => Promise<void>;
}

export function AuthGate({
  statusLoading,
  authStatus,
  redirectedFromOldUrl,
  onDismissRedirectBanner,
  onLogin,
}: AuthGateProps) {
  const availableAccounts: AuthStatusAccount[] = useMemo(() => {
    if (authStatus?.accounts && authStatus.accounts.length > 0) {
      return authStatus.accounts.filter((a) => a.isActive !== false);
    }
    return LOGIN_ACCOUNTS.map((acc) => ({
      ...acc,
      passwordConfigured: false,
    }));
  }, [authStatus]);

  const [selectedAccount, setSelectedAccount] = useState<LoginAccountId>('suboor_ias');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [deoName, setDeoName] = useState('');
  const [deoShift, setDeoShift] = useState<ShiftName>(getCurrentShiftByClock());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeAccount =
    availableAccounts.find((a) => a.id === selectedAccount) ?? availableAccounts[0];

  useEffect(() => {
    if (!activeAccount) return;
    if (activeAccount.id !== selectedAccount) {
      setSelectedAccount(activeAccount.id);
    }
    if (activeAccount.accessLevel === 'deo') {
      if (activeAccount.id === 'deo') {
        setDeoName('');
      } else {
        setDeoName(activeAccount.displayName);
      }
    }
  }, [activeAccount, selectedAccount]);

  if (statusLoading && !authStatus) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-10 h-10 mx-auto rounded-lg bg-[#1E3A8A] text-white flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">{PORTAL_TITLE}</h1>
          <p className="text-sm text-slate-500">
            Connecting to {OFFICE_NAME}, {DISTRICT_NAME}...
          </p>
        </div>
      </div>
    );
  }

  const requiresPassword = Boolean(activeAccount.requiresPassword);
  const isDeoAccount = activeAccount.accessLevel === 'deo';
  const activePortalPath = authStatus?.portalUrl?.activePath ?? window.location.pathname;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          {PORTAL_TITLE}
        </span>
        <div className="hidden md:flex items-center gap-3 text-xs text-slate-500">
          <span>{OFFICE_NAME}</span>
          <span aria-hidden="true">·</span>
          <span>{DISTRICT_NAME}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-slate-700">{activePortalPath}/</span>
        </div>
        <span className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
          Direct Portal Access · Admin Protected
        </span>
      </header>

      {redirectedFromOldUrl && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 lg:px-10 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Previous portal URL is retired. You have been automatically redirected to the active
              URL: <strong className="font-mono">{activePortalPath}/</strong> — please bookmark and
              share this updated link.
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissRedirectBanner}
            aria-label="Dismiss redirect notice"
            className="text-amber-700 hover:text-amber-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Executive Overview */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 lg:p-10 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-slate-500">
                {OFFICE_NAME} · {DISTRICT_NAME} · Government of West Bengal
              </p>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                {PORTAL_TITLE}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Real-time multi-stakeholder monitoring across completed IAS hearings, 6-stage file
                movement, DEO shift scheduling and target tracking, memo-numbered dispatch lots,
                non-destructive Excel reconciliation, and multicolor Situation Reports.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-xs text-slate-500">Mohd Suboor Khan, IAS</p>
                <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-blue-700">
                  {IAS_BASELINES.suboor.attended.toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-slate-500">
                    {' '}
                    / {IAS_BASELINES.suboor.totalHeardScheduled.toLocaleString('en-IN')}
                  </span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Attended / Total Hearings</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Saksham Bhatia, IAS</p>
                <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-teal-700">
                  {IAS_BASELINES.saksham.attended.toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-slate-500">
                    {' '}
                    / {IAS_BASELINES.saksham.totalHeardScheduled.toLocaleString('en-IN')}
                  </span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Attended / Total Hearings</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Combined Baseline</p>
                <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
                  {COMBINED_BASELINE.attended.toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-slate-500">
                    {' '}
                    / {COMBINED_BASELINE.total.toLocaleString('en-IN')}
                  </span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">64.24% Overall Attendance</p>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Role-Based Access Governance (Built-in User Manual in Every Level)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600">
                <div>
                  <span className="font-semibold text-slate-900 block">
                    View Access (Sl 1–3 & 5)
                  </span>
                  IAS Officers, BDO & BDMO · Direct Entry
                </div>
                <div>
                  <span className="font-semibold text-indigo-800 block">
                    Super Admin (Sl 4 Only)
                  </span>
                  Prokash Barman · Password Protected · All Access
                </div>
                <div>
                  <span className="font-semibold text-slate-900 block">
                    DEO Entry (Sl 6)
                  </span>
                  Scanning & Uploading (+Auto SIB)
                </div>
              </div>
            </div>
          </div>

          {/* Right Direct Access / Admin Sign-In Panel */}
          <div className="lg:col-span-5 bg-[#0F172A] text-white rounded-xl p-8 flex flex-col justify-between space-y-6">
            <form
              className="space-y-5 flex-1 flex flex-col justify-between"
              onSubmit={async (e) => {
                e.preventDefault();
                setErrorMsg(null);

                if (isDeoAccount && deoName.trim().length < 2) {
                  setErrorMsg('Please enter your DEO name to continue.');
                  return;
                }

                if (requiresPassword && password.length === 0) {
                  setErrorMsg(`Enter password for ${activeAccount.displayName}.`);
                  return;
                }

                setSubmitting(true);
                try {
                  await onLogin({
                    accountId: activeAccount.id,
                    ...(requiresPassword ? { password } : {}),
                    ...(isDeoAccount ? { deoName: deoName.trim(), deoShift } : {}),
                  });
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    {requiresPassword ? (
                      <Lock className="w-5 h-5 text-white" />
                    ) : (
                      <UserCheck className="w-5 h-5 text-emerald-300" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight">Official Portal Access</h2>
                    <p className="text-xs text-slate-400">
                      {requiresPassword
                        ? `Password required for ${activeAccount.displayName}`
                        : 'Select your profile to enter directly — no password needed'}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Select Profile ({availableAccounts.length} Active Accounts)
                  </label>
                  <select
                    value={activeAccount.id}
                    onChange={(e) => {
                      setSelectedAccount(e.target.value as LoginAccountId);
                      setPassword('');
                      setErrorMsg(null);
                    }}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-900 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-blue-400"
                  >
                    {availableAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label}
                        {acc.requiresPassword ? ' (Password Protected)' : ''}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {activeAccount.accessDescription}
                  </p>
                </div>

                {isDeoAccount && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        DEO Full Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={deoName}
                        onChange={(e) => setDeoName(e.target.value)}
                        placeholder="Enter DEO Name"
                        className="w-full px-3 py-2 text-sm bg-slate-900 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-blue-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Duty Shift
                      </label>
                      <select
                        value={deoShift}
                        onChange={(e) => setDeoShift(e.target.value as ShiftName)}
                        className="w-full px-3 py-2 text-sm bg-slate-900 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-blue-400"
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

                {requiresPassword ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Password ({activeAccount.displayName})
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={`Enter password for ${activeAccount.displayName}`}
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-900 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-blue-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-emerald-300 block mb-0.5">
                      Direct Access Enabled
                    </span>
                    No password is required for <strong>{activeAccount.displayName}</strong>. Click
                    below to open your monitoring workspace and level User Manual immediately.
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-950/70 border border-red-800 text-xs text-red-200">
                    {errorMsg}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-white text-slate-900 font-semibold text-sm hover:bg-slate-100 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <UserCheck className="w-4 h-4" />
                {submitting
                  ? 'Opening Portal...'
                  : `Enter Portal as ${activeAccount.displayName}`}
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="px-6 lg:px-10 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <span>
          {PORTAL_TITLE} · {OFFICE_NAME}, {DISTRICT_NAME}
        </span>
        <span>
          Direct Multi-Stakeholder Access · Admin Scrypt Protection · Desk ID: {DESK_ID}
        </span>
      </footer>
    </div>
  );
}
