import React, { useMemo, useState } from 'react';
import { ArrowUpFromLine, Plus, Search } from 'lucide-react';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { canPerform } from '../utils/roles';
import { OutboundType } from '../types/wms';
import {
  formatDateISO,
  formatDisplayDate,
  formatNumber,
  generateTransactionId,
  getBatchStatus,
  makeStockId,
} from '../utils/wmsLogic';
import { Modal } from '../components/Modal';

const OUTBOUND_TYPES: OutboundType[] = [
  'Operasional Peternakan',
  'Kebutuhan Produksi',
  'Distribusi Produk',
  'Kebutuhan Lainnya',
];

export const OutboundPage: React.FC = () => {
  const { state, scopedState, assignedWarehouseId, activeRole, recordOutbound } = useWms();
  const { lang, t, tOutboundType, tStatus } = useLanguage();
  const canRecord = canPerform(activeRole, 'canRecordTransactions');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Exclude standalone packaging items from Outbound selection
  const outboundableItems = useMemo(
    () => state.items.filter((i) => i.category !== 'Bahan Kemasan'),
    [state.items]
  );

  const packagingItems = useMemo(
    () => state.items.filter((i) => i.category === 'Bahan Kemasan'),
    [state.items]
  );

  const today = formatDateISO(new Date());
  const [form, setForm] = useState({
    date: today,
    warehouseId: assignedWarehouseId ?? scopedState.warehouses[0]?.id ?? '',
    itemId: outboundableItems[0]?.id ?? '',
    quantity: '',
    outboundType: 'Operasional Peternakan' as OutboundType,
    destination: '',
    batchNumber: '',
    officer: state.profile.name,
    notes: '',
    includePackaging: true,
    bundledPackagingId: packagingItems.find((p) => p.code === 'PKG-002')?.id ?? packagingItems[0]?.id ?? '',
    bundledPackagingQty: '',
  });

  const selectedItem = state.items.find((i) => i.id === form.itemId);
  const isEggProduct = selectedItem?.category === 'Produk Telur';

  const availableStock = useMemo(() => {
    const rec = state.stocks.find(
      (s) => s.id === makeStockId(form.warehouseId, form.itemId)
    );
    return rec?.quantity ?? 0;
  }, [state.stocks, form.warehouseId, form.itemId]);

  const availableBatches = useMemo(() => {
    return state.batches.filter(
      (b) =>
        b.warehouseId === form.warehouseId &&
        b.itemId === form.itemId &&
        b.remainingQuantity > 0
    );
  }, [state.batches, form.warehouseId, form.itemId]);

  const previewTxId = useMemo(
    () =>
      generateTransactionId(
        'OUT',
        form.date || today,
        state.outbound.map((t) => t.id)
      ),
    [form.date, state.outbound, today]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedState.outbound.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.outboundType !== typeFilter) return false;
      if (q) {
        const item = state.items.find((i) => i.id === tx.itemId);
        return (
          tx.id.toLowerCase().includes(q) ||
          tx.batchNumber.toLowerCase().includes(q) ||
          tx.destination.toLowerCase().includes(q) ||
          tx.officer.toLowerCase().includes(q) ||
          (item?.name.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [scopedState.outbound, state.items, search, typeFilter]);

  const openModal = () => {
    setFormError(null);
    const defaultItem = outboundableItems[0]?.id ?? '';
    setForm({
      date: formatDateISO(new Date()),
      warehouseId: assignedWarehouseId ?? scopedState.warehouses[0]?.id ?? '',
      itemId: defaultItem,
      quantity: '',
      outboundType: 'Operasional Peternakan',
      destination: '',
      batchNumber: '',
      officer: state.profile.name,
      notes: '',
      includePackaging: true,
      bundledPackagingId: packagingItems.find((p) => p.code === 'PKG-002')?.id ?? packagingItems[0]?.id ?? '',
      bundledPackagingQty: '',
    });
    setModalOpen(true);
  };

  const handleItemChange = (nextItemId: string) => {
    const nextItem = state.items.find((i) => i.id === nextItemId);
    const nextWh = assignedWarehouseId
      ? assignedWarehouseId
      : nextItem?.category === 'Produk Telur'
      ? state.warehouses.find((w) => w.type === 'Kemasan & Produk Jadi')?.id ?? form.warehouseId
      : form.warehouseId;
    setForm({
      ...form,
      itemId: nextItemId,
      warehouseId: nextWh,
      batchNumber: '',
      outboundType:
        nextItem?.category === 'Produk Telur' ? 'Distribusi Produk' : form.outboundType,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const qty = Number(form.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError(
        lang === 'id'
          ? 'Jumlah barang keluar harus lebih dari 0.'
          : 'Dispatched quantity must be greater than 0.'
      );
      return;
    }

    const pkgQty = form.bundledPackagingQty ? Number(form.bundledPackagingQty) : qty;
    const bundled =
      isEggProduct && form.includePackaging && form.bundledPackagingId && pkgQty > 0
        ? { itemId: form.bundledPackagingId, quantity: pkgQty }
        : undefined;

    const res = recordOutbound({
      date: form.date,
      warehouseId: form.warehouseId,
      itemId: form.itemId,
      quantity: qty,
      outboundType: form.outboundType,
      destination: form.destination,
      batchNumber: form.batchNumber,
      officer: form.officer,
      notes: form.notes,
      bundledPackaging: bundled,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to record outbound.');
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Quick summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E4E6DC] rounded-2xl px-5 py-4">
          <div className="text-xs font-medium text-[#5E665F]">{t('out.stat.tx')}</div>
          <div className="text-2xl font-bold text-[#252A26] mt-1 tabular-nums">
            {formatNumber(filtered.length)}
          </div>
          <div className="text-[11px] text-[#788078] mt-1">{t('out.stat.txSub')}</div>
        </div>
        <div className="bg-white border border-[#E4E6DC] rounded-2xl px-5 py-4">
          <div className="text-xs font-medium text-[#5E665F]">{t('out.stat.qty')}</div>
          <div className="text-2xl font-bold text-[#8C5310] mt-1 tabular-nums">
            {formatNumber(filtered.reduce((s, tx) => s + tx.quantity, 0))}
          </div>
          <div className="text-[11px] text-[#788078] mt-1">{t('inb.stat.qtySub')}</div>
        </div>
        <div className="bg-white border border-[#E4E6DC] rounded-2xl px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#5E665F]">{t('out.stat.policy')}</div>
            <div className="text-sm font-semibold text-[#252A26] mt-1 truncate">
              {t('out.stat.policyTitle')}
            </div>
            <div className="text-[11px] text-[#788078] mt-0.5 truncate">{t('out.stat.policySub')}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FEF3DC] text-[#8C5310] flex items-center justify-center shrink-0">
            <ArrowUpFromLine className="w-5 h-5" />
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
                placeholder={t('out.searchPlaceholder')}
                aria-label={t('out.searchPlaceholder')}
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F7F2] border border-[#E4E6DC] rounded-xl focus:bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label={t('out.allTypes')}
              className="px-3 py-2 text-sm bg-white border border-[#E4E6DC] rounded-xl text-[#252A26] focus:border-[#536B48] focus:outline-none"
            >
              <option value="ALL">{t('out.allTypes')}</option>
              {OUTBOUND_TYPES.map((ot) => (
                <option key={ot} value={ot}>{tOutboundType(ot)}</option>
              ))}
            </select>
          </div>
          {canRecord ? (
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {t('out.addBtn')}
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
                <th className="py-3 pl-5 pr-3 whitespace-nowrap">{t('inb.col.id')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('common.date')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('common.item')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('out.col.source')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('out.col.typeDest')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('common.batch')}</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">{t('common.qty')}</th>
                <th className="py-3 pl-3 pr-5 whitespace-nowrap">{t('out.col.officer')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1EB] text-[13px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-5 text-center text-sm text-[#5E665F]">
                    {t('out.empty')}
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const item = state.items.find((i) => i.id === tx.itemId);
                  const wh = state.warehouses.find((w) => w.id === tx.warehouseId);
                  const pkgItem = tx.bundledPackaging
                    ? state.items.find((i) => i.id === tx.bundledPackaging?.itemId)
                    : undefined;
                  return (
                    <tr key={tx.id} className="hover:bg-[#FAFBF7] transition-colors">
                      <td className="py-3.5 pl-5 pr-3 font-mono text-xs font-medium text-[#24372D] whitespace-nowrap">
                        {tx.id}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#5E665F] whitespace-nowrap tabular-nums">
                        {formatDisplayDate(tx.date, lang)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[#252A26]">{item?.name ?? tx.itemId}</div>
                        {tx.bundledPackaging && (
                          <div className="text-[11px] text-[#536B48] mt-0.5 tabular-nums">
                            + {formatNumber(tx.bundledPackaging.quantity)} {tx.bundledPackaging.unit}{' '}
                            {pkgItem?.name ?? 'Packaging'}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#252A26] whitespace-nowrap" title={wh?.name}>
                        {wh?.name.replace(' Warehouse', '') ?? tx.warehouseId}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-xs font-medium text-[#252A26]">{tx.destination}</div>
                        <div className="text-[11px] text-[#5E665F]">{tOutboundType(tx.outboundType)}</div>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs text-[#252A26] whitespace-nowrap">
                        {tx.batchNumber}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-[#8C5310] tabular-nums whitespace-nowrap">
                        -{formatNumber(tx.quantity)} {tx.unit}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-xs text-[#5E665F] whitespace-nowrap">
                        {tx.officer}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Outbound Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('out.modal.title')}
        subtitle={t('out.modal.sub')}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-[#FCEAEA] border border-[#EFC3C3] px-4 py-3 text-xs font-medium text-[#8E2424]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="out-id" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inb.field.id')}
              </label>
              <input
                id="out-id"
                type="text"
                readOnly
                value={previewTxId}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E4E6DC] rounded-xl bg-[#F3F4EE] text-[#5E665F]"
              />
            </div>
            <div>
              <label htmlFor="out-date" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.date')}
              </label>
              <input
                id="out-date"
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
              <label htmlFor="out-wh" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('out.col.source')}
              </label>
              <select
                id="out-wh"
                disabled={Boolean(assignedWarehouseId)}
                value={assignedWarehouseId ?? form.warehouseId}
                onChange={(e) => setForm({ ...form, warehouseId: e.target.value, batchNumber: '' })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white disabled:bg-[#F3F4EE] focus:border-[#536B48] focus:outline-none"
              >
                {scopedState.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="out-item" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.item')}
              </label>
              <select
                id="out-item"
                value={form.itemId}
                onChange={(e) => handleItemChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              >
                {outboundableItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} — {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAFBF7] border border-[#E4E6DC] px-4 py-2.5 flex items-center justify-between text-xs">
            <span className="text-[#5E665F]">{t('out.field.avail')}</span>
            <span className={`font-mono font-semibold tabular-nums ${availableStock > 0 ? 'text-[#24372D]' : 'text-[#8E2424]'}`}>
              {formatNumber(availableStock)} {selectedItem?.unit ?? ''}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="out-batch" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('out.field.batchLabel')}
              </label>
              {availableBatches.length > 0 ? (
                <select
                  id="out-batch"
                  required
                  value={form.batchNumber}
                  onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                >
                  <option value="">{t('out.field.selectBatch')}</option>
                  {availableBatches.map((b) => {
                    const bStatus = getBatchStatus(
                      b.expiryDate,
                      state.notificationSettings.expiryWarningDays
                    );
                    return (
                      <option key={b.id} value={b.batchNumber}>
                        {b.batchNumber} · {formatNumber(b.remainingQuantity)} · {formatDisplayDate(b.expiryDate, lang)} [{tStatus(bStatus)}]
                      </option>
                    );
                  })}
                </select>
              ) : (
                <input
                  id="out-batch"
                  type="text"
                  value={form.batchNumber}
                  onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                  placeholder="NON-BATCH"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                />
              )}
            </div>
            <div>
              <label htmlFor="out-qty" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.qty')} ({selectedItem?.unit ?? ''})
              </label>
              <input
                id="out-qty"
                type="number"
                min={1}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="0"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
          </div>

          {/* Bundled packaging deduction ONLY when dispatching egg products */}
          {isEggProduct && packagingItems.length > 0 && (
            <div className="rounded-xl bg-[#EEF4D6]/60 border border-[#C9D898] p-4 space-y-3">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#24372D]">
                <input
                  type="checkbox"
                  checked={form.includePackaging}
                  onChange={(e) => setForm({ ...form, includePackaging: e.target.checked })}
                  className="w-4 h-4 accent-[#24372D]"
                />
                <span>{t('out.field.bundleTitle')}</span>
              </label>
              {form.includePackaging && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="out-pkg-item" className="block text-[11px] font-medium text-[#2D4525] mb-1">
                      {t('out.field.bundleItem')}
                    </label>
                    <select
                      id="out-pkg-item"
                      value={form.bundledPackagingId}
                      onChange={(e) => setForm({ ...form, bundledPackagingId: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-[#C9D898] rounded-lg bg-white"
                    >
                      {packagingItems.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name} ({p.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="out-pkg-qty" className="block text-[11px] font-medium text-[#2D4525] mb-1">
                      {t('out.field.bundleQty')}
                    </label>
                    <input
                      id="out-pkg-qty"
                      type="number"
                      min={1}
                      value={form.bundledPackagingQty}
                      onChange={(e) => setForm({ ...form, bundledPackagingQty: e.target.value })}
                      placeholder={form.quantity || '1:1'}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-[#C9D898] rounded-lg bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="out-type" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('out.field.type')}
              </label>
              <select
                id="out-type"
                value={form.outboundType}
                onChange={(e) => setForm({ ...form, outboundType: e.target.value as OutboundType })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              >
                {OUTBOUND_TYPES.map((ot) => (
                  <option key={ot} value={ot}>{tOutboundType(ot)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="out-dest" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('out.field.dest')}
              </label>
              <input
                id="out-dest"
                type="text"
                required
                value={form.destination}
                onChange={(e) => setForm({ ...form, destination: e.target.value })}
                placeholder={lang === 'id' ? 'Contoh: Kandang 1–4 Farm A' : 'e.g. Farm A Coops 1–4'}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="out-officer" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('out.col.officer')}
            </label>
            <input
              id="out-officer"
              type="text"
              required
              value={form.officer}
              onChange={(e) => setForm({ ...form, officer: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="out-notes" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('common.notes')}
            </label>
            <textarea
              id="out-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
              {t('out.submit')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
