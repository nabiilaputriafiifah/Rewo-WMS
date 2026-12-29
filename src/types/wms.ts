export type ItemCategory =
  | 'Pakan Ayam'
  | 'Obat & Vitamin'
  | 'Vaksin'
  | 'Perlengkapan Peternakan'
  | 'Bahan Kemasan'
  | 'Produk Telur';

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export type BatchStatus = 'Safe' | 'Expiring Soon' | 'Expired';

export type TransferStatus = 'Requested' | 'Approved' | 'Shipped' | 'Received' | 'Rejected';

export type OutboundType =
  | 'Operasional Peternakan'
  | 'Kebutuhan Produksi'
  | 'Distribusi Produk'
  | 'Kebutuhan Lainnya';

export type ActorRole = 'management' | 'head' | 'staff';

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  location: string;
  type: 'Pusat' | 'Peternakan' | 'Kemasan' | 'Produk Jadi' | 'Kemasan & Produk Jadi';
  manager: string;
  capacityNote: string;
}

export interface ItemMaster {
  id: string;
  code: string;
  name: string;
  category: ItemCategory;
  unit: string;
  description: string;
  tracksExpiry: boolean;
}

export interface StockRecord {
  id: string; // `${warehouseId}__${itemId}`
  warehouseId: string;
  itemId: string;
  quantity: number;
  reorderPoint: number;
  updatedAt: string;
}

export interface BatchRecord {
  id: string;
  batchNumber: string;
  itemId: string;
  warehouseId: string;
  initialQuantity: number;
  remainingQuantity: number;
  receivedDate: string; // YYYY-MM-DD
  expiryDate: string | null; // YYYY-MM-DD or null
  notes?: string;
}

export interface InboundTransaction {
  id: string; // e.g., INB-20261229-001
  date: string; // YYYY-MM-DD
  itemId: string;
  category: ItemCategory;
  quantity: number;
  unit: string;
  warehouseId: string;
  source: string;
  batchNumber: string;
  expiryDate: string | null;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface OutboundTransaction {
  id: string; // e.g., OUT-20261229-001
  date: string; // YYYY-MM-DD
  itemId: string;
  warehouseId: string;
  quantity: number;
  unit: string;
  outboundType: OutboundType;
  destination: string;
  batchNumber: string;
  officer: string;
  notes: string;
  bundledPackaging?: {
    itemId: string;
    quantity: number;
    unit: string;
  };
  createdAt: string;
}

export interface TransferHistoryEntry {
  status: TransferStatus;
  timestamp: string;
  actor: string;
  note: string;
}

export interface WarehouseTransfer {
  id: string; // e.g., TRF-20261229-001
  requestDate: string; // YYYY-MM-DD
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  itemId: string;
  quantity: number;
  unit: string;
  batchNumber: string;
  requestedBy: string;
  notes: string;
  status: TransferStatus;
  history: TransferHistoryEntry[];
  updatedAt: string;
}

export interface StockOpnameRecord {
  id: string; // e.g., OPN-20261229-001
  date: string; // YYYY-MM-DD
  warehouseId: string;
  itemId: string;
  systemStock: number;
  physicalStock: number;
  discrepancy: number;
  reason: string;
  checkedBy: string;
  status: 'Pending Review' | 'Adjusted';
  adjustedBy?: string;
  adjustedAt?: string;
}

export interface UserProfile {
  name: string;
  role: string;
  email: string;
  department: string;
  canAuthorizeAdjustment: boolean;
  canApproveTransfer: boolean;
}

export interface NotificationSettings {
  expiryWarningDays: number;
  lowStockAlertsEnabled: boolean;
  expiryAlertsEnabled: boolean;
  transferAlertsEnabled: boolean;
}

export interface WmsState {
  warehouses: Warehouse[];
  items: ItemMaster[];
  stocks: StockRecord[];
  batches: BatchRecord[];
  inbound: InboundTransaction[];
  outbound: OutboundTransaction[];
  transfers: WarehouseTransfer[];
  opnames: StockOpnameRecord[];
  profile: UserProfile;
  notificationSettings: NotificationSettings;
}

export interface AlertNotification {
  id: string;
  type: 'low_stock' | 'out_of_stock' | 'expiring' | 'expired' | 'transfer_pending';
  title: string;
  description: string;
  route: string;
  severity: 'critical' | 'warning' | 'info';
}
