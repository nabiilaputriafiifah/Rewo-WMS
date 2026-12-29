import { ActorRole, UserProfile, WmsState } from '../types/wms';

export type RolePermissionKey =
  | 'canRecordTransactions'
  | 'canRequestTransfer'
  | 'canApproveTransfer'
  | 'canExecuteTransfer'
  | 'canSubmitOpname'
  | 'canAuthorizeAdjustment'
  | 'canManageMasterInventory'
  | 'canAccessReports'
  | 'canAccessSettings';

export interface ActorRoleConfig {
  id: ActorRole;
  code: string;
  label: { id: string; en: string };
  shortLabel: { id: string; en: string };
  scope: { id: string; en: string };
  locationLabel: { id: string; en: string };
  assignedWarehouseId: string | null; // null = company-wide oversight (all warehouses)
  personaName: string;
  initials: string;
  email: string;
  department: { id: string; en: string };
  navPaths: string[];
  permissions: Record<RolePermissionKey, boolean>;
}

export const ACTOR_ROLE_ORDER: ActorRole[] = ['management', 'head', 'staff'];

export const ACTOR_ROLE_CONFIGS: Record<ActorRole, ActorRoleConfig> = {
  management: {
    id: 'management',
    code: 'MGT',
    label: { id: 'Manajemen Gudang', en: 'Warehouse Management' },
    shortLabel: { id: 'Manajemen', en: 'Management' },
    scope: {
      id: 'Mengawasi seluruh gudang perusahaan',
      en: 'Company-wide warehouse oversight',
    },
    locationLabel: {
      id: 'Semua Lokasi (7 Gudang)',
      en: 'All Sites (7 Warehouses)',
    },
    assignedWarehouseId: null,
    personaName: 'Hendra Kusuma',
    initials: 'HK',
    email: 'hendra.kusuma@rewoberdaya.co.id',
    department: {
      id: 'Direktorat Operasional & Supply Chain',
      en: 'Operations & Supply Chain',
    },
    navPaths: ['/', '/inventory', '/batches', '/transfers', '/opname', '/reports', '/settings'],
    permissions: {
      canRecordTransactions: false,
      canRequestTransfer: false,
      canApproveTransfer: false,
      canExecuteTransfer: false,
      canSubmitOpname: false,
      canAuthorizeAdjustment: false,
      canManageMasterInventory: false,
      canAccessReports: true,
      canAccessSettings: true,
    },
  },
  head: {
    id: 'head',
    code: 'KPG',
    label: { id: 'Kepala Gudang', en: 'Warehouse Head' },
    shortLabel: { id: 'Kepala Gudang', en: 'WH Head' },
    scope: {
      id: 'Pengawasan dan persetujuan operasional gudang',
      en: 'Warehouse supervision and operational approvals',
    },
    locationLabel: {
      id: 'Farm B Warehouse',
      en: 'Farm B Warehouse',
    },
    assignedWarehouseId: 'WH-03',
    personaName: 'Bambang Wijaya',
    initials: 'BW',
    email: 'bambang.wijaya@rewoberdaya.co.id',
    department: {
      id: 'Kepala Gudang Farm B',
      en: 'Farm B Warehouse Head',
    },
    navPaths: [
      '/',
      '/transfers',
      '/opname',
      '/inventory',
      '/inbound',
      '/outbound',
      '/batches',
      '/reports',
      '/settings',
    ],
    permissions: {
      canRecordTransactions: true,
      canRequestTransfer: true,
      canApproveTransfer: true,
      canExecuteTransfer: true,
      canSubmitOpname: false, // Only Warehouse Staff performs stock opname input
      canAuthorizeAdjustment: true,
      canManageMasterInventory: true,
      canAccessReports: true,
      canAccessSettings: true,
    },
  },
  staff: {
    id: 'staff',
    code: 'PTG',
    label: { id: 'Petugas Gudang', en: 'Warehouse Staff' },
    shortLabel: { id: 'Petugas', en: 'WH Staff' },
    scope: {
      id: 'Pelaksanaan transaksi dan pencatatan persediaan',
      en: 'Transaction execution and inventory recording',
    },
    locationLabel: {
      id: 'Farm A Warehouse',
      en: 'Farm A Warehouse',
    },
    assignedWarehouseId: 'WH-02',
    personaName: 'Rudi Hartono',
    initials: 'RH',
    email: 'rudi.hartono@rewoberdaya.co.id',
    department: {
      id: 'Operasional Gudang Farm A',
      en: 'Farm A Warehouse Operations',
    },
    navPaths: ['/', '/inbound', '/outbound', '/opname', '/transfers', '/inventory', '/batches'],
    permissions: {
      canRecordTransactions: true,
      canRequestTransfer: true,
      canExecuteTransfer: true,
      canApproveTransfer: false,
      canSubmitOpname: true,
      canAuthorizeAdjustment: false,
      canManageMasterInventory: false,
      canAccessReports: false,
      canAccessSettings: false,
    },
  },
};

export function getRoleConfig(role: ActorRole): ActorRoleConfig {
  return ACTOR_ROLE_CONFIGS[role];
}

export function canPerform(role: ActorRole, permission: RolePermissionKey): boolean {
  return ACTOR_ROLE_CONFIGS[role].permissions[permission];
}

export function isNavVisibleForRole(role: ActorRole, path: string): boolean {
  return ACTOR_ROLE_CONFIGS[role].navPaths.includes(path);
}

export function getAssignedWarehouseId(role: ActorRole): string | null {
  return ACTOR_ROLE_CONFIGS[role].assignedWarehouseId;
}

export function canAccessWarehouse(
  assignedWarehouseId: string | null,
  targetWarehouseId: string
): boolean {
  return assignedWarehouseId === null || assignedWarehouseId === targetWarehouseId;
}

export function canAccessTransfer(
  assignedWarehouseId: string | null,
  transfer: { sourceWarehouseId: string; destinationWarehouseId: string }
): boolean {
  if (assignedWarehouseId === null) return true;
  return (
    transfer.sourceWarehouseId === assignedWarehouseId ||
    transfer.destinationWarehouseId === assignedWarehouseId
  );
}

export function scopeWmsState(state: WmsState, assignedWarehouseId: string | null): WmsState {
  if (assignedWarehouseId === null) return state;
  return {
    ...state,
    warehouses: state.warehouses.filter((w) => w.id === assignedWarehouseId),
    stocks: state.stocks.filter((s) => s.warehouseId === assignedWarehouseId),
    batches: state.batches.filter((b) => b.warehouseId === assignedWarehouseId),
    inbound: state.inbound.filter((tx) => tx.warehouseId === assignedWarehouseId),
    outbound: state.outbound.filter((tx) => tx.warehouseId === assignedWarehouseId),
    opnames: state.opnames.filter((op) => op.warehouseId === assignedWarehouseId),
    transfers: state.transfers.filter((tr) => canAccessTransfer(assignedWarehouseId, tr)),
  };
}

export function buildProfileForRole(role: ActorRole, lang: 'id' | 'en' = 'id'): UserProfile {
  const cfg = ACTOR_ROLE_CONFIGS[role];
  return {
    name: cfg.personaName,
    role: cfg.label[lang],
    email: cfg.email,
    department: cfg.department[lang],
    canAuthorizeAdjustment: cfg.permissions.canAuthorizeAdjustment,
    canApproveTransfer: cfg.permissions.canApproveTransfer,
  };
}
