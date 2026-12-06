import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Pencil, Plus, RotateCcw, Search, Send, Truck, X } from 'lucide-react';
import {
  PIPELINE_STAGES,
  STAKEHOLDER_UNITS,
  formatOfficerName,
  formatStageLabel,
  getTodayIsoDate,
  type DispatchLot,
  type DispatchLotStatus,
  type LotOfficerKey,
  type PipelineStageKey,
  type StakeholderUnit,
} from '../types/caa';
import { apiClient } from '../lib/apiClient';

interface DispatchLotsViewProps {
  token: string;
  activeUnit: StakeholderUnit;
  canEdit: boolean;
  isAdmin: boolean;
  lots: DispatchLot[];
  onDataChanged: () => Promise<void>;
}

const STATUS_LABELS: Record<DispatchLotStatus, { text: string; tone: string }> = {
  dispatched: { text: 'Dispatched', tone: 'text-blue-700' },
  in_transit: { text: 'In Transit', tone: 'text-amber-700' },
  acknowledged: { text: 'Acknowledged', tone: 'text-emerald-700' },
  returned: { text: 'Returned', tone: 'text-red-700' },
};

export function DispatchLotsView({
  token,
  activeUnit,
  canEdit,
  isAdmin,
  lots,
  onDataChanged,
}: DispatchLotsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DispatchLotStatus>('all');
  const [officerFilter, setOfficerFilter] = useState<'all' | LotOfficerKey>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [memoNumber, setMemoNumber] = useState('');
  const [dispatchDate, setDispatchDate] = useState(getTodayIsoDate());
  const [iasOfficer, setIasOfficer] = useState<LotOfficerKey>('suboor');
  const [fromStage, setFromStage] = useState<PipelineStageKey>('uploading');
  const [toStage, setToStage] = useState<PipelineStageKey>('forwarded_sib');
  const [fileCount, setFileCount] = useState('50');
  const [receivingUnit, setReceivingUnit] = useState<StakeholderUnit>('SIB Office');
  const [messengerName, setMessengerName] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyLotId, setBusyLotId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Admin Modify Lot State (dispatchDate permanently locked)
  const [editingLot, setEditingLot] = useState<DispatchLot | null>(null);
  const [editMemo, setEditMemo] = useState('');
  const [editOfficer, setEditOfficer] = useState<LotOfficerKey>('suboor');
  const [editFromStage, setEditFromStage] = useState<PipelineStageKey>('uploading');
  const [editToStage, setEditToStage] = useState<PipelineStageKey>('forwarded_sib');
  const [editFileCount, setEditFileCount] = useState('1');
  const [editSendingUnit, setEditSendingUnit] = useState<StakeholderUnit>('BDO Desk');
  const [editReceivingUnit, setEditReceivingUnit] = useState<StakeholderUnit>('SIB Office');
  const [editMessenger, setEditMessenger] = useState('');
  const [editStatus, setEditStatus] = useState<DispatchLotStatus>('dispatched');
  const [editRemarks, setEditRemarks] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const openLotEditor = (lot: DispatchLot) => {
    setShowCreateForm(false);
    setEditingLot(lot);
    setEditMemo(lot.memoNumber);
    setEditOfficer(lot.iasOfficer);
    setEditFromStage(lot.fromStage);
    setEditToStage(lot.toStage);
    setEditFileCount(String(lot.fileCount));
    setEditSendingUnit(lot.sendingUnit);
    setEditReceivingUnit(lot.receivingUnit);
    setEditMessenger(lot.messengerName || '');
    setEditStatus(lot.status);
    setEditRemarks(lot.remarks || '');
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredLots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lots.filter((lot) => {
      if (statusFilter !== 'all' && lot.status !== statusFilter) return false;
      if (officerFilter !== 'all' && lot.iasOfficer !== officerFilter) return false;
      if (!q) return true;
      return (
        lot.memoNumber.toLowerCase().includes(q) ||
        lot.messengerName.toLowerCase().includes(q) ||
        lot.sendingUnit.toLowerCase().includes(q) ||
        lot.receivingUnit.toLowerCase().includes(q) ||
        lot.remarks.toLowerCase().includes(q)
      );
    });
  }, [lots, search, statusFilter, officerFilter]);

  const totalFilesTracked = lots.reduce((sum, l) => sum + l.fileCount, 0);
  const openCount = lots.filter((l) => l.status === 'dispatched' || l.status === 'in_transit').length;
  const ackCount = lots.filter((l) => l.status === 'acknowledged').length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-xs text-slate-500 block">Total Memo Lots</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {lots.length.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="h-7 w-px bg-slate-200" />
          <div>
            <span className="text-xs text-slate-500 block">Total Files Dispatched</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {totalFilesTracked.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="h-7 w-px bg-slate-200" />
          <div>
            <span className="text-xs text-slate-500 block">Awaiting Receipt</span>
            <span className="font-mono tabular-nums font-semibold text-amber-700">
              {openCount.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="h-7 w-px bg-slate-200" />
          <div>
            <span className="text-xs text-slate-500 block">Acknowledged</span>
            <span className="font-mono tabular-nums font-semibold text-emerald-700">
              {ackCount.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {canEdit ? (
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((v) => !v);
              setFeedback(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors whitespace-nowrap shrink-0"
          >
            {showCreateForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showCreateForm ? 'Close Dispatch Form' : 'New Dispatch Lot'}
          </button>
        ) : (
          <span className="text-xs text-slate-500">Read-only dispatch register</span>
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

      {/* Admin Modify Dispatch Lot Form (dispatchDate locked) */}
      {isAdmin && editingLot && (
        <div className="bg-white border-2 border-[#1E3A8A] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Admin Modify Dispatch Lot — {editingLot.memoNumber}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Original dispatch date (<span className="font-mono">{editingLot.dispatchDate}</span>
                ) is permanently locked. All other fields can be updated by Prokash Barman, Admin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingLot(null)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>

          <form
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setFeedback(null);
              const count = parseInt(editFileCount, 10);
              if (!editMemo.trim() || !Number.isFinite(count) || count < 1) {
                setFeedback({
                  type: 'err',
                  msg: 'Enter a valid Memo Number and file count of at least 1.',
                });
                return;
              }
              setSavingEdit(true);
              try {
                await apiClient.updateDispatchLot(token, editingLot.id, {
                  memoNumber: editMemo.trim(),
                  iasOfficer: editOfficer,
                  fromStage: editFromStage,
                  toStage: editToStage,
                  fileCount: count,
                  sendingUnit: editSendingUnit,
                  receivingUnit: editReceivingUnit,
                  messengerName: editMessenger.trim(),
                  status: editStatus,
                  remarks: editRemarks.trim(),
                });
                await onDataChanged();
                const savedMemo = editMemo.trim();
                setEditingLot(null);
                setFeedback({
                  type: 'ok',
                  msg: `Modified dispatch lot "${savedMemo}" (original date ${editingLot.dispatchDate} preserved).`,
                });
              } catch (err) {
                setFeedback({
                  type: 'err',
                  msg: err instanceof Error ? err.message : 'Unable to modify dispatch lot.',
                });
              } finally {
                setSavingEdit(false);
              }
            }}
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Official Memo Number
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={editMemo}
                onChange={(e) => setEditMemo(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Dispatch Date (Locked)
              </label>
              <input
                type="date"
                disabled
                value={editingLot.dispatchDate}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 bg-slate-100 text-slate-500 rounded-lg cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                IAS Officer Lot
              </label>
              <select
                value={editOfficer}
                onChange={(e) => setEditOfficer(e.target.value as LotOfficerKey)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="suboor">Mohd Suboor Khan, IAS</option>
                <option value="saksham">Saksham Bhatia, IAS</option>
                <option value="combined">Combined (Both IAS)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Files in Lot
              </label>
              <input
                type="number"
                required
                min={1}
                max={50000}
                value={editFileCount}
                onChange={(e) => setEditFileCount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">From Stage</label>
              <select
                value={editFromStage}
                onChange={(e) => setEditFromStage(e.target.value as PipelineStageKey)}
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
              <label className="block text-xs font-medium text-slate-700 mb-1.5">To Stage</label>
              <select
                value={editToStage}
                onChange={(e) => setEditToStage(e.target.value as PipelineStageKey)}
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
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Sending Unit
              </label>
              <select
                value={editSendingUnit}
                onChange={(e) => setEditSendingUnit(e.target.value as StakeholderUnit)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {STAKEHOLDER_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Receiving Unit
              </label>
              <select
                value={editReceivingUnit}
                onChange={(e) => setEditReceivingUnit(e.target.value as StakeholderUnit)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {STAKEHOLDER_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as DispatchLotStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="dispatched">Dispatched</option>
                <option value="in_transit">In Transit</option>
                <option value="acknowledged">Acknowledged</option>
                <option value="returned">Returned</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Messenger / Carrier
              </label>
              <input
                type="text"
                maxLength={100}
                value={editMessenger}
                onChange={(e) => setEditMessenger(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Remarks</label>
              <input
                type="text"
                maxLength={500}
                value={editRemarks}
                onChange={(e) => setEditRemarks(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={savingEdit}
                className="w-full py-2 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                {savingEdit ? 'Saving...' : 'Save Lot Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {canEdit && showCreateForm && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Issue Tracked Dispatch Lot</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sending from <strong className="text-slate-700">{activeUnit}</strong> with official
              memo tracking.
            </p>
          </div>

          <form
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setFeedback(null);
              const count = parseInt(fileCount, 10);
              if (!memoNumber.trim() || !Number.isFinite(count) || count < 1) {
                setFeedback({
                  type: 'err',
                  msg: 'Provide a valid Memo Number and a file count of at least 1.',
                });
                return;
              }
              setSubmitting(true);
              try {
                await apiClient.createDispatchLot(token, {
                  memoNumber,
                  dispatchDate,
                  iasOfficer,
                  fromStage,
                  toStage,
                  fileCount: count,
                  sendingUnit: activeUnit,
                  receivingUnit,
                  messengerName,
                  remarks,
                });
                await onDataChanged();
                const savedMemo = memoNumber.trim();
                setMemoNumber('');
                setMessengerName('');
                setRemarks('');
                setShowCreateForm(false);
                setFeedback({
                  type: 'ok',
                  msg: `Dispatch lot "${savedMemo}" recorded for ${receivingUnit}.`,
                });
              } catch (err) {
                setFeedback({
                  type: 'err',
                  msg: err instanceof Error ? err.message : 'Unable to create dispatch lot.',
                });
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Official Memo Number
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={memoNumber}
                onChange={(e) => setMemoNumber(e.target.value)}
                placeholder="e.g. 418/BDO/RGT-I/CAA"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Dispatch Date
              </label>
              <input
                type="date"
                required
                value={dispatchDate}
                onChange={(e) => setDispatchDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                IAS Officer Lot
              </label>
              <select
                value={iasOfficer}
                onChange={(e) => setIasOfficer(e.target.value as LotOfficerKey)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="suboor">Mohd Suboor Khan, IAS</option>
                <option value="saksham">Saksham Bhatia, IAS</option>
                <option value="combined">Combined (Both IAS)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Files in Lot
              </label>
              <input
                type="number"
                required
                min={1}
                max={50000}
                value={fileCount}
                onChange={(e) => setFileCount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">From Stage</label>
              <select
                value={fromStage}
                onChange={(e) => setFromStage(e.target.value as PipelineStageKey)}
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
              <label className="block text-xs font-medium text-slate-700 mb-1.5">To Stage</label>
              <select
                value={toStage}
                onChange={(e) => setToStage(e.target.value as PipelineStageKey)}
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
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Receiving Stakeholder Unit
              </label>
              <select
                value={receivingUnit}
                onChange={(e) => setReceivingUnit(e.target.value as StakeholderUnit)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {STAKEHOLDER_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Special Messenger / Carrier
              </label>
              <input
                type="text"
                maxLength={100}
                value={messengerName}
                onChange={(e) => setMessengerName(e.target.value)}
                placeholder="Name / Portal Batch"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Dispatch Remarks / File Range
              </label>
              <input
                type="text"
                maxLength={500}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Sl No. 101–150 Habibpur GP verified dossiers"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Dispatching...' : 'Record Dispatch Lot'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Register Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search memo number, unit, messenger..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'dispatched', 'in_transit', 'acknowledged', 'returned'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'all' ? 'All' : STATUS_LABELS[st].text}
                </button>
              ))}
            </div>

            <select
              value={officerFilter}
              onChange={(e) => setOfficerFilter(e.target.value as 'all' | LotOfficerKey)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="all">All IAS Officers</option>
              <option value="suboor">Mohd Suboor Khan, IAS</option>
              <option value="saksham">Saksham Bhatia, IAS</option>
              <option value="combined">Combined</option>
            </select>
          </div>
        </div>

        {filteredLots.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-slate-700">No dispatch lots recorded yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Tracked physical and digital dispatch lots with official memo numbers will appear
              here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 font-medium">
                  <th className="text-left py-3 px-5">Memo Number & Date</th>
                  <th className="text-left py-3 px-4">IAS Officer</th>
                  <th className="text-left py-3 px-4">Stage Transition</th>
                  <th className="text-left py-3 px-4">Units (From → To)</th>
                  <th className="text-right py-3 px-4">Files</th>
                  <th className="text-left py-3 px-4">Status & Receipt</th>
                  {canEdit && <th className="text-right py-3 px-5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredLots.map((lot) => {
                  const stMeta = STATUS_LABELS[lot.status];
                  const isBusy = busyLotId === lot.id;
                  return (
                    <tr key={lot.id} className="hover:bg-slate-50/60 align-top">
                      <td className="py-3.5 px-5">
                        <div className="font-mono font-semibold text-slate-900">
                          {lot.memoNumber}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono">
                          {lot.dispatchDate}
                          {lot.messengerName ? ` · ${lot.messengerName}` : ''}
                        </div>
                        {lot.remarks && (
                          <div className="text-xs text-slate-600 mt-1 max-w-xs">{lot.remarks}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-800 whitespace-nowrap">
                        {formatOfficerName(lot.iasOfficer)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {formatStageLabel(lot.fromStage)} → {formatStageLabel(lot.toStage)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {lot.sendingUnit} →{' '}
                        <span className="font-medium text-slate-900">{lot.receivingUnit}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {lot.fileCount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className={`font-semibold ${stMeta.tone}`}>{stMeta.text}</div>
                        {lot.status === 'acknowledged' && lot.acknowledgedByName ? (
                          <div className="text-slate-500 mt-0.5">
                            By {lot.acknowledgedByName} · {lot.acknowledgedAtStr}
                          </div>
                        ) : (
                          <div className="text-slate-500 mt-0.5">Issued by {lot.createdByName}</div>
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => openLotEditor(lot)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#1E3A8A] bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Modify
                              </button>
                            )}
                            {lot.status === 'acknowledged' ? (
                              !isAdmin && <span className="text-xs text-slate-400">Locked Receipt</span>
                            ) : (
                              <>
                                {lot.status === 'dispatched' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={async () => {
                                      setBusyLotId(lot.id);
                                      try {
                                        await apiClient.transitionDispatchLot(
                                          token,
                                          lot.id,
                                          'in_transit'
                                        );
                                        await onDataChanged();
                                      } finally {
                                        setBusyLotId(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                                  >
                                    <Truck className="w-3.5 h-3.5" />
                                    In Transit
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    setBusyLotId(lot.id);
                                    try {
                                      await apiClient.transitionDispatchLot(
                                        token,
                                        lot.id,
                                        'acknowledged'
                                      );
                                      await onDataChanged();
                                      setFeedback({
                                        type: 'ok',
                                        msg: `Lot ${lot.memoNumber} acknowledged.`,
                                      });
                                    } finally {
                                      setBusyLotId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Acknowledge
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    setBusyLotId(lot.id);
                                    try {
                                      await apiClient.transitionDispatchLot(
                                        token,
                                        lot.id,
                                        'returned',
                                        `${lot.remarks ? `${lot.remarks} | ` : ''}Returned`
                                      );
                                      await onDataChanged();
                                    } finally {
                                      setBusyLotId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Return
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
