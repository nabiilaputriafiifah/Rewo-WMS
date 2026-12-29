import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { canPerform } from '../utils/roles';
import { ItemCategory, StockStatus } from '../types/wms';
import {
  formatDisplayDate,
  formatNumber,
  getBatchStatus,
  getStockStatus,
} from '../utils/wmsLogic';
import { StatusBadge } from '../components/StatusBadge';
import { Drawer, Modal } from '../components/Modal';

const CATEGORIES: ItemCategory[] = [
  'Pakan Ayam',
  'Obat & Vitamin',
  'Vaksin',
  'Perlengkapan Peternakan',
  'Bahan Kemasan',
  'Produk Telur',
];

const STATUS_OPTIONS: StockStatus[] = ['In Stock', 'Low Stock', 'Out of Stock'];

interface JoinedRow {
  stockId: string;
  itemId: string;
  code: string;
  name: string;
  category: ItemCategory;
  unit: string;
  description: string;
  tracksExpiry: boolean;
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string;
  quantity: number;
  reorderPoint: number;
  status: StockStatus;
  updatedAt: string;
}

export const InventoryPage: React.FC = () => {
  const {
    state,
    scopedState,
    assignedWarehouseId,
    assignedWarehouse,
    activeRole,
    globalSearch,
    setGlobalSearch,
    addInventoryItem,
    updateInventoryRecord,
    deleteStockRecord,
  } = useWms();
  const { lang, t, tCategory, tStatus } = useLanguage();
  const canManage = canPerform(activeRole, 'canManageMasterInventory');

  const [localSearch, setLocalSearch] = useState(globalSearch);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [warehouseFilter, setWarehouseFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [detailRow, setDetailRow] = useState<JoinedRow | null>(null);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingRow, setEditingRow] = useState<JoinedRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JoinedRow | null>(null);

  useEffect(() => {
    setLocalSearch(globalSearch);
  }, [globalSearch]);

  const [formError, setFormError] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    code: '',
    name: '',
    category: 'Pakan Ayam' as ItemCategory,
    unit: 'Kg',
    description: '',
    tracksExpiry: true,
    warehouseId: assignedWarehouseId ?? scopedState.warehouses[0]?.id ?? 'WH-01',
    initialStock: '0',
    reorderPoint: '100',
  });

  const rows = useMemo<JoinedRow[]>(() => {
    return scopedState.stocks
      .map((s) => {
        const item = state.items.find((i) => i.id === s.itemId);
        const wh = state.warehouses.find((w) => w.id === s.warehouseId);
        if (!item || !wh) return null;
        return {
          stockId: s.id,
          itemId: item.id,
          code: item.code,
          name: item.name,
          category: item.category,
          unit: item.unit,
          description: item.description,
          tracksExpiry: item.tracksExpiry,
          warehouseId: wh.id,
          warehouseName: wh.name,
          warehouseCode: wh.code,
          quantity: s.quantity,
          reorderPoint: s.reorderPoint,
          status: getStockStatus(s.quantity, s.reorderPoint),
          updatedAt: s.updatedAt,
        };
      })
      .filter((r): r is JoinedRow => r !== null)
      .sort((a, b) => a.code.localeCompare(b.code) || a.warehouseCode.localeCompare(b.warehouseCode));
  }, [scopedState.stocks, state.items, state.warehouses]);

  const filteredRows = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return rows.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (warehouseFilter !== 'ALL' && r.warehouseId !== warehouseFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (q) {
        return (
          r.code.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          tCategory(r.category).toLowerCase().includes(q) ||
          r.warehouseName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [rows, localSearch, categoryFilter, warehouseFilter, statusFilter, tCategory]);

  const statusCounts = useMemo(() => {
    return {
      total: rows.length,
      inStock: rows.filter((r) => r.status === 'In Stock').length,
      lowStock: rows.filter((r) => r.status === 'Low Stock').length,
      outOfStock: rows.filter((r) => r.status === 'Out of Stock').length,
    };
  }, [rows]);

  const openAddModal = () => {
    setFormError(null);
    setEditingRow(null);
    setFormState({
      code: '',
      name: '',
      category: 'Pakan Ayam',
      unit: 'Kg',
      description: '',
      tracksExpiry: true,
      warehouseId: assignedWarehouseId ?? scopedState.warehouses[0]?.id ?? 'WH-01',
      initialStock: '0',
      reorderPoint: '100',
    });
    setModalMode('add');
  };

  const openEditModal = (row: JoinedRow) => {
    setFormError(null);
    setEditingRow(row);
    setFormState({
      code: row.code,
      name: row.name,
      category: row.category,
      unit: row.unit,
      description: row.description,
      tracksExpiry: row.tracksExpiry,
      warehouseId: row.warehouseId,
      initialStock: String(row.quantity),
      reorderPoint: String(row.reorderPoint),
    });
    setModalMode('edit');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const rop = Number(formState.reorderPoint);
    if (Number.isNaN(rop) || rop < 0) {
      setFormError(
        lang === 'id'
          ? 'Batas minimum (ROP) harus berupa angka ≥ 0.'
          : 'Reorder Point must be a number ≥ 0.'
      );
      return;
    }
    if (modalMode === 'add') {
      const qty = Number(formState.initialStock);
      if (Number.isNaN(qty) || qty < 0) {
        setFormError(
          lang === 'id'
            ? 'Stok awal harus berupa angka ≥ 0.'
            : 'Initial stock must be a number ≥ 0.'
        );
        return;
      }
      const res = addInventoryItem({
        code: formState.code,
        name: formState.name,
        category: formState.category,
        unit: formState.unit,
        description: formState.description,
        tracksExpiry: formState.tracksExpiry,
        warehouseId: formState.warehouseId,
        initialStock: qty,
        reorderPoint: rop,
      });
      if (!res.ok) {
        setFormError(
          res.error ?? (lang === 'id' ? 'Gagal menyimpan barang.' : 'Failed to save item.')
        );
        return;
      }
      setModalMode(null);
    } else if (modalMode === 'edit' && editingRow) {
      const res = updateInventoryRecord({
        itemId: editingRow.itemId,
        stockId: editingRow.stockId,
        name: formState.name,
        category: formState.category,
        unit: formState.unit,
        description: formState.description,
        tracksExpiry: formState.tracksExpiry,
        reorderPoint: rop,
      });
      if (!res.ok) {
        setFormError(
          res.error ?? (lang === 'id' ? 'Gagal memperbarui barang.' : 'Failed to update item.')
        );
        return;
      }
      setModalMode(null);
      setEditingRow(null);
    }
  };

  const resetFilters = () => {
    setLocalSearch('');
    setGlobalSearch('');
    setCategoryFilter('ALL');
    setWarehouseFilter('ALL');
    setStatusFilter('ALL');
  };

  const detailBatches = useMemo(() => {
    if (!detailRow) return [];
    return state.batches.filter(
      (b) => b.itemId === detailRow.itemId && b.warehouseId === detailRow.warehouseId
    );
  }, [detailRow, state.batches]);

  const inTransitForDetail = useMemo(() => {
    if (!detailRow) return 0;
    return state.transfers
      .filter(
        (tr) =>
          tr.itemId === detailRow.itemId &&
          tr.destinationWarehouseId === detailRow.warehouseId &&
          tr.status === 'Shipped'
      )
      .reduce((sum, tr) => sum + tr.quantity, 0);
  }, [detailRow, state.transfers]);

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t('inv.stat.total'), value: statusCounts.total, sub: t('inv.stat.totalSub') },
          { label: tStatus('In Stock'), value: statusCounts.inStock, sub: t('inv.stat.inSub') },
          { label: tStatus('Low Stock'), value: statusCounts.lowStock, sub: t('inv.stat.lowSub') },
          { label: tStatus('Out of Stock'), value: statusCounts.outOfStock, sub: t('inv.stat.outSub') },
        ].map((stat) => (
          <div key={stat.label} className="bg-white border border-[#E4E6DC] rounded-2xl px-5 py-4">
            <div className="text-xs font-medium text-[#5E665F]">{stat.label}</div>
            <div className="text-2xl font-bold text-[#252A26] mt-1 tabular-nums">{stat.value}</div>
            <div className="text-[11px] text-[#788078] mt-1">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Toolbar & Table */}
      <div className="bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#E4E6DC] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-[#788078] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setGlobalSearch(e.target.value);
                }}
                placeholder={t('search.placeholder')}
                aria-label={t('search.aria')}
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F7F2] border border-[#E4E6DC] rounded-xl focus:bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label={t('common.category')}
              className="px-3 py-2 text-sm bg-white border border-[#E4E6DC] rounded-xl text-[#252A26] focus:border-[#536B48] focus:outline-none"
            >
              <option value="ALL">{t('common.allCategories')}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{tCategory(c)}</option>
              ))}
            </select>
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
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label={t('inv.col.status')}
              className="px-3 py-2 text-sm bg-white border border-[#E4E6DC] rounded-xl text-[#252A26] focus:border-[#536B48] focus:outline-none"
            >
              <option value="ALL">{t('common.allStatus')}</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{tStatus(s)}</option>
              ))}
            </select>
            {(localSearch || categoryFilter !== 'ALL' || warehouseFilter !== 'ALL' || statusFilter !== 'ALL') && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#5E665F] hover:text-[#252A26] hover:bg-[#F3F4EE] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('common.reset')}
              </button>
            )}
          </div>

          {canManage ? (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {t('inv.addBtn')}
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
                <th className="py-3 pl-5 pr-2 whitespace-nowrap">{t('inv.col.code')}</th>
                <th className="py-3 px-2 whitespace-nowrap">{t('inv.col.name')}</th>
                <th className="py-3 px-2 whitespace-nowrap">{t('common.category')}</th>
                <th className="py-3 px-2 whitespace-nowrap">{t('common.warehouse')}</th>
                <th className="py-3 px-2 text-right whitespace-nowrap">{t('inv.col.stock')}</th>
                <th className="py-3 px-2 whitespace-nowrap">{t('common.unit')}</th>
                <th className="py-3 px-2 text-right whitespace-nowrap">{t('inv.col.rop')}</th>
                <th className="py-3 px-2 whitespace-nowrap">{t('inv.col.status')}</th>
                <th className="py-3 pl-2 pr-5 text-right whitespace-nowrap">{t('common.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1EB] text-[13px]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 px-5 text-center">
                    <div className="text-sm font-medium text-[#252A26]">
                      {t('inv.emptyTitle')}
                    </div>
                    <p className="text-xs text-[#5E665F] mt-1">
                      {t('inv.emptyDesc')}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const shortWh = row.warehouseName.replace(' Warehouse', '');
                  return (
                    <tr key={row.stockId} className="hover:bg-[#FAFBF7] transition-colors">
                      <td className="py-3 pl-5 pr-2 font-mono text-xs font-medium text-[#24372D] whitespace-nowrap">
                        {row.code}
                      </td>
                      <td className="py-3 px-2 font-medium text-[#252A26] whitespace-nowrap">
                        {row.name}
                      </td>
                      <td className="py-3 px-2 text-xs text-[#5E665F] whitespace-nowrap">
                        {tCategory(row.category)}
                      </td>
                      <td className="py-3 px-2 text-xs text-[#252A26] whitespace-nowrap max-w-[140px] truncate" title={row.warehouseName}>
                        {shortWh}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-xs font-semibold text-[#252A26] tabular-nums whitespace-nowrap">
                        {formatNumber(row.quantity)}
                      </td>
                      <td className="py-3 px-2 text-xs text-[#5E665F] whitespace-nowrap">
                        {row.unit}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-xs text-[#5E665F] tabular-nums whitespace-nowrap">
                        {formatNumber(row.reorderPoint)}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => setDetailRow(row)}
                            aria-label={`${lang === 'id' ? 'Detail' : 'Details'} ${row.name} (${row.warehouseName})`}
                            className="p-1.5 rounded-lg text-[#5E665F] hover:text-[#24372D] hover:bg-[#EEF4D6] transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(row)}
                                aria-label={`Edit ${row.name} (${row.warehouseName})`}
                                className="p-1.5 rounded-lg text-[#5E665F] hover:text-[#24372D] hover:bg-[#EEF4D6] transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(row)}
                                aria-label={`${t('common.delete')} ${row.name} (${row.warehouseName})`}
                                className="p-1.5 rounded-lg text-[#5E665F] hover:text-[#8E2424] hover:bg-[#FCEAEA] transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-[#E4E6DC] bg-[#FAFBF7] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5E665F]">
          <span>
            {t('common.showing')} <strong className="text-[#252A26] tabular-nums">{filteredRows.length}</strong>{' '}
            {t('common.of')} <strong className="text-[#252A26] tabular-nums">{rows.length}</strong>{' '}
            {t('inv.footerRows')}
          </span>
          <span>{t('inv.footerRop')}</span>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={
          modalMode === 'add'
            ? t('inv.modal.addTitle')
            : `${t('inv.modal.editTitle')} (${editingRow?.code})`
        }
        subtitle={
          modalMode === 'add'
            ? t('inv.modal.addSub')
            : `${t('common.warehouse')}: ${editingRow?.warehouseName}`
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-[#FCEAEA] border border-[#EFC3C3] px-4 py-3 text-xs font-medium text-[#8E2424]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inv-code" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inv.col.code')}
              </label>
              <input
                id="inv-code"
                type="text"
                required
                disabled={modalMode === 'edit'}
                value={formState.code}
                onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                placeholder={lang === 'id' ? 'Contoh: PKN-003' : 'e.g. PKN-003'}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white disabled:bg-[#F3F4EE] focus:border-[#536B48] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="inv-unit" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.unit')}
              </label>
              <input
                id="inv-unit"
                type="text"
                required
                value={formState.unit}
                onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                placeholder={lang === 'id' ? 'Kg, Botol, Dosis, Pcs...' : 'Kg, Bottle, Dose, Pcs...'}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="inv-name" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('inv.col.name')}
            </label>
            <input
              id="inv-name"
              type="text"
              required
              value={formState.name}
              onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              placeholder={lang === 'id' ? 'Contoh: Pakan Layer Konsentrat' : 'e.g. Layer Concentrate Feed'}
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inv-cat" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.category')}
              </label>
              <select
                id="inv-cat"
                value={formState.category}
                onChange={(e) => setFormState({ ...formState, category: e.target.value as ItemCategory })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{tCategory(c)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inv-wh" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('common.warehouse')}
              </label>
              <select
                id="inv-wh"
                disabled={modalMode === 'edit' || Boolean(assignedWarehouseId)}
                value={assignedWarehouseId ?? formState.warehouseId}
                onChange={(e) => setFormState({ ...formState, warehouseId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white disabled:bg-[#F3F4EE] focus:border-[#536B48] focus:outline-none"
              >
                {scopedState.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {modalMode === 'add' && (
              <div>
                <label htmlFor="inv-stock" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                  {t('inv.modal.initialStock')}
                </label>
                <input
                  id="inv-stock"
                  type="number"
                  min={0}
                  required
                  value={formState.initialStock}
                  onChange={(e) => setFormState({ ...formState, initialStock: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white font-mono tabular-nums focus:border-[#536B48] focus:outline-none"
                />
              </div>
            )}
            <div className={modalMode === 'edit' ? 'sm:col-span-2' : ''}>
              <label htmlFor="inv-rop" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('inv.modal.ropThisWh')}
              </label>
              <input
                id="inv-rop"
                type="number"
                min={0}
                required
                value={formState.reorderPoint}
                onChange={(e) => setFormState({ ...formState, reorderPoint: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white font-mono tabular-nums focus:border-[#536B48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="inv-desc" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('inv.modal.desc')}
            </label>
            <textarea
              id="inv-desc"
              rows={2}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder={lang === 'id' ? 'Catatan spesifikasi barang...' : 'Item specifications or notes...'}
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#252A26]">
            <input
              type="checkbox"
              checked={formState.tracksExpiry}
              onChange={(e) => setFormState({ ...formState, tracksExpiry: e.target.checked })}
              className="w-4 h-4 rounded accent-[#24372D]"
            />
            <span>{t('inv.modal.tracksExpiry')}</span>
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E6DC]">
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="px-4 py-2 text-sm font-medium text-[#5E665F] hover:text-[#252A26] hover:bg-[#F3F4EE] rounded-xl transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#24372D] hover:bg-[#1B2A22] rounded-xl transition-colors"
            >
              {modalMode === 'add' ? t('inv.modal.saveNew') : t('inv.modal.saveEdit')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t('inv.del.title')}
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-[#5E665F] leading-relaxed">
          {lang === 'id' ? (
            <>
              Apakah Anda yakin ingin menghapus <strong className="text-[#252A26]">{deleteTarget?.name}</strong> dari{' '}
              <strong className="text-[#252A26]">{deleteTarget?.warehouseName}</strong>? {t('inv.del.desc')}
            </>
          ) : (
            <>
              Are you sure you want to remove <strong className="text-[#252A26]">{deleteTarget?.name}</strong> from{' '}
              <strong className="text-[#252A26]">{deleteTarget?.warehouseName}</strong>? {t('inv.del.desc')}
            </>
          )}
        </p>
        <div className="flex items-center justify-end gap-2.5 mt-6">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="px-4 py-2 text-sm font-medium text-[#5E665F] hover:bg-[#F3F4EE] rounded-xl"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (deleteTarget) deleteStockRecord(deleteTarget.stockId);
              setDeleteTarget(null);
            }}
            className="px-4 py-2 text-sm font-medium text-white bg-[#8E2424] hover:bg-[#741C1C] rounded-xl"
          >
            {t('common.delete')}
          </button>
        </div>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={detailRow !== null}
        onClose={() => setDetailRow(null)}
        title={detailRow?.name ?? ''}
        subtitle={detailRow ? `${detailRow.code} · ${tCategory(detailRow.category)}` : ''}
      >
        {detailRow && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E6DC]">
              <div>
                <div className="text-xs text-[#5E665F]">
                  {t('inv.detail.available')} {detailRow.warehouseName}
                </div>
                <div className="text-3xl font-bold text-[#252A26] mt-1 tabular-nums">
                  {formatNumber(detailRow.quantity)}{' '}
                  <span className="text-base font-medium text-[#5E665F]">{detailRow.unit}</span>
                </div>
              </div>
              <StatusBadge status={detailRow.status} />
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#5E665F]">Reorder Point (ROP)</dt>
                <dd className="font-mono font-semibold text-[#252A26] mt-0.5 tabular-nums">
                  {formatNumber(detailRow.reorderPoint)} {detailRow.unit}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5E665F]">{t('inv.detail.inTransit')}</dt>
                <dd className="font-mono font-semibold text-[#1F4E66] mt-0.5 tabular-nums">
                  {formatNumber(inTransitForDetail)} {detailRow.unit}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[#5E665F]">{t('inv.modal.desc')}</dt>
                <dd className="text-[#252A26] mt-0.5 leading-relaxed">
                  {detailRow.description ||
                    (lang === 'id' ? 'Belum ada deskripsi barang.' : 'No description provided.')}
                </dd>
              </div>
            </dl>

            {detailRow.category === 'Bahan Kemasan' && (
              <div className="rounded-xl bg-[#EEF4D6] border border-[#D3DEAE] px-4 py-3 text-xs text-[#24372D] leading-relaxed">
                {t('inv.detail.pkgNote')}
              </div>
            )}

            {detailRow.status !== 'In Stock' && (
              <div className="rounded-xl bg-[#FEF3DC] border border-[#F2D59B] px-4 py-3 text-xs text-[#8C5310] leading-relaxed">
                {t('inv.detail.ropNote')}
              </div>
            )}

            <div>
              <h3 className="text-sm font-semibold text-[#252A26] mb-3">
                {t('inv.detail.batches')}
              </h3>
              {detailBatches.length === 0 ? (
                <div className="text-xs text-[#5E665F] py-6 text-center bg-[#FAFBF7] rounded-xl border border-[#E4E6DC]">
                  {t('inv.detail.noBatches')}
                </div>
              ) : (
                <div className="divide-y divide-[#F0F1EB] border border-[#E4E6DC] rounded-xl overflow-hidden">
                  {detailBatches.map((b) => {
                    const bStatus = getBatchStatus(
                      b.expiryDate,
                      state.notificationSettings.expiryWarningDays
                    );
                    return (
                      <div key={b.id} className="px-4 py-3 bg-white flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#24372D]">
                            {b.batchNumber}
                          </div>
                          <div className="text-[11px] text-[#5E665F] mt-0.5 tabular-nums">
                            {t('common.expiry')}: {formatDisplayDate(b.expiryDate, lang)} ·{' '}
                            {lang === 'id' ? 'Sisa' : 'Rem'} {formatNumber(b.remainingQuantity)} {detailRow.unit}
                          </div>
                        </div>
                        <StatusBadge status={bStatus} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
