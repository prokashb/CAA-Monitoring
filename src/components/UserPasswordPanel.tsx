import React, { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  STAKEHOLDER_UNITS,
  UNIT_DESCRIPTIONS,
  type AccessLevel,
  type AccountPasswordStatus,
  type LoginAccountId,
  type PortalUrlConfig,
  type StakeholderUnit,
} from '../types/caa';
import { apiClient } from '../lib/apiClient';

interface UserPasswordPanelProps {
  token: string;
  currentAccountId: LoginAccountId;
  activeUnit: StakeholderUnit;
  setActiveUnit: (unit: StakeholderUnit) => void;
  portalUrl: PortalUrlConfig | null;
  onPortalUrlChanged: (next: PortalUrlConfig) => void;
  onUsersChanged: () => void;
}

const ACCESS_LABEL: Record<AccessLevel, { text: string; tone: string }> = {
  admin: { text: 'Super Admin · All Accessibility', tone: 'text-indigo-800' },
  full: { text: 'Operational Editor · Data Entry', tone: 'text-blue-700' },
  view: { text: 'View Only · Reports & Charts', tone: 'text-slate-700' },
  deo: { text: 'DEO Entry · Scan & Upload', tone: 'text-teal-700' },
};

export function UserPasswordPanel({
  token,
  currentAccountId,
  activeUnit,
  setActiveUnit,
  portalUrl,
  onPortalUrlChanged,
  onUsersChanged,
}: UserPasswordPanelProps) {
  const [accounts, setAccounts] = useState<AccountPasswordStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Portal URL Reset Control State
  const [customUrlSlug, setCustomUrlSlug] = useState('');
  const [resettingUrl, setResettingUrl] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Create New User Form State
  const [newName, setNewName] = useState('');
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const [newAccessLevel, setNewAccessLevel] = useState<'view' | 'full' | 'deo'>('view');
  const [newDefaultUnit, setNewDefaultUnit] = useState<StakeholderUnit>('BDO Desk');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newRequirePass, setNewRequirePass] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);

  // Modify User Profile & Access Editor State
  const [editingAccount, setEditingAccount] = useState<AccountPasswordStatus | null>(null);
  const [editName, setEditName] = useState('');
  const [editRoleTitle, setEditRoleTitle] = useState('');
  const [editAccessLevel, setEditAccessLevel] = useState<AccessLevel>('view');
  const [editDefaultUnit, setEditDefaultUnit] = useState<StakeholderUnit>('BDO Desk');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editRequiresPassword, setEditRequiresPassword] = useState(false);
  const [editPassword, setEditPassword] = useState('');
  const [showEditPass, setShowEditPass] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const isProkashSession = currentAccountId === 'prokash_admin';
  const activeFullUrl =
    typeof window !== 'undefined' && portalUrl?.activePath
      ? `${window.location.origin}${portalUrl.activePath}/`
      : '';

  const handleCopyActiveUrl = async () => {
    if (!activeFullUrl) return;
    try {
      await navigator.clipboard.writeText(activeFullUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      setFeedback({ type: 'err', msg: 'Copy failed — please copy the active URL manually.' });
    }
  };

  const handleResetPortalUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setResettingUrl(true);
    try {
      const res = await apiClient.resetPortalUrl(token, customUrlSlug.trim() || undefined);
      setCustomUrlSlug('');
      setFeedback({
        type: 'ok',
        msg: `Portal URL permanently reset to ${res.portalUrl.activePath}/. All previous URLs now automatically redirect here.`,
      });
      onPortalUrlChanged(res.portalUrl);
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to reset portal URL.',
      });
    } finally {
      setResettingUrl(false);
    }
  };

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const res = await apiClient.getAccounts(token);
      setAccounts(res.accounts);
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to load portal accounts.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const openEditor = (acc: AccountPasswordStatus) => {
    setEditingAccount(acc);
    setEditName(acc.displayName);
    setEditRoleTitle(acc.roleTitle);
    setEditAccessLevel(acc.accessLevel);
    setEditDefaultUnit(acc.defaultUnit);
    setEditPhone(acc.contactPhone || '');
    setEditEmail(acc.contactEmail || '');
    setEditNotes(acc.notes || '');
    setEditIsActive(acc.isActive);
    setEditRequiresPassword(acc.requiresPassword);
    setEditPassword('');
    setShowEditPass(false);
    setFeedback(null);
  };

  const closeEditor = () => {
    setEditingAccount(null);
    setEditPassword('');
    setShowEditPass(false);
  };

  const handleSaveUserChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    setFeedback(null);

    if (editName.trim().length < 2) {
      setFeedback({ type: 'err', msg: 'Full name must be at least 2 characters.' });
      return;
    }
    if (editRoleTitle.trim().length < 2) {
      setFeedback({ type: 'err', msg: 'Designation / role title must be at least 2 characters.' });
      return;
    }

    const isAdminRow = editingAccount.id === 'prokash_admin';
    if (!isAdminRow && editRequiresPassword && !editingAccount.passwordConfigured && editPassword.length < 4) {
      setFeedback({
        type: 'err',
        msg: 'Enter a password (min 4 characters) when enabling password protection for this user.',
      });
      return;
    }
    if (editPassword.length > 0 && editPassword.length < 4) {
      setFeedback({
        type: 'err',
        msg: 'New password must be at least 4 characters.',
      });
      return;
    }

    setSavingEdit(true);
    try {
      const payload: {
        displayName: string;
        roleTitle: string;
        accessLevel?: 'view' | 'full' | 'deo';
        defaultUnit: StakeholderUnit;
        contactPhone: string;
        contactEmail: string;
        notes: string;
        isActive?: boolean;
        requiresPassword?: boolean;
        password?: string;
      } = {
        displayName: editName.trim(),
        roleTitle: editRoleTitle.trim(),
        defaultUnit: editDefaultUnit,
        contactPhone: editPhone.trim(),
        contactEmail: editEmail.trim(),
        notes: editNotes.trim(),
      };

      if (!isAdminRow) {
        payload.accessLevel =
          editAccessLevel === 'admin' ? 'full' : (editAccessLevel as 'view' | 'full' | 'deo');
        payload.isActive = editIsActive;
        payload.requiresPassword = editRequiresPassword;
      }

      if (editPassword.length >= 4 && !(isAdminRow && editingAccount.envManaged)) {
        payload.password = editPassword;
      }

      const res = await apiClient.updateUser(token, editingAccount.id, payload);
      await fetchAccounts();
      onUsersChanged();
      closeEditor();
      setFeedback({
        type: 'ok',
        msg: `Saved updated profile and access permissions for "${res.account.label}". Changes apply immediately across the portal.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to save user changes.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newName.trim().length < 2) {
      setFeedback({ type: 'err', msg: 'Enter the full name of the new user (min 2 characters).' });
      return;
    }
    if (newRoleTitle.trim().length < 2) {
      setFeedback({ type: 'err', msg: 'Enter a designation or role title for the new user.' });
      return;
    }
    if (newRequirePass && newPassword.length < 4) {
      setFeedback({
        type: 'err',
        msg: 'Enter a password of at least 4 characters when password protection is enabled.',
      });
      return;
    }
    setCreatingUser(true);
    try {
      const res = await apiClient.createUser(token, {
        displayName: newName.trim(),
        roleTitle: newRoleTitle.trim(),
        accessLevel: newAccessLevel,
        defaultUnit: newDefaultUnit,
        contactPhone: newPhone.trim(),
        contactEmail: newEmail.trim(),
        notes: newNotes.trim(),
        requiresPassword: newRequirePass,
        ...(newRequirePass ? { password: newPassword } : {}),
      });
      setNewName('');
      setNewRoleTitle('');
      setNewAccessLevel('view');
      setNewDefaultUnit('BDO Desk');
      setNewPhone('');
      setNewEmail('');
      setNewNotes('');
      setNewRequirePass(false);
      setNewPassword('');
      setShowNewPass(false);
      await fetchAccounts();
      onUsersChanged();
      setFeedback({
        type: 'ok',
        msg: `Created user "${res.account.label}"${
          newRequirePass ? ' with password protection' : ' with direct passwordless access'
        }. They now appear in the login dropdown immediately.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to create user.',
      });
    } finally {
      setCreatingUser(false);
    }
  };

  if (!isProkashSession) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900">Admin Access Required</h2>
        <p className="text-xs text-slate-500">
          User access and account information can only be viewed or modified by{' '}
          <strong>4. Prokash Barman, Admin</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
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

      {/* Modify User Profile & Access Level Panel (Visible when editing any user) */}
      {editingAccount && (
        <div className="bg-white border-2 border-[#1E3A8A] rounded-xl p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <Pencil className="w-4 h-4 text-[#1E3A8A]" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Modify User Access & Profile — {editingAccount.label}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update full name, designation, access permissions, reporting unit, contact info,
                  active status, or password policy. Historical records remain permanently preserved.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeEditor}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>

          <form onSubmit={handleSaveUserChanges} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Designation / Role Title
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={editRoleTitle}
                  onChange={(e) => setEditRoleTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Access Level
                </label>
                {editingAccount.id === 'prokash_admin' ? (
                  <input
                    type="text"
                    disabled
                    value="Super Admin · All Accessibility (Locked)"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 text-slate-600 font-medium"
                  />
                ) : (
                  <select
                    value={editAccessLevel}
                    onChange={(e) => setEditAccessLevel(e.target.value as AccessLevel)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1E3A8A]"
                  >
                    <option value="view">View Only · Reports & Charts</option>
                    <option value="full">Operational Editor · Data Entry</option>
                    <option value="deo">DEO Entry · Scan & Upload</option>
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Default Stakeholder Unit
                </label>
                <select
                  value={editDefaultUnit}
                  onChange={(e) => setEditDefaultUnit(e.target.value as StakeholderUnit)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1E3A8A]"
                >
                  {STAKEHOLDER_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Contact Phone (Optional)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="e.g. +91 98XXXXXXXX"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Official Email (Optional)
                </label>
                <input
                  type="email"
                  maxLength={100}
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="e.g. officer@wb.gov.in"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Office / Administrative Notes
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="e.g. Ranaghat-I BDO CAA Cell"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
              {/* Account Status & Password Policy */}
              <div className="space-y-2.5">
                {editingAccount.id !== 'prokash_admin' ? (
                  <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsActive}
                      onChange={(e) => setEditIsActive(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Account Active (Visible in Login Dropdown)
                  </label>
                ) : (
                  <p className="text-xs font-medium text-indigo-800">
                    Super Admin account is permanently active and cannot be deactivated.
                  </p>
                )}

                {editingAccount.id !== 'prokash_admin' ? (
                  <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editRequiresPassword}
                      onChange={(e) => {
                        setEditRequiresPassword(e.target.checked);
                        if (!e.target.checked) setEditPassword('');
                      }}
                      className="rounded border-slate-300"
                    />
                    Require Password on Sign-In (uncheck for direct passwordless login)
                  </label>
                ) : (
                  <p className="text-xs text-slate-600">
                    Password protection is permanently enforced for 4. Prokash Barman, Admin.
                  </p>
                )}
              </div>

              {/* Password Entry Box */}
              <div>
                {editingAccount.id === 'prokash_admin' && editingAccount.envManaged ? (
                  <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    Admin password is managed via server environment secret (<code>CAA_ADMIN_PASSWORD</code>).
                    All other profile fields above can still be modified freely.
                  </div>
                ) : editRequiresPassword || editingAccount.id === 'prokash_admin' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {editingAccount.passwordConfigured
                        ? 'Set New Password (leave blank to keep current password)'
                        : 'Set Initial Password (min 4 characters)'}
                    </label>
                    <div className="relative">
                      <input
                        type={showEditPass ? 'text' : 'password'}
                        minLength={4}
                        maxLength={128}
                        value={editPassword}
                        onChange={(e) => setEditPassword(e.target.value)}
                        placeholder={
                          editingAccount.passwordConfigured
                            ? 'Leave blank to keep existing password'
                            : 'Enter new password...'
                        }
                        className="w-full pl-3 pr-9 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditPass((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showEditPass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-200 rounded-lg p-3">
                    Direct passwordless access is active for this user.
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeEditor}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {savingEdit ? 'Saving Changes...' : 'Save User Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New User Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-4 h-4 text-[#1E3A8A]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">Create New User Profile</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Admin-exclusive user provisioning. Add officers, editors, or named DEOs directly to
                the portal login dropdown with full profile metadata.
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500">
            Users are never deleted so historical logs remain intact
          </span>
        </div>

        <form onSubmit={handleCreateUser} className="space-y-4 pt-1">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Anirban Sen"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Designation / Role Title
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={newRoleTitle}
                onChange={(e) => setNewRoleTitle(e.target.value)}
                placeholder="e.g. SIB Inspector / Screening Officer"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Access Level</label>
              <select
                value={newAccessLevel}
                onChange={(e) => setNewAccessLevel(e.target.value as 'view' | 'full' | 'deo')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1E3A8A]"
              >
                <option value="view">View Only · Reports & Charts</option>
                <option value="full">Operational Editor · Data Entry</option>
                <option value="deo">DEO Entry · Scan & Upload</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Stakeholder Unit
              </label>
              <select
                value={newDefaultUnit}
                onChange={(e) => setNewDefaultUnit(e.target.value as StakeholderUnit)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1E3A8A]"
              >
                {STAKEHOLDER_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Contact Phone (Optional)
              </label>
              <input
                type="text"
                maxLength={40}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="e.g. +91 98XXXXXXXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Official Email (Optional)
              </label>
              <input
                type="email"
                maxLength={100}
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="e.g. name@wb.gov.in"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Notes (Optional)
              </label>
              <input
                type="text"
                maxLength={240}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Posting or shift details"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRequirePass}
                  onChange={(e) => {
                    setNewRequirePass(e.target.checked);
                    if (!e.target.checked) setNewPassword('');
                  }}
                  className="rounded border-slate-300"
                />
                Require Password for This User
              </label>
              {newRequirePass && (
                <div className="relative w-64">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    minLength={4}
                    maxLength={128}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Initial password (min 4 chars)"
                    className="w-full pl-3 pr-9 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((v) => !v)}
                    aria-label="Toggle new user password visibility"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showNewPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={creatingUser}
              className="py-2 px-5 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              {creatingUser ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </div>

      {/* All Registered Users & Full Admin Modification Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-[#1E3A8A]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Registered Portal Accounts ({accounts.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Only <strong>4. Prokash Barman, Admin</strong> holds Super Admin accessibility and
                can modify user access levels, profiles, and credentials for any account.
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            Admin-Only Governance · Scrypt Protected
          </span>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Loading registered portal profiles...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 font-medium">
                  <th className="text-left py-3 px-6">Login Profile & Contact</th>
                  <th className="text-left py-3 px-4">Access Level & Unit</th>
                  <th className="text-left py-3 px-4">Login Policy & Status</th>
                  <th className="text-right py-3 px-6">Admin Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {accounts.map((acc) => {
                  const accessMeta = ACCESS_LABEL[acc.accessLevel] ?? ACCESS_LABEL.view;
                  const isEditingThis = editingAccount?.id === acc.id;
                  return (
                    <tr
                      key={acc.id}
                      className={`hover:bg-slate-50/50 ${!acc.isActive ? 'opacity-60' : ''} ${
                        isEditingThis ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-900">{acc.label}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {acc.roleTitle} · {acc.isBuiltIn ? 'Built-in Account' : 'Created User'}
                        </div>
                        {(acc.contactPhone || acc.contactEmail || acc.notes) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 mt-1">
                            {acc.contactPhone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {acc.contactPhone}
                              </span>
                            )}
                            {acc.contactEmail && (
                              <span className="inline-flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                {acc.contactEmail}
                              </span>
                            )}
                            {acc.notes && <span className="text-slate-400">· {acc.notes}</span>}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs">
                        <div className={`font-semibold ${accessMeta.tone}`}>{accessMeta.text}</div>
                        <div className="text-slate-500 mt-0.5">{acc.defaultUnit}</div>
                      </td>
                      <td className="py-4 px-4 text-xs">
                        {acc.requiresPassword ? (
                          <div>
                            <span className="font-semibold text-blue-800 inline-flex items-center gap-1">
                              <KeyRound className="w-3.5 h-3.5" />
                              Password Protected
                            </span>
                            <div className="text-slate-500 mt-0.5">
                              {acc.envManaged
                                ? 'Managed via server secret'
                                : acc.passwordConfigured
                                ? `Active${acc.updatedBy ? ` · Updated by ${acc.updatedBy}` : ''}`
                                : 'Initial password pending'}
                              {!acc.isActive ? ' · Inactive' : ''}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span
                              className={`font-semibold ${
                                acc.isActive ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {acc.isActive ? 'Direct Access (No Password)' : 'Inactive (Hidden)'}
                            </span>
                            <div className="text-slate-500 mt-0.5">
                              {acc.isActive
                                ? 'Visible in login dropdown'
                                : 'Historical audit logs preserved'}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => openEditor(acc)}
                          className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Modify Access & Info
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Portal URL Governance & Old-URL Auto-Redirect Control */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-[#1E3A8A]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Portal URL Governance & Old-URL Redirects
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every previous URL is automatically blocked and redirected to the active URL below.
                Database records and user accounts remain permanently preserved when rotating the
                URL.
              </p>
            </div>
          </div>
          {portalUrl && (
            <span className="text-xs text-slate-500 font-mono">
              URL Revision #{portalUrl.resetCount}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500">Current Active Portal URL</div>
                <div className="text-xs font-mono font-semibold text-slate-900 break-all mt-0.5">
                  {activeFullUrl || portalUrl?.activePath || '/caa-rgt1-v2/'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyActiveUrl()}
                className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 shrink-0"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUrl ? 'Copied' : 'Copy Active URL'}
              </button>
            </div>

            {portalUrl && portalUrl.retiredPaths.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-amber-700" />
                  Retired Previous URLs (Auto-Redirecting to {portalUrl.activePath}/)
                </div>
                <div className="flex flex-wrap gap-2">
                  {portalUrl.retiredPaths.map((oldPath) => (
                    <span
                      key={oldPath}
                      className="text-xs font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md"
                    >
                      {oldPath === '/' ? '/ (Previous Root URL)' : `${oldPath}/`}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handleResetPortalUrl}
            className="lg:col-span-5 p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Optional Custom URL Path (leave blank for automatic URL)
              </label>
              <input
                type="text"
                maxLength={40}
                value={customUrlSlug}
                onChange={(e) => setCustomUrlSlug(e.target.value)}
                placeholder="e.g. caa-rgt1-2026"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
            <button
              type="submit"
              disabled={resettingUrl}
              className="w-full py-2 px-4 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resettingUrl ? 'animate-spin' : ''}`} />
              {resettingUrl ? 'Resetting URL...' : 'Reset to New URL & Redirect Old URL'}
            </button>
          </form>
        </div>
      </div>

      {/* Stakeholder Reporting Units Reference & Active Unit Lens */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Active Stakeholder Reporting Unit
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select the operational unit tag attached when Admin records shift logs or dispatch
              lots.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#1E3A8A]">Current: {activeUnit}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {STAKEHOLDER_UNITS.map((unit) => {
            const active = activeUnit === unit;
            return (
              <button
                key={unit}
                type="button"
                onClick={() => setActiveUnit(unit)}
                className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between space-y-2 ${
                  active
                    ? 'border-[#1E3A8A] bg-blue-50/40'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{unit}</span>
                  {active && <Check className="w-4 h-4 text-[#1E3A8A] shrink-0" />}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{UNIT_DESCRIPTIONS[unit]}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
