import React, { useMemo, useState } from 'react';
import { ArrowDownToLine, Plus, Search } from 'lucide-react';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { canPerform } from '../utils/roles';
import {
  formatDateISO,
  formatDisplayDate,
  formatNumber,
  generateTransactionId,
} from '../utils/wmsLogic';
import { Modal } from '../components/Modal';

export const InboundPage: React.FC = () => {
  const { state, scopedState, assignedWarehouseId, assignedWarehouse, activeRole, recordInbound } = useWms();
  const { lang, t, tCategory } = useLanguage();
  const canRecord = canPerform(activeRole, 'canRecordTransactions');
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const today = formatDateISO(new Date());
  const [form, setForm] = useState({
    date: today,
    itemId: state.items[0]?.id ?? '',
    warehouseId: assignedWarehouseId ?? scopedState.warehouses[0]?.id ?? '',
    quantity: '',
    source: '',
    batchNumber: '',
    expiryDate: '',
    notes: '',
  });

  const selectedItem = state.items.find((i) => i.id === form.itemId);
  const previewTxId = useMemo(
    () =>
      generateTransactionId(
        'INB',
        form.date || today,
        state.inbound.map((tx) => tx.id)
      ),
    [form.date, state.inbound, today]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedState.inbound.filter((tx) => {
      if (warehouseFilter !== 'ALL' && tx.warehouseId !== warehouseFilter) return false;
      if (q) {
        const item = state.items.find((i) => i.id === tx.itemId);
        return (
          tx.id.toLowerCase().includes(q) ||
          tx.batchNumber.toLowerCase().includes(q) ||
          tx.source.toLowerCase().includes(q) ||
          (item?.name.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [scopedState.inbound, state.items, search, warehouseFilter]);

  const totalUnitsReceived = useMemo(
    () => filtered.reduce((sum, tx) => sum + tx.quantity, 0),
    [filtered]
  );

  const openModal = () => {
    setFormError(null);
    setForm({
      date: formatDateISO(new Date()),
      itemId: state.items[0]?.id ?? '',
      warehouseId: assignedWarehouseId ?? scopedState.warehouses[0]?.id ?? '',
      quantity: '',
      source: '',
      batchNumber: '',
      expiryDate: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const qty = Number(form.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError(
        lang === 'id'
          ? 'Jumlah penerimaan harus lebih dari 0.'
          : 'Received quantity must be greater than 0.'
      );
      return;
    }
    const res = recordInbound({
      date: form.date,
      itemId: form.itemId,
      warehouseId: form.warehouseId,
      quantity: qty,
      source: form.source,
      batchNumber: form.batchNumber,
      expiryDate: form.expiryDate ? form.expiryDate : null,
      notes: form.notes,
    });
    if (!res.ok) {
      setFormError(
        res.error ??
          (lang === 'id'
            ? 'Gagal menyimpan transaksi barang masuk.'
            : 'Failed to save inbound transaction.')
      );
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Quick summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E4E6DC] rounded-2xl px-5 py-4">
          <div className="text-xs font-medium text-[#5E665F]">{t('inb.stat.tx')}</div>
          <div className="text-2xl font-bold text-[#252A26] mt-1 tabular-nums">
            {formatNumber(filtered.length)}
          </div>
          <div className="text-[11px] text-[#788078] mt-1">{t('inb.stat.txSub')}</div>
        </div>
        <div className="bg-white border border-[#E4E6DC] rounded-2xl px-5 py-4">
          <div className="text-xs font-medium text-[#5E665F]">{t('inb.stat.qty')}</div>
          <div className="text-2xl font-bold text-[#24372D] mt-1 tabular-nums">
            {formatNumber(totalUnitsReceived)}
          </div>
          <div className="text-[11px] text-[#788078] mt-1">{t('inb.stat.qtySub')}</div>
        </div>
        <div className="bg-white border border-[#E4E6DC] rounded-2xl px-5 py-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-[#5E665F]">{t('inb.stat.auto')}</div>
            <div className="text-sm font-semibold text-[#252A26] mt-1">
              {t('inb.stat.autoTitle')}
            </div>
            <div className="text-[11px] text-[#788078] mt-0.5">{t('inb.stat.autoSub')}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EEF4D6] text-[#24372D] flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main table card */}
      <div className="bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#E4E6DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-[#788078] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('inb.searchPlaceholder')}
                aria-label={t('inb.searchPlaceholder')}
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F7F2] border border-[#E4E6DC] rounded-xl focus:bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
            {assignedWarehouse ? (
              <span className="px-3 py-2 text-sm bg-[#F3F4EE] border border-[#E4E6DC] rounded-xl text-[#24372D] font-medium whitespace-nowrap">
                {assignedWarehouse.name}
              </span>
            ) : (
              <select
                value={warehouseFilter}
                onChange={(e) => setWarehouseFilter(e.target.value)}
                aria-label={t('inb.col.dest')}
                className="px-3 py-2 text-sm bg-white border border-[#E4E6DC] rounded-xl text-[#252A26] focus:border-[#536B48] focus:outline-none"
              >
                <option value="ALL">{t('inb.allDest')}</option>
                {scopedState.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            )}
          </div>
          {canRecord ? (
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {t('inb.addBtn')}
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
                <th className="py-3 px-5 whitespace-nowrap">{t('inb.col.id')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('common.date')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('inv.col.name')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('inb.col.dest')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('inb.col.source')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('common.batch')}</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">{t('common.qty')}</th>
                <th className="py-3 px-5 whitespace-nowrap">{t('common.expiry')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1EB] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-5 text-center text-sm text-[#5E665F]">
                    {t('inb.empty')}
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const item = state.items.find((i) => i.id === tx.itemId);
                  const wh = state.warehouses.find((w) => w.id === tx.warehouseId);
                  const shortWh = wh ? wh.name.replace(' Warehouse', '') : tx.warehouseId;
                  return (
                    <tr key={tx.id} className="hover:bg-[#FAFBF7] transition-colors">
                      <td className="py-3.5 px-5 font-mono text-xs font-medium text-[#24372D] whitespace-nowrap">
                        {tx.id}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#5E665F] whitespace-nowrap tabular-nums">
                        {formatDisplayDate(tx.date, lang)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[#252A26]">{item?.name ?? tx.itemId}</div>
                        <div className="text-[11px] text-[#5E665F]">{tCategory(tx.category)}</div>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#252A26] whitespace-nowrap" title={wh?.name}>
                        {shortWh}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#5E665F] whitespace-nowrap">
                        {tx.source}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs text-[#252A26] whitespace-nowrap">
                        {tx.batchNumber}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-[#2D4525] tabular-nums whitespace-nowrap">
                        +{formatNumber(tx.quantity)} {tx.unit}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#5E665F] whitespace-nowrap tabular-nums">
                        {formatDisplayDate(tx.expiryDate, lang)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Inbound Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('inb.modal.title')}
        subtitle={t('inb.modal.sub')}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-[#FCEAEA] border border-[#EFC3C3] px-4 py-3 text-xs font-medium text-[#8E2424]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inb-id" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inb.field.id')}
              </label>
              <input
                id="inb-id"
                type="text"
                readOnly
                value={previewTxId}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E4E6DC] rounded-xl bg-[#F3F4EE] text-[#5E665F]"
              />
            </div>
            <div>
              <label htmlFor="inb-date" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inb.field.date')}
              </label>
              <input
                id="inb-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inb-item" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inv.col.name')}
              </label>
              <select
                id="inb-item"
                value={form.itemId}
                onChange={(e) => setForm({ ...form, itemId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              >
                {state.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} — {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inb-cat" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.category')}
              </label>
              <input
                id="inb-cat"
                type="text"
                readOnly
                value={selectedItem ? tCategory(selectedItem.category) : ''}
                className="w-full px-3 py-2 text-sm border border-[#E4E6DC] rounded-xl bg-[#F3F4EE] text-[#5E665F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="inb-qty" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.qty')}
              </label>
              <input
                id="inb-qty"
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
              <label htmlFor="inb-unit" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.unit')}
              </label>
              <input
                id="inb-unit"
                type="text"
                readOnly
                value={selectedItem?.unit ?? ''}
                className="w-full px-3 py-2 text-sm border border-[#E4E6DC] rounded-xl bg-[#F3F4EE] text-[#5E665F]"
              />
            </div>
            <div>
              <label htmlFor="inb-wh" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inb.col.dest')}
              </label>
              <select
                id="inb-wh"
                disabled={Boolean(assignedWarehouseId)}
                value={assignedWarehouseId ?? form.warehouseId}
                onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white disabled:bg-[#F3F4EE] focus:border-[#536B48] focus:outline-none"
              >
                {scopedState.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="inb-source" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('inb.col.source')}
            </label>
            <input
              id="inb-source"
              type="text"
              required
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              placeholder={
                lang === 'id'
                  ? 'Contoh: PT Nutrisi Unggas Jaya atau Panen Farm A'
                  : 'e.g. PT Nutrisi Unggas Jaya or Farm A Harvest'
              }
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inb-batch" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.batch')}
              </label>
              <input
                id="inb-batch"
                type="text"
                value={form.batchNumber}
                onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                placeholder={t('inb.field.batchHint')}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="inb-exp" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inb.field.expOpt')}
              </label>
              <input
                id="inb-exp"
                type="date"
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="inb-notes" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('common.notes')}
            </label>
            <textarea
              id="inb-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={
                lang === 'id'
                  ? 'Catatan kondisi fisik barang saat diterima...'
                  : 'Notes on item condition upon receipt...'
              }
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E6DC]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#5E665F] hover:bg-[#F3F4EE] rounded-xl"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#24372D] hover:bg-[#1B2A22] rounded-xl"
            >
              {t('inb.submit')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
