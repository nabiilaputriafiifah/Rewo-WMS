import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createSeedData } from '../data/seedData';
import {
  ActorRole,
  AlertNotification,
  ItemCategory,
  ItemMaster,
  NotificationSettings,
  OutboundType,
  TransferStatus,
  UserProfile,
  Warehouse,
  WmsState,
} from '../types/wms';
import {
  applyInbound,
  applyOutbound,
  authorizeOpnameAdjustment,
  buildNotifications,
  createOpnameRecord,
  createTransferRequest,
  makeStockId,
  transitionTransferStatus,
} from '../utils/wmsLogic';
import {
  buildProfileForRole,
  canAccessTransfer,
  canAccessWarehouse,
  canPerform,
  getAssignedWarehouseId,
  getRoleConfig,
  scopeWmsState,
} from '../utils/roles';

const STORAGE_KEY = 'rewo_wms_state_v3';
const ROLE_STORAGE_KEY = 'rewo_wms_role_v1';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info';
}

interface WmsContextValue {
  state: WmsState;
  scopedState: WmsState;
  assignedWarehouseId: string | null;
  assignedWarehouse: Warehouse | null;
  activeRole: ActorRole;
  setActiveRole: (role: ActorRole, lang?: 'id' | 'en') => void;
  alerts: AlertNotification[];
  toasts: ToastMessage[];
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
  pushToast: (title: string, variant?: ToastMessage['variant'], description?: string) => void;
  dismissToast: (id: string) => void;
  recordInbound: (input: {
    date: string;
    itemId: string;
    warehouseId: string;
    quantity: number;
    source: string;
    batchNumber: string;
    expiryDate: string | null;
    notes: string;
  }) => { ok: boolean; error?: string };
  recordOutbound: (input: {
    date: string;
    itemId: string;
    warehouseId: string;
    quantity: number;
    outboundType: OutboundType;
    destination: string;
    batchNumber: string;
    officer: string;
    notes: string;
    bundledPackaging?: {
      itemId: string;
      quantity: number;
    };
  }) => { ok: boolean; error?: string };
  submitTransfer: (input: {
    requestDate: string;
    sourceWarehouseId: string;
    destinationWarehouseId: string;
    itemId: string;
    quantity: number;
    batchNumber: string;
    requestedBy: string;
    notes: string;
  }) => { ok: boolean; error?: string };
  updateTransferStatus: (transferId: string, status: TransferStatus, note?: string) => { ok: boolean; error?: string };
  submitOpname: (input: {
    date: string;
    warehouseId: string;
    itemId: string;
    physicalStock: number;
    reason: string;
  }) => { ok: boolean; error?: string };
  confirmOpnameAdjustment: (opnameId: string) => { ok: boolean; error?: string };
  addInventoryItem: (input: {
    code: string;
    name: string;
    category: ItemCategory;
    unit: string;
    description: string;
    tracksExpiry: boolean;
    warehouseId: string;
    initialStock: number;
    reorderPoint: number;
  }) => { ok: boolean; error?: string };
  updateInventoryRecord: (input: {
    itemId: string;
    stockId: string;
    name: string;
    category: ItemCategory;
    unit: string;
    description: string;
    tracksExpiry: boolean;
    reorderPoint: number;
  }) => { ok: boolean; error?: string };
  deleteStockRecord: (stockId: string) => void;
  updateReorderPoint: (stockId: string, reorderPoint: number) => void;
  addWarehouse: (wh: Omit<Warehouse, 'id'>) => { ok: boolean; error?: string };
  updateWarehouse: (wh: Warehouse) => void;
  deleteWarehouse: (id: string) => { ok: boolean; error?: string };
  updateProfile: (profile: UserProfile) => void;
  updateNotificationSettings: (settings: NotificationSettings) => void;
  resetDemoData: () => void;
}

const WmsContext = createContext<WmsContextValue | null>(null);

function loadInitialState(): WmsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WmsState;
      if (parsed && Array.isArray(parsed.warehouses) && Array.isArray(parsed.items) && Array.isArray(parsed.stocks)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed data if localStorage is unavailable or corrupted
  }
  return createSeedData();
}

function loadInitialRole(): ActorRole {
  try {
    const saved = window.localStorage.getItem(ROLE_STORAGE_KEY);
    if (saved === 'management' || saved === 'head' || saved === 'staff') {
      return saved;
    }
  } catch {
    // Fallback to management role
  }
  return 'management';
}

export const WmsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRole, setActiveRoleState] = useState<ActorRole>(loadInitialRole);
  const [state, setState] = useState<WmsState>(() => {
    const initial = loadInitialState();
    const role = loadInitialRole();
    return {
      ...initial,
      profile: buildProfileForRole(role),
    };
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [state]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, activeRole);
    } catch {
      // Ignore storage errors gracefully
    }
  }, [activeRole]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, variant: ToastMessage['variant'] = 'success', description?: string) => {
      const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, variant, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const setActiveRole = useCallback(
    (role: ActorRole, lang: 'id' | 'en' = 'id') => {
      setActiveRoleState(role);
      const cfg = getRoleConfig(role);
      setState((prev) => ({
        ...prev,
        profile: buildProfileForRole(role, lang),
      }));
      pushToast(cfg.label[lang], 'info', cfg.locationLabel[lang]);
    },
    [pushToast]
  );

  const assignedWarehouseId = useMemo(
    () => getAssignedWarehouseId(activeRole),
    [activeRole]
  );

  const assignedWarehouse = useMemo(
    () =>
      assignedWarehouseId
        ? state.warehouses.find((w) => w.id === assignedWarehouseId) ?? null
        : null,
    [state.warehouses, assignedWarehouseId]
  );

  const scopedState = useMemo(
    () => scopeWmsState(state, assignedWarehouseId),
    [state, assignedWarehouseId]
  );

  const alerts = useMemo(() => buildNotifications(scopedState), [scopedState]);

  const recordInbound: WmsContextValue['recordInbound'] = useCallback(
    (input) => {
      if (!canPerform(activeRole, 'canRecordTransactions')) {
        const error = 'Peran ini hanya memiliki akses pengawasan.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      if (!canAccessWarehouse(assignedWarehouseId, input.warehouseId)) {
        const error = 'Anda hanya dapat mencatat barang masuk untuk gudang lokasi Anda.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      const res = applyInbound(state, input);
      if (res.error || !res.nextState || !res.transaction) {
        pushToast(res.error || 'Gagal mencatat barang masuk.', 'error');
        return { ok: false, error: res.error };
      }
      setState(res.nextState);
      pushToast('Inbound berhasil dikonfirmasi', 'success', `${res.transaction.id} · stok gudang tujuan telah bertambah.`);
      return { ok: true };
    },
    [state, activeRole, assignedWarehouseId, pushToast]
  );

  const recordOutbound: WmsContextValue['recordOutbound'] = useCallback(
    (input) => {
      if (!canPerform(activeRole, 'canRecordTransactions')) {
        const error = 'Peran ini hanya memiliki akses pengawasan.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      if (!canAccessWarehouse(assignedWarehouseId, input.warehouseId)) {
        const error = 'Anda hanya dapat mencatat barang keluar dari gudang lokasi Anda.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      const res = applyOutbound(state, input);
      if (res.error || !res.nextState || !res.transaction) {
        pushToast(res.error || 'Gagal mencatat barang keluar.', 'error');
        return { ok: false, error: res.error };
      }
      setState(res.nextState);
      pushToast('Outbound berhasil dikonfirmasi', 'success', `${res.transaction.id} · stok telah diperbarui.`);
      return { ok: true };
    },
    [state, activeRole, assignedWarehouseId, pushToast]
  );

  const submitTransfer: WmsContextValue['submitTransfer'] = useCallback(
    (input) => {
      if (!canPerform(activeRole, 'canRequestTransfer')) {
        const error = 'Peran ini tidak dapat mengajukan permintaan transfer.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      if (!canAccessTransfer(assignedWarehouseId, input)) {
        const error = 'Transfer harus melibatkan gudang lokasi Anda.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      const res = createTransferRequest(state, input);
      if (res.error || !res.nextState || !res.transfer) {
        pushToast(res.error || 'Gagal mengajukan transfer.', 'error');
        return { ok: false, error: res.error };
      }
      setState(res.nextState);
      pushToast('Permintaan transfer diajukan', 'success', `${res.transfer.id} menunggu persetujuan.`);
      return { ok: true };
    },
    [state, activeRole, assignedWarehouseId, pushToast]
  );

  const updateTransferStatus: WmsContextValue['updateTransferStatus'] = useCallback(
    (transferId, status, note) => {
      const targetTransfer = state.transfers.find((tr) => tr.id === transferId);
      if (targetTransfer && !canAccessTransfer(assignedWarehouseId, targetTransfer)) {
        const error = 'Anda tidak memiliki akses ke transfer gudang lain.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      if ((status === 'Approved' || status === 'Rejected') && !canPerform(activeRole, 'canApproveTransfer')) {
        const error = 'Hanya Kepala Gudang yang berwenang menyetujui atau menolak transfer.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      if ((status === 'Shipped' || status === 'Received') && !canPerform(activeRole, 'canExecuteTransfer')) {
        const error = 'Eksekusi pengiriman dan penerimaan hanya untuk Kepala atau Petugas Gudang.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      const res = transitionTransferStatus(state, transferId, status, note);
      if (res.error || !res.nextState) {
        pushToast(res.error || 'Gagal memperbarui status transfer.', 'error');
        return { ok: false, error: res.error };
      }
      setState(res.nextState);
      const messages: Record<TransferStatus, string> = {
        Requested: 'Status dikembalikan ke Requested.',
        Approved: `${transferId} disetujui dan siap dikirim.`,
        Shipped: `${transferId} dalam pengiriman. Stok gudang asal telah dikurangi.`,
        Received: `${transferId} diterima. Stok gudang tujuan telah bertambah.`,
        Rejected: `${transferId} ditolak.`,
      };
      pushToast(`Status transfer: ${status}`, status === 'Rejected' ? 'info' : 'success', messages[status]);
      return { ok: true };
    },
    [state, activeRole, assignedWarehouseId, pushToast]
  );

  const submitOpname: WmsContextValue['submitOpname'] = useCallback(
    (input) => {
      if (!canPerform(activeRole, 'canSubmitOpname')) {
        const error = 'Hanya Petugas Gudang yang dapat menginput hasil stock opname.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      if (!canAccessWarehouse(assignedWarehouseId, input.warehouseId)) {
        const error = 'Anda hanya dapat melakukan opname pada gudang lokasi Anda.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      const res = createOpnameRecord(state, input);
      if (res.error || !res.nextState || !res.record) {
        pushToast(res.error || 'Gagal menyimpan hasil stock opname.', 'error');
        return { ok: false, error: res.error };
      }
      setState(res.nextState);
      pushToast('Pemeriksaan opname tersimpan', 'success', `${res.record.id} menunggu otorisasi adjustment.`);
      return { ok: true };
    },
    [state, activeRole, assignedWarehouseId, pushToast]
  );

  const confirmOpnameAdjustment: WmsContextValue['confirmOpnameAdjustment'] = useCallback(
    (opnameId) => {
      const target = state.opnames.find((o) => o.id === opnameId);
      if (target && !canAccessWarehouse(assignedWarehouseId, target.warehouseId)) {
        const error = 'Anda hanya dapat mengotorisasi opname di gudang lokasi Anda.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      const res = authorizeOpnameAdjustment(state, opnameId);
      if (res.error || !res.nextState) {
        pushToast(res.error || 'Gagal melakukan adjustment stok.', 'error');
        return { ok: false, error: res.error };
      }
      setState(res.nextState);
      pushToast('Adjustment stok berhasil', 'success', `${opnameId} telah menyesuaikan stok sistem.`);
      return { ok: true };
    },
    [state, assignedWarehouseId, pushToast]
  );

  const addInventoryItem: WmsContextValue['addInventoryItem'] = useCallback(
    (input) => {
      const code = input.code.trim().toUpperCase();
      const name = input.name.trim();
      if (!code || !name) {
        const error = 'Kode dan nama barang wajib diisi.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      if (input.initialStock < 0 || input.reorderPoint < 0) {
        const error = 'Stok awal dan Reorder Point tidak boleh negatif.';
        pushToast(error, 'error');
        return { ok: false, error };
      }

      const existingItem = state.items.find((i) => i.code.toUpperCase() === code);
      const itemId = existingItem ? existingItem.id : `ITEM-${code}-${Date.now().toString().slice(-4)}`;
      const stockId = makeStockId(input.warehouseId, itemId);

      if (state.stocks.some((s) => s.id === stockId)) {
        const error = `Barang ${code} sudah terdaftar pada gudang yang dipilih.`;
        pushToast(error, 'error');
        return { ok: false, error };
      }

      const nowISO = new Date().toISOString();
      const nextItems: ItemMaster[] = existingItem
        ? state.items
        : [
            ...state.items,
            {
              id: itemId,
              code,
              name,
              category: input.category,
              unit: input.unit.trim() || 'Pcs',
              description: input.description.trim(),
              tracksExpiry: input.tracksExpiry,
            },
          ];

      const nextStocks = [
        ...state.stocks,
        {
          id: stockId,
          warehouseId: input.warehouseId,
          itemId,
          quantity: input.initialStock,
          reorderPoint: input.reorderPoint,
          updatedAt: nowISO,
        },
      ];

      setState((prev) => ({ ...prev, items: nextItems, stocks: nextStocks }));
      pushToast('Barang berhasil ditambahkan', 'success', `${code} — ${name} disimpan ke inventaris.`);
      return { ok: true };
    },
    [state, pushToast]
  );

  const updateInventoryRecord: WmsContextValue['updateInventoryRecord'] = useCallback(
    (input) => {
      if (!input.name.trim()) {
        const error = 'Nama barang wajib diisi.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      if (input.reorderPoint < 0) {
        const error = 'Reorder Point tidak boleh negatif.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      const nowISO = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === input.itemId
            ? {
                ...i,
                name: input.name.trim(),
                category: input.category,
                unit: input.unit.trim() || i.unit,
                description: input.description.trim(),
                tracksExpiry: input.tracksExpiry,
              }
            : i
        ),
        stocks: prev.stocks.map((s) =>
          s.id === input.stockId
            ? { ...s, reorderPoint: input.reorderPoint, updatedAt: nowISO }
            : s
        ),
      }));
      pushToast('Data barang diperbarui', 'success', input.name.trim());
      return { ok: true };
    },
    [pushToast]
  );

  const deleteStockRecord = useCallback(
    (stockId: string) => {
      setState((prev) => ({
        ...prev,
        stocks: prev.stocks.filter((s) => s.id !== stockId),
      }));
      pushToast('Entri stok dihapus', 'info', 'Data persediaan gudang telah dihapus.');
    },
    [pushToast]
  );

  const updateReorderPoint = useCallback(
    (stockId: string, reorderPoint: number) => {
      if (reorderPoint < 0) return;
      setState((prev) => ({
        ...prev,
        stocks: prev.stocks.map((s) =>
          s.id === stockId ? { ...s, reorderPoint, updatedAt: new Date().toISOString() } : s
        ),
      }));
      pushToast('Reorder Point diperbarui', 'success');
    },
    [pushToast]
  );

  const addWarehouse: WmsContextValue['addWarehouse'] = useCallback(
    (wh) => {
      if (!wh.name.trim() || !wh.code.trim()) {
        return { ok: false, error: 'Kode dan nama gudang wajib diisi.' };
      }
      const id = `WH-${String(state.warehouses.length + 1).padStart(2, '0')}-${Date.now().toString().slice(-3)}`;
      setState((prev) => ({
        ...prev,
        warehouses: [...prev.warehouses, { ...wh, id, code: wh.code.toUpperCase() }],
      }));
      pushToast('Gudang baru ditambahkan', 'success', wh.name);
      return { ok: true };
    },
    [state.warehouses.length, pushToast]
  );

  const updateWarehouse = useCallback(
    (wh: Warehouse) => {
      setState((prev) => ({
        ...prev,
        warehouses: prev.warehouses.map((w) => (w.id === wh.id ? wh : w)),
      }));
      pushToast('Data gudang diperbarui', 'success', wh.name);
    },
    [pushToast]
  );

  const deleteWarehouse: WmsContextValue['deleteWarehouse'] = useCallback(
    (id) => {
      const hasStock = state.stocks.some((s) => s.warehouseId === id && s.quantity > 0);
      if (hasStock) {
        const error = 'Tidak dapat menghapus gudang yang masih memiliki stok aktif.';
        pushToast(error, 'error');
        return { ok: false, error };
      }
      setState((prev) => ({
        ...prev,
        warehouses: prev.warehouses.filter((w) => w.id !== id),
        stocks: prev.stocks.filter((s) => s.warehouseId !== id),
      }));
      pushToast('Gudang dihapus', 'info');
      return { ok: true };
    },
    [state.stocks, pushToast]
  );

  const updateProfile = useCallback(
    (profile: UserProfile) => {
      setState((prev) => ({ ...prev, profile }));
      pushToast('Profil pengguna disimpan', 'success', profile.name);
    },
    [pushToast]
  );

  const updateNotificationSettings = useCallback(
    (notificationSettings: NotificationSettings) => {
      setState((prev) => ({ ...prev, notificationSettings }));
      pushToast('Pengaturan notifikasi disimpan', 'success');
    },
    [pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    setState({ ...fresh, profile: buildProfileForRole(activeRole) });
    pushToast('Data simulasi direset', 'info', 'Seluruh stok dan transaksi kembali ke kondisi awal demo.');
  }, [activeRole, pushToast]);

  const value = useMemo<WmsContextValue>(
    () => ({
      state,
      scopedState,
      assignedWarehouseId,
      assignedWarehouse,
      activeRole,
      setActiveRole,
      alerts,
      toasts,
      globalSearch,
      setGlobalSearch,
      pushToast,
      dismissToast,
      recordInbound,
      recordOutbound,
      submitTransfer,
      updateTransferStatus,
      submitOpname,
      confirmOpnameAdjustment,
      addInventoryItem,
      updateInventoryRecord,
      deleteStockRecord,
      updateReorderPoint,
      addWarehouse,
      updateWarehouse,
      deleteWarehouse,
      updateProfile,
      updateNotificationSettings,
      resetDemoData,
    }),
    [
      state,
      scopedState,
      assignedWarehouseId,
      assignedWarehouse,
      activeRole,
      setActiveRole,
      alerts,
      toasts,
      globalSearch,
      pushToast,
      dismissToast,
      recordInbound,
      recordOutbound,
      submitTransfer,
      updateTransferStatus,
      submitOpname,
      confirmOpnameAdjustment,
      addInventoryItem,
      updateInventoryRecord,
      deleteStockRecord,
      updateReorderPoint,
      addWarehouse,
      updateWarehouse,
      deleteWarehouse,
      updateProfile,
      updateNotificationSettings,
      resetDemoData,
    ]
  );

  return <WmsContext.Provider value={value}>{children}</WmsContext.Provider>;
};

export function useWms(): WmsContextValue {
  const ctx = useContext(WmsContext);
  if (!ctx) throw new Error('useWms must be used within WmsProvider');
  return ctx;
}
