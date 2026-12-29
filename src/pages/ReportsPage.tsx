import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  exportToCsv,
  formatDateISO,
  formatDisplayDate,
  formatNumber,
  getBatchStatus,
  getStockStatus,
} from '../utils/wmsLogic';
import { StatusBadge } from '../components/StatusBadge';

type ReportTab =
  | 'inventory'
  | 'inbound'
  | 'outbound'
  | 'transfer'
  | 'low_stock'
  | 'batch'
  | 'opname';

const TAB_IDS: ReportTab[] = [
  'inventory',
  'inbound',
  'outbound',
  'transfer',
  'low_stock',
  'batch',
  'opname',
];

export const ReportsPage: React.FC = () => {
  const { state, scopedState, assignedWarehouse, pushToast } = useWms();
  const { lang, t, tCategory, tOutboundType, tStatus } = useLanguage();
  const [activeTab, setActiveTab] = useState<ReportTab>('inventory');
  const [warehouseFilter, setWarehouseFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const inRange = (iso: string) => {
    if (dateFrom && iso < dateFrom) return false;
    if (dateTo && iso > dateTo) return false;
    return true;
  };

  const today = formatDateISO(new Date());
  const warningDays = state.notificationSettings.expiryWarningDays;

  const tableData = useMemo(() => {
    const getItem = (id: string) => state.items.find((i) => i.id === id);
    const getWh = (id: string) => state.warehouses.find((w) => w.id === id);
    const shortWh = (id: string) => {
      const wh = getWh(id);
      return wh ? wh.name.replace(' Warehouse', '') : id;
    };

    switch (activeTab) {
      case 'inventory': {
        const rows = scopedState.stocks
          .filter((s) => warehouseFilter === 'ALL' || s.warehouseId === warehouseFilter)
          .map((s) => {
            const item = getItem(s.itemId);
            const wh = getWh(s.warehouseId);
            const status = getStockStatus(s.quantity, s.reorderPoint);
            return {
              id: s.id,
              cells: [
                item?.code ?? s.itemId,
                item?.name ?? s.itemId,
                item ? tCategory(item.category) : '',
                shortWh(s.warehouseId),
                formatNumber(s.quantity),
                item?.unit ?? '',
                formatNumber(s.reorderPoint),
                status,
              ],
              raw: [
                item?.code ?? s.itemId,
                item?.name ?? s.itemId,
                item ? tCategory(item.category) : '',
                wh?.name ?? s.warehouseId,
                s.quantity,
                item?.unit ?? '',
                s.reorderPoint,
                tStatus(status),
              ],
            };
          });
        return {
          title: t('rep.tab.inventory'),
          headers: [
            t('inv.col.code'),
            t('inv.col.name'),
            t('common.category'),
            t('common.warehouse'),
            lang === 'id' ? 'Stok Saat Ini' : 'Current Stock',
            t('common.unit'),
            'ROP',
            t('common.status'),
          ],
          rows,
        };
      }
      case 'low_stock': {
        const rows = scopedState.stocks
          .filter((s) => warehouseFilter === 'ALL' || s.warehouseId === warehouseFilter)
          .filter((s) => getStockStatus(s.quantity, s.reorderPoint) !== 'In Stock')
          .map((s) => {
            const item = getItem(s.itemId);
            const wh = getWh(s.warehouseId);
            const deficit = Math.max(0, s.reorderPoint - s.quantity);
            const status = getStockStatus(s.quantity, s.reorderPoint);
            return {
              id: s.id,
              cells: [
                item?.code ?? s.itemId,
                item?.name ?? s.itemId,
                shortWh(s.warehouseId),
                formatNumber(s.quantity),
                formatNumber(s.reorderPoint),
                formatNumber(deficit),
                item?.unit ?? '',
                status,
              ],
              raw: [
                item?.code ?? s.itemId,
                item?.name ?? s.itemId,
                wh?.name ?? s.warehouseId,
                s.quantity,
                s.reorderPoint,
                deficit,
                item?.unit ?? '',
                tStatus(status),
              ],
            };
          });
        return {
          title: t('rep.tab.low_stock'),
          headers: [
            t('inv.col.code'),
            t('inv.col.name'),
            t('common.warehouse'),
            lang === 'id' ? 'Stok Saat Ini' : 'Current Stock',
            'ROP',
            lang === 'id' ? 'Defisit ROP' : 'ROP Deficit',
            t('common.unit'),
            t('common.status'),
          ],
          rows,
        };
      }
      case 'inbound': {
        const rows = scopedState.inbound
          .filter((tx) => (warehouseFilter === 'ALL' || tx.warehouseId === warehouseFilter) && inRange(tx.date))
          .map((tx) => {
            const item = getItem(tx.itemId);
            const wh = getWh(tx.warehouseId);
            return {
              id: tx.id,
              cells: [
                tx.id,
                formatDisplayDate(tx.date, lang),
                item?.name ?? tx.itemId,
                shortWh(tx.warehouseId),
                tx.source,
                tx.batchNumber,
                `${formatNumber(tx.quantity)} ${tx.unit}`,
                formatDisplayDate(tx.expiryDate, lang),
              ],
              raw: [
                tx.id,
                tx.date,
                item?.name ?? tx.itemId,
                wh?.name ?? tx.warehouseId,
                tx.source,
                tx.batchNumber,
                tx.quantity,
                tx.unit,
                tx.expiryDate ?? '',
              ],
            };
          });
        return {
          title: t('rep.tab.inbound'),
          headers: [
            t('inb.col.id'),
            t('common.date'),
            t('common.item'),
            t('inb.col.dest'),
            lang === 'id' ? 'Sumber' : 'Source',
            'Batch',
            t('common.qty'),
            t('common.expiry'),
          ],
          rows,
        };
      }
      case 'outbound': {
        const rows = scopedState.outbound
          .filter((tx) => (warehouseFilter === 'ALL' || tx.warehouseId === warehouseFilter) && inRange(tx.date))
          .map((tx) => {
            const item = getItem(tx.itemId);
            const wh = getWh(tx.warehouseId);
            const bundledLabel = tx.bundledPackaging
              ? `${getItem(tx.bundledPackaging.itemId)?.name ?? tx.bundledPackaging.itemId} (${formatNumber(tx.bundledPackaging.quantity)} ${tx.bundledPackaging.unit})`
              : '—';
            return {
              id: tx.id,
              cells: [
                tx.id,
                formatDisplayDate(tx.date, lang),
                item?.name ?? tx.itemId,
                shortWh(tx.warehouseId),
                tOutboundType(tx.outboundType),
                tx.destination,
                `${formatNumber(tx.quantity)} ${tx.unit}`,
                bundledLabel,
              ],
              raw: [
                tx.id,
                tx.date,
                item?.name ?? tx.itemId,
                wh?.name ?? tx.warehouseId,
                tOutboundType(tx.outboundType),
                tx.destination,
                tx.batchNumber,
                tx.quantity,
                tx.unit,
                bundledLabel,
                tx.officer,
              ],
            };
          });
        return {
          title: t('rep.tab.outbound'),
          headers: [
            t('inb.col.id'),
            t('common.date'),
            t('common.item'),
            t('out.col.source'),
            lang === 'id' ? 'Jenis' : 'Type',
            lang === 'id' ? 'Tujuan' : 'Destination',
            t('common.qty'),
            t('out.bundledTag'),
          ],
          rows,
        };
      }
      case 'transfer': {
        const rows = scopedState.transfers
          .filter(
            (tr) =>
              (warehouseFilter === 'ALL' ||
                tr.sourceWarehouseId === warehouseFilter ||
                tr.destinationWarehouseId === warehouseFilter) &&
              inRange(tr.requestDate)
          )
          .map((tr) => {
            const item = getItem(tr.itemId);
            const src = getWh(tr.sourceWarehouseId);
            const dst = getWh(tr.destinationWarehouseId);
            return {
              id: tr.id,
              cells: [
                tr.id,
                formatDisplayDate(tr.requestDate, lang),
                shortWh(tr.sourceWarehouseId),
                shortWh(tr.destinationWarehouseId),
                item?.name ?? tr.itemId,
                tr.batchNumber,
                `${formatNumber(tr.quantity)} ${tr.unit}`,
                tr.status,
              ],
              raw: [
                tr.id,
                tr.requestDate,
                src?.name ?? tr.sourceWarehouseId,
                dst?.name ?? tr.destinationWarehouseId,
                item?.name ?? tr.itemId,
                tr.batchNumber,
                tr.quantity,
                tr.unit,
                tStatus(tr.status),
              ],
            };
          });
        return {
          title: t('rep.tab.transfer'),
          headers: [
            'Transfer ID',
            t('common.date'),
            lang === 'id' ? 'Asal' : 'Source',
            lang === 'id' ? 'Tujuan' : 'Destination',
            t('common.item'),
            'Batch',
            t('common.qty'),
            t('common.status'),
          ],
          rows,
        };
      }
      case 'batch': {
        const rows = scopedState.batches
          .filter((b) => warehouseFilter === 'ALL' || b.warehouseId === warehouseFilter)
          .map((b) => {
            const item = getItem(b.itemId);
            const wh = getWh(b.warehouseId);
            const status = getBatchStatus(b.expiryDate, warningDays, today);
            return {
              id: b.id,
              cells: [
                b.batchNumber,
                item?.name ?? b.itemId,
                shortWh(b.warehouseId),
                formatNumber(b.initialQuantity),
                formatNumber(b.remainingQuantity),
                formatDisplayDate(b.receivedDate, lang),
                formatDisplayDate(b.expiryDate, lang),
                status,
              ],
              raw: [
                b.batchNumber,
                item?.name ?? b.itemId,
                wh?.name ?? b.warehouseId,
                b.initialQuantity,
                b.remainingQuantity,
                b.receivedDate,
                b.expiryDate ?? '',
                tStatus(status),
              ],
            };
          });
        return {
          title: t('rep.tab.batch'),
          headers: [
            t('common.batch'),
            t('common.item'),
            t('common.warehouse'),
            t('bat.col.init'),
            t('bat.col.rem'),
            t('bat.col.rec'),
            t('bat.col.exp'),
            t('common.status'),
          ],
          rows,
        };
      }
      case 'opname': {
        const rows = scopedState.opnames
          .filter((o) => (warehouseFilter === 'ALL' || o.warehouseId === warehouseFilter) && inRange(o.date))
          .map((o) => {
            const item = getItem(o.itemId);
            const wh = getWh(o.warehouseId);
            return {
              id: o.id,
              cells: [
                o.id,
                formatDisplayDate(o.date, lang),
                item?.name ?? o.itemId,
                shortWh(o.warehouseId),
                formatNumber(o.systemStock),
                formatNumber(o.physicalStock),
                o.discrepancy > 0 ? `+${formatNumber(o.discrepancy)}` : formatNumber(o.discrepancy),
                o.status,
              ],
              raw: [
                o.id,
                o.date,
                item?.name ?? o.itemId,
                wh?.name ?? o.warehouseId,
                o.systemStock,
                o.physicalStock,
                o.discrepancy,
                o.reason,
                tStatus(o.status),
              ],
            };
          });
        return {
          title: t('rep.tab.opname'),
          headers: [
            'Opname ID',
            t('common.date'),
            t('common.item'),
            t('common.warehouse'),
            lang === 'id' ? 'Sistem' : 'System',
            lang === 'id' ? 'Fisik' : 'Physical',
            lang === 'id' ? 'Selisih' : 'Diff',
            t('common.status'),
          ],
          rows,
        };
      }
    }
  }, [activeTab, state, scopedState, warehouseFilter, dateFrom, dateTo, warningDays, today, lang, t, tCategory, tOutboundType, tStatus]);

  const handleExport = () => {
    const filename = `rewo-wms-${activeTab}-${today}.csv`;
    const csvHeaders =
      activeTab === 'inbound'
        ? [t('inb.col.id'), t('common.date'), t('common.item'), t('inb.col.dest'), lang === 'id' ? 'Sumber' : 'Source', 'Batch', t('common.qty'), t('common.unit'), t('common.expiry')]
        : activeTab === 'outbound'
        ? [t('inb.col.id'), t('common.date'), t('common.item'), t('out.col.source'), lang === 'id' ? 'Jenis' : 'Type', lang === 'id' ? 'Tujuan' : 'Destination', 'Batch', t('common.qty'), t('common.unit'), t('out.bundledTag'), t('out.col.officer')]
        : activeTab === 'transfer'
        ? ['Transfer ID', t('common.date'), lang === 'id' ? 'Asal' : 'Source', lang === 'id' ? 'Tujuan' : 'Destination', t('common.item'), 'Batch', t('common.qty'), t('common.unit'), t('common.status')]
        : activeTab === 'opname'
        ? ['Opname ID', t('common.date'), t('common.item'), t('common.warehouse'), lang === 'id' ? 'Sistem' : 'System', lang === 'id' ? 'Fisik' : 'Physical', lang === 'id' ? 'Selisih' : 'Diff', lang === 'id' ? 'Alasan' : 'Reason', t('common.status')]
        : tableData.headers;

    exportToCsv(
      filename,
      csvHeaders,
      tableData.rows.map((r) => r.raw)
    );
    pushToast(
      lang === 'id' ? 'Laporan CSV berhasil diunduh' : 'CSV report exported successfully',
      'success',
      filename
    );
  };

  const isStatusValue = (val: string) =>
    [
      'In Stock',
      'Low Stock',
      'Out of Stock',
      'Safe',
      'Expiring Soon',
      'Expired',
      'Requested',
      'Approved',
      'Shipped',
      'Received',
      'Rejected',
      'Pending Review',
      'Adjusted',
    ].includes(val);

  return (
    <div className="space-y-5">
      {/* Report Type Tabs */}
      <div className="bg-white border border-[#E4E6DC] rounded-2xl p-2 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {TAB_IDS.map((tabId) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setActiveTab(tabId)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tabId
                  ? 'bg-[#24372D] text-white'
                  : 'text-[#5E665F] hover:text-[#252A26] hover:bg-[#F3F4EE]'
              }`}
            >
              {t(`rep.tab.${tabId}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Filters & Report Table */}
      <div className="bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#E4E6DC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#252A26]">{tableData.title}</h2>
            <p className="text-xs text-[#5E665F] mt-0.5 tabular-nums">
              {tableData.rows.length} {t('rep.rowsCount')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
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
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label={lang === 'id' ? 'Dari tanggal' : 'From date'}
              className="px-3 py-2 text-sm bg-white border border-[#E4E6DC] rounded-xl text-[#252A26] focus:border-[#536B48] focus:outline-none"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label={lang === 'id' ? 'Sampai tanggal' : 'To date'}
              className="px-3 py-2 text-sm bg-white border border-[#E4E6DC] rounded-xl text-[#252A26] focus:border-[#536B48] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#536B48] hover:bg-[#445A3A] text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              {t('rep.export')}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFBF7] border-b border-[#E4E6DC] text-xs font-semibold text-[#5E665F]">
                {tableData.headers.map((h) => (
                  <th key={h} className="py-3 px-3.5 first:pl-5 last:pr-5 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1EB] text-sm">
              {tableData.rows.length === 0 ? (
                <tr>
                  <td colSpan={tableData.headers.length} className="py-12 px-5 text-center text-sm text-[#5E665F]">
                    {t('rep.empty')}
                  </td>
                </tr>
              ) : (
                tableData.rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#FAFBF7] transition-colors">
                    {row.cells.map((cell, i) => (
                      <td
                        key={`${row.id}-${i}`}
                        className={`py-3 px-3.5 first:pl-5 last:pr-5 whitespace-nowrap ${
                          i === 0 ? 'font-mono text-xs font-medium text-[#24372D]' : 'text-xs text-[#252A26]'
                        } tabular-nums`}
                      >
                        {typeof cell === 'string' && isStatusValue(cell) ? (
                          <StatusBadge status={cell as Parameters<typeof StatusBadge>[0]['status']} />
                        ) : (
                          cell
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
