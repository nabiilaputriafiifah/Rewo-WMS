import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useWms } from '../../context/WmsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  daysUntilDate,
  formatDateISO,
  formatDisplayDate,
  formatNumber,
  getBatchStatus,
  getStockStatus,
} from '../../utils/wmsLogic';
import { StatusBadge } from '../StatusBadge';

export const HeadDashboard: React.FC = () => {
  const { state, scopedState, assignedWarehouse, updateTransferStatus, confirmOpnameAdjustment } = useWms();
  const { lang, t } = useLanguage();
  const today = useMemo(() => formatDateISO(new Date()), []);
  const warningDays = scopedState.notificationSettings.expiryWarningDays;

  const requestedTransfers = useMemo(
    () => scopedState.transfers.filter((tr) => tr.status === 'Requested'),
    [scopedState.transfers]
  );

  const pendingOpnames = useMemo(
    () => scopedState.opnames.filter((op) => op.status === 'Pending Review'),
    [scopedState.opnames]
  );

  const inTransitCount = useMemo(
    () => scopedState.transfers.filter((tr) => tr.status === 'Shipped').length,
    [scopedState.transfers]
  );

  const lowStockCount = useMemo(
    () =>
      scopedState.stocks.filter((s) => getStockStatus(s.quantity, s.reorderPoint) !== 'In Stock').length,
    [scopedState.stocks]
  );

  const expiringList = useMemo(() => {
    return scopedState.batches
      .filter((b) => b.remainingQuantity > 0 && b.expiryDate)
      .map((b) => {
        const item = state.items.find((i) => i.id === b.itemId);
        const wh = state.warehouses.find((w) => w.id === b.warehouseId);
        const status = getBatchStatus(b.expiryDate, warningDays, today);
        const daysLeft = daysUntilDate(b.expiryDate, today);
        return { batch: b, item, wh, status, daysLeft };
      })
      .filter((row) => row.status === 'Expired' || row.status === 'Expiring Soon')
      .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999))
      .slice(0, 6);
  }, [scopedState.batches, state.items, state.warehouses, warningDays, today]);

  const localStockRows = useMemo(() => {
    return scopedState.stocks
      .map((s) => {
        const item = state.items.find((i) => i.id === s.itemId);
        const status = getStockStatus(s.quantity, s.reorderPoint);
        return { stock: s, item, status };
      })
      .filter((r) => r.item)
      .sort((a, b) => {
        const rank = { 'Out of Stock': 0, 'Low Stock': 1, 'In Stock': 2 };
        return rank[a.status] - rank[b.status];
      });
  }, [scopedState.stocks, state.items]);

  const totalPendingDecisions = requestedTransfers.length + pendingOpnames.length;

  return (
    <div className="space-y-6">
      {/* Decision Summary Bar */}
      <div className="rounded-2xl bg-[#EEF4D6] border border-[#D3DEAE] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#24372D] text-[#D5E3A0] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#24372D]">
              {totalPendingDecisions > 0
                ? lang === 'id'
                  ? `${totalPendingDecisions} permintaan menunggu keputusan & otorisasi Anda`
                  : `${totalPendingDecisions} requests awaiting your approval & sign-off`
                : lang === 'id'
                ? 'Seluruh persetujuan operasional telah selesai'
                : 'All operational approvals are up to date'}
            </div>
            <div className="text-xs text-[#3C4D34] mt-0.5">
              {assignedWarehouse
                ? lang === 'id'
                  ? `Cakupan lokasi: ${assignedWarehouse.name} (${assignedWarehouse.code}). Berwenang menyetujui transfer & otorisasi adjustment opname.`
                  : `Location scope: ${assignedWarehouse.name} (${assignedWarehouse.code}). Authorized to approve transfers & opname adjustments.`
                : lang === 'id'
                ? 'Berwenang menyetujui Transfer Gudang dan mengotorisasi Adjustment Stock Opname.'
                : 'Authorized to approve Warehouse Transfers and Stock Opname adjustments.'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/transfers"
            className="px-3.5 py-2 rounded-xl bg-[#24372D] hover:bg-[#1B2A22] text-white text-xs font-medium whitespace-nowrap"
          >
            {t('nav.transfers')}
          </Link>
          <Link
            to="/opname"
            className="px-3.5 py-2 rounded-xl bg-white border border-[#C9D69B] hover:bg-[#F7F7F2] text-[#24372D] text-xs font-medium whitespace-nowrap"
          >
            {t('nav.opname')}
          </Link>
        </div>
      </div>

      {/* Actionable KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: lang === 'id' ? 'Menunggu Persetujuan Transfer' : 'Transfers Awaiting Approval',
            value: requestedTransfers.length,
            sub: lang === 'id' ? 'Perlu tindakan Setujui / Tolak' : 'Needs Approve / Reject action',
            icon: ArrowLeftRight,
            to: '/transfers',
            tone: requestedTransfers.length > 0 ? 'warning' : 'default',
          },
          {
            label: lang === 'id' ? 'Opname Menunggu Otorisasi' : 'Opnames Awaiting Sign-off',
            value: pendingOpnames.length,
            sub: lang === 'id' ? 'Konfirmasi penyesuaian stok fisik' : 'Confirm physical stock adjustments',
            icon: ClipboardCheck,
            to: '/opname',
            tone: pendingOpnames.length > 0 ? 'warning' : 'default',
          },
          {
            label: lang === 'id' ? 'Transfer Dalam Perjalanan' : 'Transfers In-Transit',
            value: inTransitCount,
            sub: lang === 'id' ? 'Stok asal sudah dikurangi' : 'Source stock already deducted',
            icon: Truck,
            to: '/transfers',
            tone: 'info',
          },
          {
            label: lang === 'id' ? 'Peringatan Stok Minimum' : 'Low Stock Alerts',
            value: lowStockCount,
            sub: t('dash.kpi.lowSub'),
            icon: AlertTriangle,
            to: '/inventory',
            tone: lowStockCount > 0 ? 'critical' : 'default',
          },
        ].map(({ label, value, sub, icon: Icon, to, tone }) => (
          <Link
            key={label}
            to={to}
            className="bg-white rounded-2xl border border-[#E4E6DC] p-5 hover:border-[#C5CEB8] transition-all flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-2.5">
              <span className="text-[12.5px] font-medium text-[#5E665F] leading-snug">{label}</span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  tone === 'critical'
                    ? 'bg-[#FCEAEA] text-[#8E2424]'
                    : tone === 'warning'
                    ? 'bg-[#FEF3DC] text-[#8C5310]'
                    : tone === 'info'
                    ? 'bg-[#EBF3F7] text-[#1F4E66]'
                    : 'bg-[#EEF4D6] text-[#24372D]'
                }`}
              >
                <Icon className="w-[17px] h-[17px]" />
              </div>
            </div>
            <div className="mt-4">
              <div className="text-[28px] font-bold tracking-[-0.02em] text-[#252A26] leading-none tabular-nums">
                {formatNumber(value)}
              </div>
              <div className="text-xs text-[#5E665F] mt-2 truncate">{sub}</div>
            </div>
          </Link>
        ))}
      </section>

      {/* Primary Approval Queues */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Transfer Approval Queue */}
        <div className="bg-white rounded-2xl border border-[#E4E6DC] overflow-hidden">
          <div className="p-5 border-b border-[#E4E6DC] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#252A26]">
                {lang === 'id' ? 'Antrean Persetujuan Transfer' : 'Transfer Approval Queue'}
              </h2>
              <p className="text-xs text-[#5E665F] mt-0.5">
                {lang === 'id'
                  ? 'Setujui atau tolak permintaan perpindahan stok antargudang'
                  : 'Approve or reject inter-warehouse stock transfer requests'}
              </p>
            </div>
            <Link
              to="/transfers"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {requestedTransfers.length === 0 ? (
            <div className="py-12 px-5 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#536B48] mx-auto mb-2 opacity-70" />
              <div className="text-sm font-medium text-[#252A26]">
                {lang === 'id' ? 'Tidak ada transfer menunggu persetujuan.' : 'No transfers awaiting approval.'}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#F0F1EB]">
              {requestedTransfers.map((trf) => {
                const item = state.items.find((i) => i.id === trf.itemId);
                const src = state.warehouses.find((w) => w.id === trf.sourceWarehouseId);
                const dst = state.warehouses.find((w) => w.id === trf.destinationWarehouseId);
                return (
                  <div key={trf.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-[#24372D]">{trf.id}</span>
                        <StatusBadge status={trf.status} />
                        <span className="text-xs text-[#5E665F] tabular-nums">
                          {formatDisplayDate(trf.requestDate, lang)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#252A26] mt-1.5">
                        {item?.name ?? trf.itemId} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatNumber(trf.quantity)} {trf.unit}
                        </span>
                      </div>
                      <div className="text-xs text-[#5E665F] mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{src?.name.replace(' Warehouse', '') ?? trf.sourceWarehouseId}</span>
                        <ArrowRight className="w-3 h-3 text-[#78845A]" />
                        <span>{dst?.name.replace(' Warehouse', '') ?? trf.destinationWarehouseId}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t('common.by')}: {trf.requestedBy}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateTransferStatus(trf.id, 'Approved')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#24372D] hover:bg-[#1B2A22] text-white text-xs font-medium transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {t('trf.btn.approve')}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTransferStatus(trf.id, 'Rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#EFC3C3] bg-white hover:bg-[#FCEAEA] text-[#8E2424] text-xs font-medium transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        {t('trf.btn.reject')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Opname Authorization Queue */}
        <div className="bg-white rounded-2xl border border-[#E4E6DC] overflow-hidden">
          <div className="p-5 border-b border-[#E4E6DC] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#252A26]">
                {lang === 'id' ? 'Antrean Otorisasi Stock Opname' : 'Stock Opname Approval Queue'}
              </h2>
              <p className="text-xs text-[#5E665F] mt-0.5">
                {lang === 'id'
                  ? 'Tinjau selisih fisik lalu otorisasi penyesuaian stok sistem'
                  : 'Review physical variances and authorize system stock adjustments'}
              </p>
            </div>
            <Link
              to="/opname"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {pendingOpnames.length === 0 ? (
            <div className="py-12 px-5 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#536B48] mx-auto mb-2 opacity-70" />
              <div className="text-sm font-medium text-[#252A26]">
                {lang === 'id' ? 'Tidak ada selisih opname tertunda.' : 'No pending opname adjustments.'}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#F0F1EB]">
              {pendingOpnames.map((rec) => {
                const item = state.items.find((i) => i.id === rec.itemId);
                const wh = state.warehouses.find((w) => w.id === rec.warehouseId);
                return (
                  <div key={rec.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-[#24372D]">{rec.id}</span>
                        <StatusBadge status={rec.status} />
                        <span className="text-xs text-[#5E665F] tabular-nums">
                          {formatDisplayDate(rec.date, lang)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#252A26] mt-1.5">
                        {item?.name ?? rec.itemId} · {wh?.name.replace(' Warehouse', '') ?? rec.warehouseId}
                      </div>
                      <div className="text-xs text-[#5E665F] mt-0.5 tabular-nums">
                        {lang === 'id' ? 'Sistem' : 'System'}: <strong>{formatNumber(rec.systemStock)}</strong> →{' '}
                        {lang === 'id' ? 'Fisik' : 'Physical'}: <strong>{formatNumber(rec.physicalStock)}</strong>{' '}
                        (
                        <span
                          className={`font-mono font-semibold ${
                            rec.discrepancy < 0 ? 'text-[#8E2424]' : rec.discrepancy > 0 ? 'text-[#1F4E66]' : 'text-[#2D4525]'
                          }`}
                        >
                          {rec.discrepancy > 0 ? `+${formatNumber(rec.discrepancy)}` : formatNumber(rec.discrepancy)}
                        </span>
                        )
                      </div>
                      {rec.reason && (
                        <div className="text-[11px] text-[#788078] mt-1 italic truncate max-w-md">
                          “{rec.reason}”
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => confirmOpnameAdjustment(rec.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#536B48] hover:bg-[#445A3A] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t('opn.btn.adjust')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Operational Supervision Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E4E6DC] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#252A26]">
              {assignedWarehouse
                ? lang === 'id'
                  ? `Status Stok ${assignedWarehouse.name.replace(' Warehouse', '')}`
                  : `${assignedWarehouse.name.replace(' Warehouse', '')} Stock Watchlist`
                : lang === 'id'
                ? 'Status Stok Gudang'
                : 'Warehouse Stock Watchlist'}
            </h2>
            <Link
              to="/inventory"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('common.manage')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#F0F1EB]">
            {localStockRows.map(({ stock, item, status }) => (
              <div key={stock.id} className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#252A26] truncate">{item!.name}</div>
                  <div className="text-xs text-[#5E665F] flex items-center gap-2 flex-wrap tabular-nums">
                    <span className="font-mono">{item!.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatNumber(stock.quantity)} / ROP {formatNumber(stock.reorderPoint)} {item!.unit}
                    </span>
                  </div>
                </div>
                <StatusBadge status={status} />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E4E6DC] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#252A26]">{t('dash.exp.title')}</h2>
            <Link
              to="/batches"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#F0F1EB]">
            {expiringList.map(({ batch, item, wh, status, daysLeft }) => (
              <div key={batch.id} className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#252A26] truncate">
                    {item?.name ?? batch.itemId}
                  </div>
                  <div className="text-xs text-[#5E665F] mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono">{batch.batchNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{wh?.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatNumber(batch.remainingQuantity)} {item?.unit}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <StatusBadge status={status} />
                  <div className="text-[11px] text-[#5E665F] tabular-nums">
                    {daysLeft !== null && daysLeft < 0
                      ? `${t('common.daysAgoOver')} ${Math.abs(daysLeft)} ${t('common.days')}`
                      : `${daysLeft} ${t('common.daysLeft')}`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
