import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { canPerform } from '../utils/roles';
import {
  formatDateISO,
  formatDisplayDate,
  formatNumber,
  makeStockId,
} from '../utils/wmsLogic';
import { StatusBadge } from '../components/StatusBadge';

export const OpnamePage: React.FC = () => {
  const {
    state,
    scopedState,
    assignedWarehouseId,
    assignedWarehouse,
    activeRole,
    submitOpname,
    confirmOpnameAdjustment,
  } = useWms();
  const { lang, t } = useLanguage();
  // Only Petugas Gudang (staff) can submit new stock opname counts.
  // Kepala Gudang & Manajemen Gudang only view history (and head can authorize adjustments).
  const canSubmitOpname = canPerform(activeRole, 'canSubmitOpname');

  const defaultWhId = assignedWarehouseId ?? scopedState.warehouses[0]?.id ?? '';
  const [selectedWarehouseId, setSelectedWarehouseId] = useState(defaultWhId);
  const warehouseId = assignedWarehouseId ?? selectedWarehouseId;

  const [itemId, setItemId] = useState(state.items[0]?.id ?? '');
  const [date, setDate] = useState(formatDateISO(new Date()));
  const [physicalStock, setPhysicalStock] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const itemsInWarehouse = useMemo(() => {
    const stockItemIds = new Set(
      scopedState.stocks.filter((s) => s.warehouseId === warehouseId).map((s) => s.itemId)
    );
    return state.items.filter((i) => stockItemIds.has(i.id));
  }, [scopedState.stocks, state.items, warehouseId]);

  const effectiveItemId = useMemo(() => {
    if (itemsInWarehouse.some((i) => i.id === itemId)) return itemId;
    return itemsInWarehouse[0]?.id ?? '';
  }, [itemsInWarehouse, itemId]);

  const selectedItem = state.items.find((i) => i.id === effectiveItemId);
  const systemStockRecord = scopedState.stocks.find(
    (s) => s.id === makeStockId(warehouseId, effectiveItemId)
  );
  const systemStock = systemStockRecord?.quantity ?? 0;

  const parsedPhysical = physicalStock === '' ? null : Number(physicalStock);
  const discrepancy =
    parsedPhysical !== null && Number.isFinite(parsedPhysical)
      ? parsedPhysical - systemStock
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!effectiveItemId) {
      setFormError(
        lang === 'id'
          ? 'Pilih barang yang tersedia pada gudang tersebut.'
          : 'Select an item available in the chosen warehouse.'
      );
      return;
    }
    if (parsedPhysical === null || !Number.isFinite(parsedPhysical) || parsedPhysical < 0) {
      setFormError(
        lang === 'id'
          ? 'Masukkan angka stok fisik yang valid (≥ 0).'
          : 'Enter a valid physical count (≥ 0).'
      );
      return;
    }
    const res = submitOpname({
      date,
      warehouseId,
      itemId: effectiveItemId,
      physicalStock: parsedPhysical,
      reason,
    });
    if (!res.ok) {
      setFormError(
        res.error ??
          (lang === 'id'
            ? 'Gagal menyimpan pemeriksaan opname.'
            : 'Failed to save stock opname result.')
      );
      return;
    }
    setPhysicalStock('');
    setReason('');
  };

  return (
    <div className={canSubmitOpname ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start' : 'space-y-6'}>
      {/* Inspection Form — ONLY rendered for Petugas Gudang (staff) */}
      {canSubmitOpname && (
        <div className="xl:col-span-4 bg-white border border-[#E4E6DC] rounded-2xl p-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[#E4E6DC]">
            <div className="w-10 h-10 rounded-xl bg-[#EEF4D6] text-[#24372D] flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#252A26]">{t('opn.form.title')}</h2>
              <p className="text-xs text-[#5E665F]">{t('opn.form.sub')}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 mt-5">
            {formError && (
              <div className="rounded-xl bg-[#FCEAEA] border border-[#EFC3C3] px-4 py-3 text-xs font-medium text-[#8E2424]">
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="opn-date" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('opn.field.date')}
              </label>
              <input
                id="opn-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="opn-wh" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('opn.field.wh')}
              </label>
              {assignedWarehouse ? (
                <input
                  id="opn-wh"
                  type="text"
                  readOnly
                  value={`${assignedWarehouse.name} (${assignedWarehouse.code})`}
                  className="w-full px-3 py-2 text-sm border border-[#E4E6DC] rounded-xl bg-[#F3F4EE] text-[#5E665F]"
                />
              ) : (
                <select
                  id="opn-wh"
                  value={warehouseId}
                  onChange={(e) => {
                    setSelectedWarehouseId(e.target.value);
                    setPhysicalStock('');
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                >
                  {scopedState.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="opn-item" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('opn.field.item')}
              </label>
              <select
                id="opn-item"
                value={effectiveItemId}
                onChange={(e) => {
                  setItemId(e.target.value);
                  setPhysicalStock('');
                }}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              >
                {itemsInWarehouse.length === 0 ? (
                  <option value="">
                    {lang === 'id' ? 'Tidak ada barang di gudang ini' : 'No items in this warehouse'}
                  </option>
                ) : (
                  itemsInWarehouse.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} — {i.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#FAFBF7] border border-[#E4E6DC] p-3.5">
              <div>
                <div className="text-[11px] font-medium text-[#5E665F]">{t('opn.field.sys')}</div>
                <div className="text-lg font-bold font-mono text-[#252A26] tabular-nums mt-0.5">
                  {formatNumber(systemStock)}{' '}
                  <span className="text-xs font-normal text-[#5E665F]">{selectedItem?.unit ?? ''}</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-[#5E665F]">{t('opn.field.diff')}</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    discrepancy === null
                      ? 'text-[#788078]'
                      : discrepancy === 0
                      ? 'text-[#2D4525]'
                      : discrepancy < 0
                      ? 'text-[#8E2424]'
                      : 'text-[#1F4E66]'
                  }`}
                >
                  {discrepancy === null
                    ? '—'
                    : discrepancy > 0
                    ? `+${formatNumber(discrepancy)}`
                    : formatNumber(discrepancy)}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="opn-phys" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('opn.field.phys')} ({selectedItem?.unit ?? ''})
              </label>
              <input
                id="opn-phys"
                type="number"
                min={0}
                required
                value={physicalStock}
                onChange={(e) => setPhysicalStock(e.target.value)}
                placeholder={lang === 'id' ? 'Masukkan hasil hitung fisik...' : 'Enter physical count...'}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="opn-reason" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('opn.field.reason')} ({discrepancy !== null && discrepancy !== 0 ? t('opn.field.req') : t('opn.field.opt')})
              </label>
              <textarea
                id="opn-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  lang === 'id'
                    ? 'Misal: Susut timbang, kemasan rusak, salah pencatatan...'
                    : 'e.g. Weight loss, damaged packaging, recording error...'
                }
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium rounded-xl transition-colors"
            >
              {t('opn.submit')}
            </button>
          </form>
        </div>
      )}

      {/* History Table — full width for Kepala Gudang & Manajemen Gudang */}
      <div className={`${canSubmitOpname ? 'xl:col-span-8' : 'w-full'} bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden`}>
        <div className="p-5 border-b border-[#E4E6DC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#252A26]">{t('opn.hist.title')}</h2>
            <p className="text-xs text-[#5E665F] mt-0.5">
              {assignedWarehouse
                ? `${t('opn.hist.sub')} (${assignedWarehouse.name} · ${state.profile.role}).`
                : `${t('opn.hist.sub')} (${state.profile.role}).`}
            </p>
          </div>
          <span className="text-xs font-medium text-[#536B48]">
            {t('opn.authLabel')}: {state.profile.canAuthorizeAdjustment ? t('opn.authYes') : t('opn.authNo')}
          </span>
        </div>

        {(() => {
          const showActionColumn = state.profile.canAuthorizeAdjustment || !canSubmitOpname;
          return (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFBF7] border-b border-[#E4E6DC] text-xs font-semibold text-[#5E665F]">
                    <th className={`py-3 ${canSubmitOpname ? 'px-3' : 'px-4'} whitespace-nowrap`}>{lang === 'id' ? 'ID & Tanggal' : 'ID & Date'}</th>
                    <th className="py-3 px-2.5 whitespace-nowrap">{lang === 'id' ? 'Barang & Gudang' : 'Item & Warehouse'}</th>
                    <th className="py-3 px-2 text-right whitespace-nowrap">{lang === 'id' ? 'Sistem' : 'System'}</th>
                    <th className="py-3 px-2 text-right whitespace-nowrap">{lang === 'id' ? 'Fisik' : 'Physical'}</th>
                    <th className="py-3 px-2 text-right whitespace-nowrap">{lang === 'id' ? 'Selisih' : 'Diff'}</th>
                    <th className="py-3 px-2.5 whitespace-nowrap">{lang === 'id' ? 'Alasan' : 'Reason'}</th>
                    <th className={`py-3 ${showActionColumn ? 'px-3' : 'pl-2.5 pr-4'} whitespace-nowrap`}>{t('common.status')}</th>
                    {showActionColumn && (
                      <th className="py-3 px-4 text-right whitespace-nowrap">{t('common.action')}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F1EB] text-sm">
                  {scopedState.opnames.length === 0 ? (
                    <tr>
                      <td colSpan={showActionColumn ? 8 : 7} className="py-12 px-5 text-center text-sm text-[#5E665F]">
                        {t('opn.empty')}
                      </td>
                    </tr>
                  ) : (
                    scopedState.opnames.map((rec) => {
                      const item = state.items.find((i) => i.id === rec.itemId);
                      const wh = state.warehouses.find((w) => w.id === rec.warehouseId);
                      const shortWh = wh ? wh.name.replace(' Warehouse', '') : rec.warehouseId;
                      return (
                        <tr key={rec.id} className="hover:bg-[#FAFBF7] transition-colors">
                          <td className={`py-3.5 ${canSubmitOpname ? 'px-3' : 'px-4'} whitespace-nowrap`}>
                            <div className="font-mono text-xs font-medium text-[#24372D]">{rec.id}</div>
                            <div className="text-[11px] text-[#5E665F] tabular-nums">
                              {formatDisplayDate(rec.date, lang)}
                            </div>
                          </td>
                          <td className="py-3.5 px-2.5 whitespace-nowrap">
                            <div className="font-medium text-[#252A26]">{item?.name ?? rec.itemId}</div>
                            <div className="text-[11px] text-[#5E665F]" title={wh?.name}>{shortWh}</div>
                          </td>
                          <td className="py-3.5 px-2 text-right font-mono text-xs text-[#5E665F] tabular-nums">
                            {formatNumber(rec.systemStock)}
                          </td>
                          <td className="py-3.5 px-2 text-right font-mono text-xs font-semibold text-[#252A26] tabular-nums">
                            {formatNumber(rec.physicalStock)}
                          </td>
                          <td
                            className={`py-3.5 px-2 text-right font-mono text-xs font-semibold tabular-nums ${
                              rec.discrepancy === 0
                                ? 'text-[#2D4525]'
                                : rec.discrepancy < 0
                                ? 'text-[#8E2424]'
                                : 'text-[#1F4E66]'
                            }`}
                          >
                            {rec.discrepancy > 0 ? `+${formatNumber(rec.discrepancy)}` : formatNumber(rec.discrepancy)}
                          </td>
                          <td
                            className={`py-3.5 px-2.5 text-xs text-[#5E665F] truncate ${
                              canSubmitOpname ? 'max-w-[140px]' : 'max-w-[240px]'
                            }`}
                            title={rec.reason}
                          >
                            {rec.reason}
                          </td>
                          <td className={`py-3.5 ${showActionColumn ? 'px-3' : 'pl-2.5 pr-4'} whitespace-nowrap`}>
                            <StatusBadge status={rec.status} />
                          </td>
                          {showActionColumn && (
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {rec.status === 'Pending Review' ? (
                                <button
                                  type="button"
                                  disabled={!state.profile.canAuthorizeAdjustment}
                                  onClick={() => confirmOpnameAdjustment(rec.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#24372D] hover:bg-[#1B2A22] disabled:bg-[#CFD4C6] disabled:text-[#5E665F] disabled:cursor-not-allowed text-white text-xs font-medium transition-colors"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {t('opn.btn.adjust')}
                                </button>
                              ) : (
                                <span className="text-[11px] text-[#788078]">
                                  {rec.adjustedBy ?? (lang === 'id' ? 'Selesai' : 'Done')}
                                </span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
