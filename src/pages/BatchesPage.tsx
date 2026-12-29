import React, { useMemo, useState } from 'react';
import { AlertTriangle, Search } from 'lucide-react';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { BatchStatus } from '../types/wms';
import {
  daysUntilDate,
  formatDateISO,
  formatDisplayDate,
  formatNumber,
  getBatchStatus,
} from '../utils/wmsLogic';
import { StatusBadge } from '../components/StatusBadge';

export const BatchesPage: React.FC = () => {
  const { state, scopedState, assignedWarehouse } = useWms();
  const { lang, t, tCategory, tStatus } = useLanguage();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BatchStatus>('ALL');
  const [warehouseFilter, setWarehouseFilter] = useState('ALL');

  const today = useMemo(() => formatDateISO(new Date()), []);
  const warningDays = scopedState.notificationSettings.expiryWarningDays;

  const enriched = useMemo(() => {
    return scopedState.batches
      .map((b) => {
        const item = state.items.find((i) => i.id === b.itemId);
        const wh = state.warehouses.find((w) => w.id === b.warehouseId);
        const status = getBatchStatus(b.expiryDate, warningDays, today);
        const daysLeft = daysUntilDate(b.expiryDate, today);
        return { batch: b, item, wh, status, daysLeft };
      })
      .sort((a, b) => {
        const order: Record<BatchStatus, number> = { Expired: 0, 'Expiring Soon': 1, Safe: 2 };
        if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999);
      });
  }, [scopedState.batches, state.items, state.warehouses, warningDays, today]);

  const counts = useMemo(() => {
    const active = enriched.filter((e) => e.batch.remainingQuantity > 0);
    return {
      total: active.length,
      safe: active.filter((e) => e.status === 'Safe').length,
      expiring: active.filter((e) => e.status === 'Expiring Soon').length,
      expired: active.filter((e) => e.status === 'Expired').length,
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (warehouseFilter !== 'ALL' && row.batch.warehouseId !== warehouseFilter) return false;
      if (q) {
        return (
          row.batch.batchNumber.toLowerCase().includes(q) ||
          (row.item?.name.toLowerCase().includes(q) ?? false) ||
          (row.wh?.name.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [enriched, search, statusFilter, warehouseFilter]);

  return (
    <div className="space-y-5">
      {/* Alert banner when expiring/expired batches exist */}
      {(counts.expired > 0 || counts.expiring > 0) && (
        <div className="rounded-2xl bg-[#FEF3DC] border border-[#F2D59B] px-5 py-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#8C5310] shrink-0 mt-0.5" />
          <div className="text-sm text-[#6B3E0B] leading-relaxed">
            <strong>{t('bat.bannerTitle')}</strong> {t('bat.bannerText1')}{' '}
            <strong className="tabular-nums">{counts.expired}</strong> {t('bat.bannerText2')}{' '}
            <strong className="tabular-nums">{counts.expiring}</strong> {t('bat.bannerText3')}{' '}
            {warningDays} {t('bat.bannerText4')}
          </div>
        </div>
      )}

      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { key: 'ALL' as const, label: t('bat.stat.total'), value: counts.total, sub: t('bat.stat.totalSub') },
          { key: 'Safe' as const, label: tStatus('Safe'), value: counts.safe, sub: `${t('bat.stat.safeSub')} ${warningDays} ${t('common.days')}` },
          { key: 'Expiring Soon' as const, label: tStatus('Expiring Soon'), value: counts.expiring, sub: `${t('bat.stat.expSub')} ${warningDays} ${t('common.days')}` },
          { key: 'Expired' as const, label: tStatus('Expired'), value: counts.expired, sub: t('bat.stat.overSub') },
        ].map((card) => {
          const active = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
              className={`text-left rounded-2xl border px-5 py-4 transition-all ${
                active
                  ? 'bg-[#24372D] border-[#24372D] text-white'
                  : 'bg-white border-[#E4E6DC] text-[#252A26] hover:border-[#C5CEB8]'
              }`}
            >
              <div className={`text-xs font-medium ${active ? 'text-[#D5E3A0]' : 'text-[#5E665F]'}`}>
                {card.label}
              </div>
              <div className="text-2xl font-bold mt-1 tabular-nums">{card.value}</div>
              <div className={`text-[11px] mt-1 ${active ? 'text-white/75' : 'text-[#788078]'}`}>
                {card.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#E4E6DC] flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[#788078] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Cari nomor batch atau nama barang...'
                  : 'Search batch number or item name...'
              }
              aria-label={t('common.batch')}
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
              aria-label={t('common.warehouse')}
              className="px-3 py-2 text-sm bg-white border border-[#E4E6DC] rounded-xl text-[#252A26] focus:border-[#536B48] focus:outline-none"
            >
              <option value="ALL">{t('common.allWarehouses')}</option>
              {scopedState.warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | BatchStatus)}
            aria-label={t('common.status')}
            className="px-3 py-2 text-sm bg-white border border-[#E4E6DC] rounded-xl text-[#252A26] focus:border-[#536B48] focus:outline-none"
          >
            <option value="ALL">{t('common.allStatus')}</option>
            <option value="Safe">{tStatus('Safe')}</option>
            <option value="Expiring Soon">{tStatus('Expiring Soon')}</option>
            <option value="Expired">{tStatus('Expired')}</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFBF7] border-b border-[#E4E6DC] text-xs font-semibold text-[#5E665F]">
                <th className="py-3 px-5 whitespace-nowrap">{t('common.batch')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('inv.col.name')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('common.warehouse')}</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">{t('bat.col.init')}</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">{t('bat.col.rem')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('bat.col.rec')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('bat.col.exp')}</th>
                <th className="py-3 px-5 whitespace-nowrap">{t('common.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1EB] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-5 text-center text-sm text-[#5E665F]">
                    {t('bat.empty')}
                  </td>
                </tr>
              ) : (
                filtered.map(({ batch, item, wh, status, daysLeft }) => {
                  const shortWh = wh ? wh.name.replace(' Warehouse', '') : batch.warehouseId;
                  return (
                    <tr key={batch.id} className="hover:bg-[#FAFBF7] transition-colors">
                      <td className="py-3.5 px-5 font-mono text-xs font-medium text-[#24372D] whitespace-nowrap">
                        {batch.batchNumber}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[#252A26]">{item?.name ?? batch.itemId}</div>
                        <div className="text-[11px] text-[#5E665F]">
                          {item ? tCategory(item.category) : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#252A26] whitespace-nowrap" title={wh?.name}>
                        {shortWh}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-[#5E665F] tabular-nums whitespace-nowrap">
                        {formatNumber(batch.initialQuantity)} {item?.unit ?? ''}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-[#252A26] tabular-nums whitespace-nowrap">
                        {formatNumber(batch.remainingQuantity)} {item?.unit ?? ''}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#5E665F] whitespace-nowrap tabular-nums">
                        {formatDisplayDate(batch.receivedDate, lang)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-xs text-[#252A26] tabular-nums">
                          {formatDisplayDate(batch.expiryDate, lang)}
                        </div>
                        {batch.expiryDate && daysLeft !== null && (
                          <div className="text-[11px] text-[#788078] tabular-nums">
                            {daysLeft < 0
                              ? `${t('common.daysAgoOver')} ${Math.abs(daysLeft)} ${t('common.days')}`
                              : `${daysLeft} ${t('common.daysLeft')}`}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <StatusBadge status={status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
