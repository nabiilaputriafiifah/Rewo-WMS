import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  History,
  PackageCheck,
  Plus,
  Truck,
  X,
} from 'lucide-react';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { canPerform } from '../utils/roles';
import { TransferStatus, WarehouseTransfer } from '../types/wms';
import {
  formatDateISO,
  formatDisplayDate,
  formatNumber,
  generateTransactionId,
  makeStockId,
} from '../utils/wmsLogic';
import { StatusBadge } from '../components/StatusBadge';
import { Drawer, Modal } from '../components/Modal';

const STAGES: TransferStatus[] = ['Requested', 'Approved', 'Shipped', 'Received'];

export const TransfersPage: React.FC = () => {
  const { state, scopedState, assignedWarehouseId, activeRole, submitTransfer, updateTransferStatus } = useWms();
  const { lang, t, tStatus } = useLanguage();
  const canApprove = canPerform(activeRole, 'canApproveTransfer');
  const canExecute = canPerform(activeRole, 'canExecuteTransfer');
  const canRequest = canPerform(activeRole, 'canRequestTransfer');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TransferStatus>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailTransfer, setDetailTransfer] = useState<WarehouseTransfer | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const today = formatDateISO(new Date());
  const [form, setForm] = useState({
    requestDate: today,
    sourceWarehouseId: state.warehouses[0]?.id ?? '',
    destinationWarehouseId:
      assignedWarehouseId ?? state.warehouses[1]?.id ?? state.warehouses[0]?.id ?? '',
    itemId: state.items[0]?.id ?? '',
    quantity: '',
    batchNumber: '',
    requestedBy: state.profile.name,
    notes: '',
  });

  const stageCounts = useMemo(() => {
    const map: Record<TransferStatus, number> = {
      Requested: 0,
      Approved: 0,
      Shipped: 0,
      Received: 0,
      Rejected: 0,
    };
    for (const tr of scopedState.transfers) map[tr.status] += 1;
    return map;
  }, [scopedState.transfers]);

  const filtered = useMemo(() => {
    return scopedState.transfers.filter((tr) =>
      statusFilter === 'ALL' ? true : tr.status === statusFilter
    );
  }, [scopedState.transfers, statusFilter]);

  const previewId = useMemo(
    () =>
      generateTransactionId(
        'TRF',
        form.requestDate || today,
        state.transfers.map((tr) => tr.id)
      ),
    [form.requestDate, state.transfers, today]
  );

  const srcStock = useMemo(() => {
    return (
      state.stocks.find(
        (s) => s.id === makeStockId(form.sourceWarehouseId, form.itemId)
      )?.quantity ?? 0
    );
  }, [state.stocks, form.sourceWarehouseId, form.itemId]);

  const srcBatches = useMemo(() => {
    return state.batches.filter(
      (b) =>
        b.warehouseId === form.sourceWarehouseId &&
        b.itemId === form.itemId &&
        b.remainingQuantity > 0
    );
  }, [state.batches, form.sourceWarehouseId, form.itemId]);

  const selectedItem = state.items.find((i) => i.id === form.itemId);

  const openCreateModal = () => {
    setFormError(null);
    setForm({
      requestDate: formatDateISO(new Date()),
      sourceWarehouseId: state.warehouses[0]?.id ?? '',
      destinationWarehouseId:
        assignedWarehouseId ?? state.warehouses[1]?.id ?? state.warehouses[0]?.id ?? '',
      itemId: state.items[0]?.id ?? '',
      quantity: '',
      batchNumber: '',
      requestedBy: state.profile.name,
      notes: '',
    });
    setCreateOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const qty = Number(form.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError(
        lang === 'id'
          ? 'Jumlah transfer harus lebih dari 0.'
          : 'Transfer quantity must be greater than 0.'
      );
      return;
    }
    const res = submitTransfer({
      requestDate: form.requestDate,
      sourceWarehouseId: form.sourceWarehouseId,
      destinationWarehouseId: form.destinationWarehouseId,
      itemId: form.itemId,
      quantity: qty,
      batchNumber: form.batchNumber,
      requestedBy: form.requestedBy,
      notes: form.notes,
    });
    if (!res.ok) {
      setFormError(
        res.error ??
          (lang === 'id' ? 'Gagal mengajukan transfer.' : 'Failed to submit transfer.')
      );
      return;
    }
    setCreateOpen(false);
  };

  const activeDetail = detailTransfer
    ? state.transfers.find((tr) => tr.id === detailTransfer.id) ?? null
    : null;

  return (
    <div className="space-y-5">
      {/* 4-Stage Pipeline Tracker */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STAGES.map((stage, idx) => {
          const isSelected = statusFilter === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setStatusFilter(isSelected ? 'ALL' : stage)}
              className={`text-left rounded-2xl border p-5 transition-all ${
                isSelected
                  ? 'bg-[#24372D] border-[#24372D] text-white shadow-sm'
                  : 'bg-white border-[#E4E6DC] text-[#252A26] hover:border-[#C5CEB8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-medium ${isSelected ? 'text-[#D5E3A0]' : 'text-[#5E665F]'}`}>
                  {t('trf.stage')} {idx + 1} · {tStatus(stage)}
                </span>
              </div>
              <div className="text-3xl font-bold mt-2 tabular-nums leading-none">
                {stageCounts[stage]}
              </div>
              <div className={`text-[11px] mt-2 ${isSelected ? 'text-white/75' : 'text-[#788078]'}`}>
                {t(`trf.desc.${stage}`)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Table card */}
      <div className="bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#E4E6DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F4EE] rounded-xl">
            {(['ALL', 'Requested', 'Approved', 'Shipped', 'Received', 'Rejected'] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    statusFilter === tab
                      ? 'bg-white text-[#24372D] shadow-sm'
                      : 'text-[#5E665F] hover:text-[#252A26]'
                  }`}
                >
                  {tab === 'ALL'
                    ? `${t('common.all')} (${scopedState.transfers.length})`
                    : `${tStatus(tab)} (${stageCounts[tab]})`}
                </button>
              )
            )}
          </div>
          {canRequest ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {t('trf.addBtn')}
            </button>
          ) : (
            <span className="text-xs font-medium text-[#5E665F] bg-[#F3F4EE] border border-[#E4E6DC] px-3 py-2 rounded-xl whitespace-nowrap">
              {lang === 'id' ? 'Hanya Baca' : 'Read-Only'}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFBF7] border-b border-[#E4E6DC] text-xs font-semibold text-[#5E665F]">
                <th className="py-3 pl-5 pr-2.5 whitespace-nowrap">Transfer ID</th>
                <th className="py-3 px-2.5 whitespace-nowrap">{t('trf.col.route')}</th>
                <th className="py-3 px-2.5 whitespace-nowrap">{t('trf.col.itemBatch')}</th>
                <th className="py-3 px-2.5 text-right whitespace-nowrap">{t('common.qty')}</th>
                <th className="py-3 px-2.5 whitespace-nowrap">{t('common.status')}</th>
                <th className="py-3 pl-2.5 pr-5 text-right whitespace-nowrap">{t('trf.col.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1EB] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-sm text-[#5E665F]">
                    {t('trf.empty')}
                  </td>
                </tr>
              ) : (
                filtered.map((trf) => {
                  const item = state.items.find((i) => i.id === trf.itemId);
                  const src = state.warehouses.find((w) => w.id === trf.sourceWarehouseId);
                  const dst = state.warehouses.find((w) => w.id === trf.destinationWarehouseId);
                  const shortName = (name?: string) => (name ? name.replace(' Warehouse', '') : '');
                  return (
                    <tr key={trf.id} className="hover:bg-[#FAFBF7] transition-colors">
                      <td className="py-3.5 pl-5 pr-2.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-medium text-[#24372D]">
                          {trf.id}
                        </div>
                        <div className="text-[11px] text-[#5E665F] tabular-nums mt-0.5">
                          {formatDisplayDate(trf.requestDate, lang)}
                        </div>
                      </td>
                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#252A26]" title={`${src?.name ?? ''} → ${dst?.name ?? ''}`}>
                          <span>{shortName(src?.name) || trf.sourceWarehouseId}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#78845A] shrink-0" />
                          <span>{shortName(dst?.name) || trf.destinationWarehouseId}</span>
                        </div>
                        <div className="text-[11px] text-[#5E665F] mt-0.5">
                          {t('common.by')}: {trf.requestedBy}
                        </div>
                      </td>
                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <div className="font-medium text-[#252A26] text-[13px]">{item?.name ?? trf.itemId}</div>
                        <div className="font-mono text-[11px] text-[#5E665F] mt-0.5">{trf.batchNumber}</div>
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono text-xs font-semibold text-[#252A26] tabular-nums whitespace-nowrap">
                        {formatNumber(trf.quantity)} {trf.unit}
                      </td>
                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <StatusBadge status={trf.status} />
                      </td>
                      <td className="py-3.5 pl-2.5 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {trf.status === 'Requested' && (
                            <>
                              <button
                                type="button"
                                disabled={!canApprove}
                                title={
                                  !canApprove
                                    ? lang === 'id'
                                      ? 'Memerlukan persetujuan Kepala Gudang'
                                      : 'Requires Warehouse Head approval'
                                    : undefined
                                }
                                onClick={() => updateTransferStatus(trf.id, 'Approved')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#24372D] hover:bg-[#1B2A22] disabled:bg-[#CFD4C6] disabled:text-[#5E665F] disabled:cursor-not-allowed text-white text-xs font-medium transition-colors"
                              >
                                <Check className="w-3.5 h-3.5" />
                                {t('trf.btn.approve')}
                              </button>
                              <button
                                type="button"
                                disabled={!canApprove}
                                title={
                                  !canApprove
                                    ? lang === 'id'
                                      ? 'Memerlukan persetujuan Kepala Gudang'
                                      : 'Requires Warehouse Head approval'
                                    : undefined
                                }
                                onClick={() => updateTransferStatus(trf.id, 'Rejected')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EFC3C3] bg-white hover:bg-[#FCEAEA] disabled:border-[#DCE0D2] disabled:text-[#8E958E] disabled:hover:bg-white disabled:cursor-not-allowed text-[#8E2424] text-xs font-medium transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                                {t('trf.btn.reject')}
                              </button>
                            </>
                          )}
                          {trf.status === 'Approved' && (
                            <button
                              type="button"
                              disabled={!canExecute}
                              title={
                                !canExecute
                                  ? lang === 'id'
                                    ? 'Dilakukan oleh Kepala / Petugas Gudang'
                                    : 'Executed by WH Head / Staff'
                                  : undefined
                              }
                              onClick={() => updateTransferStatus(trf.id, 'Shipped')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1F4E66] hover:bg-[#163B4D] disabled:bg-[#CFD4C6] disabled:text-[#5E665F] disabled:cursor-not-allowed text-white text-xs font-medium transition-colors"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              {t('trf.btn.ship')}
                            </button>
                          )}
                          {trf.status === 'Shipped' && (
                            <button
                              type="button"
                              disabled={!canExecute}
                              title={
                                !canExecute
                                  ? lang === 'id'
                                    ? 'Dilakukan oleh Kepala / Petugas Gudang'
                                    : 'Executed by WH Head / Staff'
                                  : undefined
                              }
                              onClick={() => updateTransferStatus(trf.id, 'Received')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#536B48] hover:bg-[#445A3A] disabled:bg-[#CFD4C6] disabled:text-[#5E665F] disabled:cursor-not-allowed text-white text-xs font-medium transition-colors"
                            >
                              <PackageCheck className="w-3.5 h-3.5" />
                              {t('trf.btn.receive')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailTransfer(trf)}
                            aria-label={`${t('trf.historyTitle')} ${trf.id}`}
                            className="p-1.5 rounded-lg text-[#5E665F] hover:text-[#24372D] hover:bg-[#EEF4D6] transition-colors"
                          >
                            <History className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-[#E4E6DC] bg-[#FAFBF7] text-xs text-[#5E665F]">
          {t('trf.rule')}
        </div>
      </div>

      {/* Create Transfer Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('trf.modal.title')}
        subtitle={t('trf.modal.sub')}
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-[#FCEAEA] border border-[#EFC3C3] px-4 py-3 text-xs font-medium text-[#8E2424]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="trf-id" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inb.field.id')}
              </label>
              <input
                id="trf-id"
                type="text"
                readOnly
                value={previewId}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E4E6DC] rounded-xl bg-[#F3F4EE] text-[#5E665F]"
              />
            </div>
            <div>
              <label htmlFor="trf-date" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.date')}
              </label>
              <input
                id="trf-date"
                type="date"
                required
                value={form.requestDate}
                onChange={(e) => setForm({ ...form, requestDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="trf-src" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('trf.field.src')}
              </label>
              <select
                id="trf-src"
                value={form.sourceWarehouseId}
                onChange={(e) => setForm({ ...form, sourceWarehouseId: e.target.value, batchNumber: '' })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              >
                {state.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="trf-dst" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('trf.field.dst')}
              </label>
              <select
                id="trf-dst"
                value={form.destinationWarehouseId}
                onChange={(e) => setForm({ ...form, destinationWarehouseId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              >
                {state.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="trf-item" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('common.item')}
            </label>
            <select
              id="trf-item"
              value={form.itemId}
              onChange={(e) => setForm({ ...form, itemId: e.target.value, batchNumber: '' })}
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            >
              {state.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} — {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl bg-[#FAFBF7] border border-[#E4E6DC] px-4 py-2.5 flex items-center justify-between text-xs">
            <span className="text-[#5E665F]">{t('out.field.avail')}</span>
            <span className={`font-mono font-semibold tabular-nums ${srcStock > 0 ? 'text-[#24372D]' : 'text-[#8E2424]'}`}>
              {formatNumber(srcStock)} {selectedItem?.unit ?? ''}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="trf-qty" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.qty')} ({selectedItem?.unit ?? ''})
              </label>
              <input
                id="trf-qty"
                type="number"
                min={1}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="0"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="trf-batch" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.batch')}
              </label>
              {srcBatches.length > 0 ? (
                <select
                  id="trf-batch"
                  value={form.batchNumber}
                  onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                >
                  <option value="">
                    {lang === 'id' ? '-- Pilih Batch (Opsional) --' : '-- Select Batch (Optional) --'}
                  </option>
                  {srcBatches.map((b) => (
                    <option key={b.id} value={b.batchNumber}>
                      {b.batchNumber} ({lang === 'id' ? 'Sisa' : 'Rem'} {formatNumber(b.remainingQuantity)})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="trf-batch"
                  type="text"
                  value={form.batchNumber}
                  onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                  placeholder="GENERAL"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                />
              )}
            </div>
          </div>

          <div>
            <label htmlFor="trf-by" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('trf.field.reqBy')}
            </label>
            <input
              id="trf-by"
              type="text"
              required
              value={form.requestedBy}
              onChange={(e) => setForm({ ...form, requestedBy: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="trf-notes" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('common.notes')}
            </label>
            <textarea
              id="trf-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={
                lang === 'id'
                  ? 'Alasan dan catatan pengiriman antargudang...'
                  : 'Reason and inter-warehouse shipping notes...'
              }
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E6DC]">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#5E665F] hover:bg-[#F3F4EE] rounded-xl"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#24372D] hover:bg-[#1B2A22] rounded-xl"
            >
              {t('trf.field.submit')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer Status History Drawer */}
      <Drawer
        open={activeDetail !== null}
        onClose={() => setDetailTransfer(null)}
        title={activeDetail?.id ?? ''}
        subtitle={
          activeDetail
            ? `${lang === 'id' ? 'Status saat ini' : 'Current status'}: ${tStatus(activeDetail.status)}`
            : ''
        }
      >
        {activeDetail && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E6DC]">
              <div>
                <div className="text-xs text-[#5E665F]">{t('common.item')}</div>
                <div className="text-base font-semibold text-[#252A26]">
                  {state.items.find((i) => i.id === activeDetail.itemId)?.name ?? activeDetail.itemId}
                </div>
                <div className="text-xs font-mono text-[#5E665F] mt-0.5">
                  {formatNumber(activeDetail.quantity)} {activeDetail.unit} · Batch {activeDetail.batchNumber}
                </div>
              </div>
              <StatusBadge status={activeDetail.status} />
            </div>

            {activeDetail.status !== 'Rejected' && (
              <div className="grid grid-cols-4 gap-2">
                {STAGES.map((stage, idx) => {
                  const activeIdx = STAGES.indexOf(activeDetail.status);
                  const done = idx <= activeIdx;
                  return (
                    <div key={stage} className="text-center">
                      <div
                        className={`h-1.5 rounded-full mb-1.5 ${
                          done ? 'bg-[#536B48]' : 'bg-[#E4E6DC]'
                        }`}
                      />
                      <span
                        className={`text-[11px] font-medium ${
                          done ? 'text-[#24372D]' : 'text-[#858D86]'
                        }`}
                      >
                        {tStatus(stage)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div>
              <h3 className="text-sm font-semibold text-[#252A26] mb-3">
                {t('trf.historyTitle')}
              </h3>
              <ol className="space-y-4">
                {activeDetail.history.map((entry, idx) => (
                  <li key={`${entry.status}-${idx}`} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#536B48] mt-1.5 shrink-0" />
                      {idx < activeDetail.history.length - 1 && (
                        <div className="w-px flex-1 bg-[#E4E6DC] my-1" />
                      )}
                    </div>
                    <div className="pb-2 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={entry.status} />
                        <span className="text-xs text-[#5E665F]">
                          {t('common.by').toLowerCase()} {entry.actor}
                        </span>
                      </div>
                      <p className="text-xs text-[#252A26] mt-1">{entry.note}</p>
                      <div className="text-[11px] text-[#788078] mt-0.5 tabular-nums">
                        {new Date(entry.timestamp).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
