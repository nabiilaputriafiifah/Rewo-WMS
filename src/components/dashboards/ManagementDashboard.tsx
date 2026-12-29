import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useWms } from '../../context/WmsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  addDaysISO,
  daysUntilDate,
  formatDateISO,
  formatNumber,
  getBatchStatus,
  getStockStatus,
} from '../../utils/wmsLogic';
import { StatusBadge } from '../StatusBadge';
import { ItemCategory } from '../../types/wms';

const CATEGORY_COLORS = [
  '#24372D',
  '#536B48',
  '#78845A',
  '#9FA87B',
  '#C2CE8B',
  '#D5E3A0',
];

export const ManagementDashboard: React.FC = () => {
  const { state } = useWms();
  const { lang, t, tCategory } = useLanguage();
  const today = useMemo(() => formatDateISO(new Date()), []);
  const warningDays = state.notificationSettings.expiryWarningDays;

  const summary = useMemo(() => {
    const inStockCount = state.stocks.filter(
      (s) => getStockStatus(s.quantity, s.reorderPoint) === 'In Stock'
    ).length;
    const lowStockCount = state.stocks.length - inStockCount;
    const healthPct =
      state.stocks.length > 0 ? Math.round((inStockCount / state.stocks.length) * 100) : 100;
    const totalUnits = state.stocks.reduce((sum, s) => sum + s.quantity, 0);
    const expiringCount = state.batches.filter((b) => {
      if (b.remainingQuantity <= 0) return false;
      const st = getBatchStatus(b.expiryDate, warningDays, today);
      return st === 'Expiring Soon' || st === 'Expired';
    }).length;
    const expiredCount = state.batches.filter(
      (b) => b.remainingQuantity > 0 && getBatchStatus(b.expiryDate, warningDays, today) === 'Expired'
    ).length;
    const pendingOpname = state.opnames.filter((o) => o.status === 'Pending Review').length;
    const inTransitCount = state.transfers.filter((tr) => tr.status === 'Shipped').length;
    const pendingTransfer = state.transfers.filter((tr) => tr.status === 'Requested').length;

    return {
      totalItems: state.items.length,
      totalUnits,
      totalWarehouses: state.warehouses.length,
      lowStockCount,
      healthPct,
      expiringCount,
      expiredCount,
      pendingOpname,
      inTransitCount,
      pendingTransfer,
    };
  }, [state, today, warningDays]);

  const movementData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDaysISO(today, -(6 - i)));
    const inLabel = lang === 'id' ? 'Masuk' : 'Inbound';
    const outLabel = lang === 'id' ? 'Keluar' : 'Outbound';
    return days.map((iso) => {
      const inboundTotal = state.inbound
        .filter((tx) => tx.date === iso)
        .reduce((sum, tx) => sum + tx.quantity, 0);
      const outboundTotal = state.outbound
        .filter((tx) => tx.date === iso)
        .reduce((sum, tx) => sum + tx.quantity, 0);
      const [, m, d] = iso.split('-');
      return {
        date: `${Number(d)}/${Number(m)}`,
        [inLabel]: inboundTotal,
        [outLabel]: outboundTotal,
      };
    });
  }, [state.inbound, state.outbound, today, lang]);

  const inKey = lang === 'id' ? 'Masuk' : 'Inbound';
  const outKey = lang === 'id' ? 'Keluar' : 'Outbound';

  const categoryData = useMemo(() => {
    const totals = new Map<ItemCategory, number>();
    for (const s of state.stocks) {
      const item = state.items.find((i) => i.id === s.itemId);
      if (!item) continue;
      totals.set(item.category, (totals.get(item.category) ?? 0) + s.quantity);
    }
    return Array.from(totals.entries())
      .map(([cat, value]) => ({ cat, name: tCategory(cat), value }))
      .sort((a, b) => b.value - a.value);
  }, [state.stocks, state.items, tCategory]);

  const totalCategoryUnits = useMemo(
    () => categoryData.reduce((sum, d) => sum + d.value, 0),
    [categoryData]
  );

  const warehouseSummary = useMemo(() => {
    return state.warehouses.map((wh) => {
      const whStocks = state.stocks.filter((s) => s.warehouseId === wh.id);
      const totalUnits = whStocks.reduce((sum, s) => sum + s.quantity, 0);
      const alertCount = whStocks.filter(
        (s) => getStockStatus(s.quantity, s.reorderPoint) !== 'In Stock'
      ).length;
      const inStockCount = whStocks.length - alertCount;
      const healthPct = whStocks.length > 0 ? Math.round((inStockCount / whStocks.length) * 100) : 100;
      return {
        warehouse: wh,
        shortName: wh.name.replace(' Warehouse', '').replace('Packing & Finished Goods', 'PFG'),
        skuCount: whStocks.length,
        totalUnits,
        alertCount,
        healthPct,
      };
    });
  }, [state.warehouses, state.stocks]);

  const criticalStockList = useMemo(() => {
    return state.stocks
      .map((s) => {
        const item = state.items.find((i) => i.id === s.itemId);
        const wh = state.warehouses.find((w) => w.id === s.warehouseId);
        const status = getStockStatus(s.quantity, s.reorderPoint);
        const ratio = s.reorderPoint > 0 ? s.quantity / s.reorderPoint : s.quantity;
        return { stock: s, item, wh, status, ratio };
      })
      .filter((row) => row.item && row.wh && row.status !== 'In Stock')
      .sort((a, b) => a.ratio - b.ratio)
      .slice(0, 6);
  }, [state.stocks, state.items, state.warehouses]);

  const highRiskBatches = useMemo(() => {
    return state.batches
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
  }, [state.batches, state.items, state.warehouses, warningDays, today]);

  const kpiCards = [
    {
      label: lang === 'id' ? 'Total Unit Tersimpan' : 'Total Stored Units',
      value: formatNumber(summary.totalUnits),
      sub: `${summary.totalItems} SKU · ${state.stocks.length} ${lang === 'id' ? 'entri' : 'entries'}`,
      icon: Boxes,
      to: '/inventory',
      tone: 'default' as const,
    },
    {
      label: t('dash.kpi.warehouses'),
      value: formatNumber(summary.totalWarehouses),
      sub: t('dash.kpi.warehousesSub'),
      icon: Warehouse,
      to: '/settings',
      tone: 'default' as const,
    },
    {
      label: lang === 'id' ? 'Kesehatan Stok' : 'Stock Health Rate',
      value: `${summary.healthPct}%`,
      sub: lang === 'id' ? 'SKU berada di atas ROP' : 'SKUs above reorder point',
      icon: CheckCircle2,
      to: '/inventory',
      tone: summary.healthPct >= 80 ? ('default' as const) : ('warning' as const),
    },
    {
      label: t('dash.kpi.low'),
      value: formatNumber(summary.lowStockCount),
      sub: t('dash.kpi.lowSub'),
      icon: AlertTriangle,
      to: '/inventory',
      tone: summary.lowStockCount > 0 ? ('warning' as const) : ('default' as const),
    },
    {
      label: t('dash.kpi.exp'),
      value: formatNumber(summary.expiringCount),
      sub: `${summary.expiredCount} ${lang === 'id' ? 'sudah kedaluwarsa' : 'expired'}`,
      icon: CalendarClock,
      to: '/batches',
      tone: summary.expiringCount > 0 ? ('critical' as const) : ('default' as const),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map(({ label, value, sub, icon: Icon, to, tone }) => (
          <Link
            key={label}
            to={to}
            className="group bg-white rounded-2xl border border-[#E4E6DC] p-5 hover:border-[#C5CEB8] hover:shadow-sm transition-all flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-2.5">
              <span className="text-[12.5px] font-medium text-[#5E665F] leading-snug">{label}</span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  tone === 'critical'
                    ? 'bg-[#FCEAEA] text-[#8E2424]'
                    : tone === 'warning'
                    ? 'bg-[#FEF3DC] text-[#8C5310]'
                    : 'bg-[#EEF4D6] text-[#24372D]'
                }`}
              >
                <Icon className="w-[17px] h-[17px]" />
              </div>
            </div>
            <div className="mt-4 pt-0.5">
              <div className="text-[28px] font-bold tracking-[-0.02em] text-[#252A26] leading-none tabular-nums">
                {value}
              </div>
              <div className="text-xs text-[#5E665F] mt-2 truncate">{sub}</div>
            </div>
          </Link>
        ))}
      </section>

      {/* Strategic Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E4E6DC] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#252A26]">
                {t('dash.chart.movementTitle')}
              </h2>
              <p className="text-xs text-[#5E665F] mt-0.5">
                {lang === 'id'
                  ? 'Tren arus barang perusahaan dalam 7 hari terakhir'
                  : 'Company-wide stock flow trend over the last 7 days'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#5E665F]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#24372D]" />
                {inKey}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#9FB27B]" />
                {outKey}
              </span>
            </div>
          </div>
          <div className="h-[265px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={movementData} barGap={6} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEEE5" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#5E665F', fontSize: 12 }}
                  axisLine={{ stroke: '#E4E6DC' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#5E665F', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : v)}
                />
                <Tooltip
                  cursor={{ fill: '#F7F7F2' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E4E6DC',
                    borderRadius: '12px',
                    fontSize: '12px',
                    boxShadow: '0 8px 24px rgba(36, 55, 45, 0.08)',
                  }}
                  formatter={(value: unknown) => formatNumber(Number(value))}
                />
                <Bar dataKey={inKey} fill="#24372D" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey={outKey} fill="#9FB27B" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E4E6DC] p-6 flex flex-col">
          <div>
            <h2 className="text-base font-semibold text-[#252A26]">
              {t('dash.chart.catTitle')}
            </h2>
            <p className="text-xs text-[#5E665F] mt-0.5">{t('dash.chart.catSub')}</p>
          </div>
          <div className="relative h-[180px] w-full mt-3">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={54}
                  outerRadius={78}
                  paddingAngle={2}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                >
                  {categoryData.map((entry, index) => (
                    <Cell
                      key={entry.cat}
                      fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E4E6DC',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => `${formatNumber(Number(value))} unit`}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] font-medium text-[#5E665F]">
                {t('dash.chart.totalUnit')}
              </span>
              <span className="text-base font-bold text-[#252A26] font-mono tabular-nums leading-tight mt-0.5">
                {formatNumber(totalCategoryUnits)}
              </span>
            </div>
          </div>
          <div className="mt-auto space-y-2 pt-2">
            {categoryData.map((cat, idx) => {
              const pct = totalCategoryUnits > 0 ? Math.round((cat.value / totalCategoryUnits) * 100) : 0;
              return (
                <div key={cat.cat} className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                    />
                    <span className="text-[#252A26] truncate">{cat.name}</span>
                  </div>
                  <span className="font-mono text-[#5E665F] tabular-nums shrink-0">
                    {formatNumber(cat.value)} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Warehouse Comparison + Governance Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E4E6DC] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#252A26]">
                {lang === 'id' ? 'Perbandingan Stok 7 Gudang' : '7-Warehouse Stock Comparison'}
              </h2>
              <p className="text-xs text-[#5E665F] mt-0.5">
                {lang === 'id'
                  ? 'Volume unit tersimpan dan rasio kesehatan ROP per lokasi'
                  : 'Stored volume and ROP health score per site'}
              </p>
            </div>
            <Link
              to="/reports"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('dash.recent.reports')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={warehouseSummary}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEEE5" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#5E665F', fontSize: 11 }}
                  axisLine={{ stroke: '#E4E6DC' }}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={68}
                  tick={{ fill: '#252A26', fontSize: 12, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F7F7F2' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E4E6DC',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [
                    `${formatNumber(Number(value))} unit`,
                    lang === 'id' ? 'Total Stok' : 'Total Stock',
                  ]}
                />
                <Bar dataKey="totalUnits" radius={[0, 6, 6, 0]} maxBarSize={20}>
                  {warehouseSummary.map((entry) => (
                    <Cell
                      key={entry.warehouse.id}
                      fill={entry.alertCount > 0 ? '#78845A' : '#24372D'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E4E6DC] p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#252A26]">
              {lang === 'id' ? 'Ringkasan Pengawasan Operasional' : 'Operational Oversight Snapshot'}
            </h2>
            <p className="text-xs text-[#5E665F] mt-0.5">
              {lang === 'id'
                ? 'Status alur persetujuan yang ditangani Kepala Gudang'
                : 'Workflow items managed by Warehouse Head'}
            </p>
            <div className="divide-y divide-[#F0F1EB] mt-4">
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#FEF3DC] text-[#8C5310] flex items-center justify-center shrink-0">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#252A26]">
                      {lang === 'id' ? 'Transfer Menunggu Persetujuan' : 'Transfers Awaiting Approval'}
                    </div>
                    <div className="text-xs text-[#5E665F]">
                      {lang === 'id' ? 'Ditinjau Kepala Gudang' : 'Reviewed by Warehouse Head'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-lg font-bold text-[#252A26] tabular-nums">
                  {summary.pendingTransfer}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EBF3F7] text-[#1F4E66] flex items-center justify-center shrink-0">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#252A26]">
                      {lang === 'id' ? 'Transfer Dalam Pengiriman' : 'Transfers In-Transit'}
                    </div>
                    <div className="text-xs text-[#5E665F]">
                      {lang === 'id' ? 'Sedang menuju gudang tujuan' : 'En route to destination'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-lg font-bold text-[#252A26] tabular-nums">
                  {summary.inTransitCount}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEAEA] text-[#8E2424] flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#252A26]">
                      {lang === 'id' ? 'Selisih Stock Opname Tertunda' : 'Pending Opname Adjustments'}
                    </div>
                    <div className="text-xs text-[#5E665F]">
                      {lang === 'id' ? 'Menunggu otorisasi penyesuaian' : 'Awaiting adjustment sign-off'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-lg font-bold text-[#252A26] tabular-nums">
                  {summary.pendingOpname}
                </span>
              </div>
            </div>
          </div>
          <Link
            to="/reports"
            className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {lang === 'id' ? 'Buka Laporan Lengkap Perusahaan' : 'Open Company-Wide Reports'}
          </Link>
        </div>
      </section>

      {/* Audit Exception Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E4E6DC] p-6 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#252A26]">
              {lang === 'id' ? 'Stok Kritis Perusahaan (Di Bawah ROP)' : 'Critical Company Stock (Below ROP)'}
            </h2>
            <Link
              to="/inventory"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E6DC] text-xs font-medium text-[#5E665F]">
                  <th className="py-2.5 pr-3">{t('common.item')}</th>
                  <th className="py-2.5 px-3">{t('common.warehouse')}</th>
                  <th className="py-2.5 px-3 text-right">{t('inv.col.stock')}</th>
                  <th className="py-2.5 px-3 text-right">ROP</th>
                  <th className="py-2.5 pl-3 text-right">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1EB] text-sm">
                {criticalStockList.map(({ stock, item, wh, status }) => (
                  <tr key={stock.id} className="hover:bg-[#FAFBF7] transition-colors">
                    <td className="py-3 pr-3">
                      <div className="font-medium text-[#252A26] whitespace-nowrap">{item!.name}</div>
                      <div className="text-xs text-[#5E665F] font-mono">{item!.code}</div>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#5E665F] whitespace-nowrap">
                      {wh!.name.replace(' Warehouse', '')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-medium text-[#252A26] tabular-nums whitespace-nowrap">
                      {formatNumber(stock.quantity)} {item!.unit}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#5E665F] tabular-nums whitespace-nowrap">
                      {formatNumber(stock.reorderPoint)}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <StatusBadge status={status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E4E6DC] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#252A26]">
              {lang === 'id' ? 'Batch Risiko Kedaluwarsa' : 'High-Risk Expiring Batches'}
            </h2>
            <Link
              to="/batches"
              className="text-xs font-medium text-[#536B48] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#F0F1EB]">
            {highRiskBatches.map(({ batch, item, wh, status, daysLeft }) => (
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
