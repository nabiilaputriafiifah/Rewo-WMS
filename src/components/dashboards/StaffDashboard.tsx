import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { useWms } from '../../context/WmsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  daysUntilDate,
  formatDateISO,
  formatDisplayDate,
  formatNumber,
  getBatchStatus,
} from '../../utils/wmsLogic';
import { StatusBadge } from '../StatusBadge';

export const StaffDashboard: React.FC = () => {
  const { state, scopedState, assignedWarehouse, updateTransferStatus } = useWms();
  const { lang, t } = useLanguage();
  const today = useMemo(() => formatDateISO(new Date()), []);
  const warningDays = scopedState.notificationSettings.expiryWarningDays;

  const todayStats = useMemo(() => {
    const inToday = scopedState.inbound.filter((tx) => tx.date === today);
    const outToday = scopedState.outbound.filter((tx) => tx.date === today);
    const readyToShip = scopedState.transfers.filter((tr) => tr.status === 'Approved');
    const readyToReceive = scopedState.transfers.filter((tr) => tr.status === 'Shipped');
    const waitingHead =
      scopedState.transfers.filter((tr) => tr.status === 'Requested').length +
      scopedState.opnames.filter((op) => op.status === 'Pending Review').length;

    return {
      inCount: inToday.length,
      inQty: inToday.reduce((sum, tx) => sum + tx.quantity, 0),
      outCount: outToday.length,
      outQty: outToday.reduce((sum, tx) => sum + tx.quantity, 0),
      readyToShip,
      readyToReceive,
      waitingHead,
    };
  }, [scopedState.inbound, scopedState.outbound, scopedState.transfers, scopedState.opnames, today]);

  const executionQueue = useMemo(
    () => [...todayStats.readyToShip, ...todayStats.readyToReceive],
    [todayStats.readyToShip, todayStats.readyToReceive]
  );

  const recentLogs = useMemo(() => {
    const inRows = scopedState.inbound.map((tx) => {
      const item = state.items.find((i) => i.id === tx.itemId);
      const wh = state.warehouses.find((w) => w.id === tx.warehouseId);
      return {
        id: tx.id,
        date: tx.date,
        kind: 'in' as const,
        itemName: item?.name ?? tx.itemId,
        whName: wh?.name.replace(' Warehouse', '') ?? tx.warehouseId,
        qtyText: `+${formatNumber(tx.quantity)} ${tx.unit}`,
        note: tx.batchNumber,
        route: '/inbound',
      };
    });
    const outRows = scopedState.outbound.map((tx) => {
      const item = state.items.find((i) => i.id === tx.itemId);
      const wh = state.warehouses.find((w) => w.id === tx.warehouseId);
      return {
        id: tx.id,
        date: tx.date,
        kind: 'out' as const,
        itemName: item?.name ?? tx.itemId,
        whName: wh?.name.replace(' Warehouse', '') ?? tx.warehouseId,
        qtyText: `-${formatNumber(tx.quantity)} ${tx.unit}`,
        note: tx.bundledPackaging
          ? `${tx.batchNumber} (+${formatNumber(tx.bundledPackaging.quantity)} pkg)`
          : tx.batchNumber,
        route: '/outbound',
      };
    });
    return [...inRows, ...outRows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  }, [scopedState.inbound, scopedState.outbound, state.items, state.warehouses]);

  const flaggedBatches = useMemo(() => {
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
      .slice(0, 5);
  }, [scopedState.batches, state.items, state.warehouses, warningDays, today]);

  return (
    <div className="space-y-6">
      {/* Daily Quick Action Bar */}
      <div className="bg-white rounded-2xl border border-[#E4E6DC] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#252A26]">
            {lang === 'id' ? 'Aksi Cepat Operasional Harian' : 'Daily Quick Recording Actions'}
          </h2>
          <p className="text-xs text-[#5E665F] mt-0.5">
            {assignedWarehouse
              ? lang === 'id'
                ? `${assignedWarehouse.name} (${assignedWarehouse.code}) — Catat barang masuk, keluar, dan hitung fisik opname.`
                : `${assignedWarehouse.name} (${assignedWarehouse.code}) — Record receipts, dispatches, and physical stock counts.`
              : lang === 'id'
              ? 'Catat penerimaan, pengeluaran dengan batch manual, atau input hasil hitung fisik opname.'
              : 'Record receipts, manual-batch dispatches, or submit physical stock opname counts.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/inbound"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <ArrowDownToLine className="w-4 h-4" />
            {lang === 'id' ? 'Catat Barang Masuk' : 'Record Inbound'}
          </Link>
          <Link
            to="/outbound"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#536B48] hover:bg-[#445A3A] text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <ArrowUpFromLine className="w-4 h-4" />
            {lang === 'id' ? 'Catat Barang Keluar' : 'Record Outbound'}
          </Link>
          <Link
            to="/opname"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F3F4EE] hover:bg-[#E8EADF] text-[#24372D] text-sm font-medium border border-[#DCE0D2] transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4" />
            {lang === 'id' ? 'Input Stock Opname' : 'Submit Opname'}
          </Link>
        </div>
      </div>

      {/* Staff KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: lang === 'id' ? 'Barang Masuk Hari Ini' : 'Inbound Today',
            value: todayStats.inCount,
            sub: `${formatNumber(todayStats.inQty)} unit ${lang === 'id' ? 'diterima' : 'received'}`,
            icon: ArrowDownToLine,
            tone: 'default',
          },
          {
            label: lang === 'id' ? 'Barang Keluar Hari Ini' : 'Outbound Today',
            value: todayStats.outCount,
            sub: `${formatNumber(todayStats.outQty)} unit ${lang === 'id' ? 'dikeluarkan' : 'dispatched'}`,
            icon: ArrowUpFromLine,
            tone: 'default',
          },
          {
            label: lang === 'id' ? 'Tugas Kirim / Terima Transfer' : 'Transfer Execution Tasks',
            value: executionQueue.length,
            sub: `${todayStats.readyToShip.length} ${lang === 'id' ? 'siap kirim' : 'to ship'} · ${todayStats.readyToReceive.length} ${lang === 'id' ? 'siap terima' : 'to receive'}`,
            icon: Truck,
            tone: executionQueue.length > 0 ? 'info' : 'default',
          },
          {
            label: lang === 'id' ? 'Menunggu Kepala Gudang' : 'Awaiting WH Head',
            value: todayStats.waitingHead,
            sub: lang === 'id' ? 'Transfer & selisih opname diajukan' : 'Submitted transfers & opnames',
            icon: Clock,
            tone: todayStats.waitingHead > 0 ? 'warning' : 'default',
          },
        ].map(({ label, value, sub, icon: Icon, tone }) => (
          <div
            key={label}
            className="bg-white rounded-2xl border border-[#E4E6DC] p-5 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-2.5">
              <span className="text-[12.5px] font-medium text-[#5E665F] leading-snug">{label}</span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  tone === 'warning'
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
          </div>
        ))}
      </section>

      {/* Transfer Execution Queue + Batch Picking Watchlist */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E4E6DC] overflow-hidden">
          <div className="p-5 border-b border-[#E4E6DC] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#252A26]">
                {lang === 'id' ? 'Tugas Eksekusi Transfer Gudang' : 'Transfer Execution Tasks'}
              </h2>
              <p className="text-xs text-[#5E665F] mt-0.5">
                {lang === 'id'
                  ? 'Proses barang yang sudah disetujui Kepala Gudang atau konfirmasi kedatangan'
                  : 'Dispatch approved transfers or confirm incoming deliveries'}
              </p>
            </div>
            <Link
              to="/transfers"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {executionQueue.length === 0 ? (
            <div className="py-12 px-5 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#536B48] mx-auto mb-2 opacity-70" />
              <div className="text-sm font-medium text-[#252A26]">
                {lang === 'id'
                  ? 'Tidak ada tugas pengiriman atau penerimaan transfer saat ini.'
                  : 'No transfer dispatch or receiving tasks right now.'}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#F0F1EB]">
              {executionQueue.map((trf) => {
                const item = state.items.find((i) => i.id === trf.itemId);
                const src = state.warehouses.find((w) => w.id === trf.sourceWarehouseId);
                const dst = state.warehouses.find((w) => w.id === trf.destinationWarehouseId);
                return (
                  <div key={trf.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-[#24372D]">{trf.id}</span>
                        <StatusBadge status={trf.status} />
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
                        <span className="font-mono">{trf.batchNumber}</span>
                      </div>
                    </div>
                    {trf.status === 'Approved' ? (
                      <button
                        type="button"
                        onClick={() => updateTransferStatus(trf.id, 'Shipped')}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F4E66] hover:bg-[#163B4D] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        {t('trf.btn.ship')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateTransferStatus(trf.id, 'Received')}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#536B48] hover:bg-[#445A3A] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        {t('trf.btn.receive')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E4E6DC] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#252A26]">
                {lang === 'id' ? 'Panduan Batch Saat Pengeluaran' : 'Batch Picking Watchlist'}
              </h2>
            </div>
            <Link
              to="/batches"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#F0F1EB]">
            {flaggedBatches.map(({ batch, item, wh, status, daysLeft }) => (
              <div key={batch.id} className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#252A26] truncate">
                    {item?.name ?? batch.itemId}
                  </div>
                  <div className="text-xs text-[#5E665F] mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono font-medium">{batch.batchNumber}</span>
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

      {/* Recent Recording Log */}
      <section className="bg-white rounded-2xl border border-[#E4E6DC] p-6 overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#252A26]">
            {lang === 'id' ? 'Riwayat Pencatatan Masuk & Keluar Terbaru' : 'Recent Inbound & Outbound Log'}
          </h2>
          <Link
            to="/inventory"
            className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            {lang === 'id' ? 'Cek Stok Inventaris' : 'Check Stock'} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E6DC] text-xs font-medium text-[#5E665F]">
                <th className="py-2.5 pr-3">{t('common.date')}</th>
                <th className="py-2.5 px-3">{t('dash.recent.idType')}</th>
                <th className="py-2.5 px-3">{t('common.item')}</th>
                <th className="py-2.5 px-3">{t('common.warehouse')}</th>
                <th className="py-2.5 px-3">{t('common.batch')}</th>
                <th className="py-2.5 pl-3 text-right">{t('common.qty')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1EB] text-sm">
              {recentLogs.map((row) => (
                <tr key={row.id} className="hover:bg-[#FAFBF7] transition-colors">
                  <td className="py-3 pr-3 text-xs text-[#5E665F] whitespace-nowrap tabular-nums">
                    {formatDisplayDate(row.date, lang)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <Link to={row.route} className="font-mono text-xs font-medium text-[#24372D] hover:underline block">
                      {row.id}
                    </Link>
                    <span className="text-[11px] text-[#5E665F]">
                      {row.kind === 'in'
                        ? lang === 'id' ? 'Barang Masuk' : 'Inbound'
                        : lang === 'id' ? 'Barang Keluar' : 'Outbound'}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-medium text-[#252A26] whitespace-nowrap">{row.itemName}</td>
                  <td className="py-3 px-3 text-xs text-[#5E665F] whitespace-nowrap">{row.whName}</td>
                  <td className="py-3 px-3 font-mono text-xs text-[#5E665F] whitespace-nowrap">{row.note}</td>
                  <td
                    className={`py-3 pl-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                      row.kind === 'in' ? 'text-[#2D4525]' : 'text-[#8C5310]'
                    }`}
                  >
                    {row.qtyText}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
