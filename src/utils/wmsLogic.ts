import {
  AlertNotification,
  BatchRecord,
  BatchStatus,
  InboundTransaction,
  OutboundTransaction,
  OutboundType,
  StockOpnameRecord,
  StockRecord,
  StockStatus,
  TransferStatus,
  WarehouseTransfer,
  WmsState,
} from '../types/wms';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

export function daysUntilDate(targetISO: string | null, referenceISO: string = formatDateISO(new Date())): number | null {
  if (!targetISO) return null;
  const [ty, tm, td] = targetISO.split('-').map(Number);
  const [ry, rm, rd] = referenceISO.split('-').map(Number);
  const target = Date.UTC(ty, tm - 1, td);
  const ref = Date.UTC(ry, rm - 1, rd);
  return Math.round((target - ref) / 86_400_000);
}

export function formatDisplayDate(iso: string | null, lang: 'id' | 'en' = 'id'): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const months =
    lang === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${months[(m - 1) % 12]} ${y}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function makeStockId(warehouseId: string, itemId: string): string {
  return `${warehouseId}__${itemId}`;
}

export function getStockStatus(quantity: number, reorderPoint: number): StockStatus {
  if (quantity <= 0) return 'Out of Stock';
  if (quantity <= reorderPoint) return 'Low Stock';
  return 'In Stock';
}

export function getBatchStatus(
  expiryDate: string | null,
  warningDays: number = 30,
  referenceISO: string = formatDateISO(new Date())
): BatchStatus {
  if (!expiryDate) return 'Safe';
  const diff = daysUntilDate(expiryDate, referenceISO);
  if (diff === null) return 'Safe';
  if (diff < 0) return 'Expired';
  if (diff <= warningDays) return 'Expiring Soon';
  return 'Safe';
}

export function generateTransactionId(prefix: 'INB' | 'OUT' | 'TRF' | 'OPN', dateISO: string, existingIds: string[]): string {
  const compact = dateISO.replaceAll('-', '');
  const base = `${prefix}-${compact}-`;
  let maxSeq = 0;
  for (const id of existingIds) {
    if (id.startsWith(base)) {
      const num = parseInt(id.slice(base.length), 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${base}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function applyInbound(
  state: WmsState,
  input: {
    date: string;
    itemId: string;
    warehouseId: string;
    quantity: number;
    source: string;
    batchNumber: string;
    expiryDate: string | null;
    notes: string;
  }
): { nextState?: WmsState; transaction?: InboundTransaction; error?: string } {
  const item = state.items.find((i) => i.id === input.itemId);
  const warehouse = state.warehouses.find((w) => w.id === input.warehouseId);
  if (!item) return { error: 'Barang tidak ditemukan.' };
  if (!warehouse) return { error: 'Gudang tujuan tidak ditemukan.' };
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    return { error: 'Jumlah barang masuk harus lebih dari 0.' };
  }
  if (!input.source.trim()) return { error: 'Sumber barang / pemasok wajib diisi.' };
  if (!input.date) return { error: 'Tanggal penerimaan wajib diisi.' };

  const cleanBatch = input.batchNumber.trim();
  const txId = generateTransactionId(
    'INB',
    input.date,
    state.inbound.map((t) => t.id)
  );
  const nowISO = new Date().toISOString();

  const transaction: InboundTransaction = {
    id: txId,
    date: input.date,
    itemId: item.id,
    category: item.category,
    quantity: input.quantity,
    unit: item.unit,
    warehouseId: warehouse.id,
    source: input.source.trim(),
    batchNumber: cleanBatch || `B-${txId.slice(-7).replace('-', '')}`,
    expiryDate: input.expiryDate || null,
    notes: input.notes.trim(),
    createdBy: state.profile.name,
    createdAt: nowISO,
  };

  // Update or insert stock record
  const stockId = makeStockId(warehouse.id, item.id);
  const existingStockIdx = state.stocks.findIndex((s) => s.id === stockId);
  let nextStocks: StockRecord[];
  if (existingStockIdx >= 0) {
    nextStocks = state.stocks.map((s, idx) =>
      idx === existingStockIdx
        ? { ...s, quantity: s.quantity + input.quantity, updatedAt: nowISO }
        : s
    );
  } else {
    nextStocks = [
      ...state.stocks,
      {
        id: stockId,
        warehouseId: warehouse.id,
        itemId: item.id,
        quantity: input.quantity,
        reorderPoint: Math.max(10, Math.round(input.quantity * 0.2)),
        updatedAt: nowISO,
      },
    ];
  }

  // Update or insert batch record
  let nextBatches: BatchRecord[] = [...state.batches];
  const existingBatchIdx = nextBatches.findIndex(
    (b) =>
      b.batchNumber.toLowerCase() === transaction.batchNumber.toLowerCase() &&
      b.itemId === item.id &&
      b.warehouseId === warehouse.id
  );
  if (existingBatchIdx >= 0) {
    nextBatches = nextBatches.map((b, idx) =>
      idx === existingBatchIdx
        ? {
            ...b,
            initialQuantity: b.initialQuantity + input.quantity,
            remainingQuantity: b.remainingQuantity + input.quantity,
            expiryDate: transaction.expiryDate ?? b.expiryDate,
          }
        : b
    );
  } else {
    nextBatches = [
      {
        id: `BATCH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        batchNumber: transaction.batchNumber,
        itemId: item.id,
        warehouseId: warehouse.id,
        initialQuantity: input.quantity,
        remainingQuantity: input.quantity,
        receivedDate: input.date,
        expiryDate: transaction.expiryDate,
        notes: input.notes.trim() || `Inbound ${txId}`,
      },
      ...nextBatches,
    ];
  }

  return {
    transaction,
    nextState: {
      ...state,
      stocks: nextStocks,
      batches: nextBatches,
      inbound: [transaction, ...state.inbound],
    },
  };
}

export function applyOutbound(
  state: WmsState,
  input: {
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
  }
): { nextState?: WmsState; transaction?: OutboundTransaction; error?: string } {
  const item = state.items.find((i) => i.id === input.itemId);
  const warehouse = state.warehouses.find((w) => w.id === input.warehouseId);
  if (!item) return { error: 'Barang tidak ditemukan.' };
  if (!warehouse) return { error: 'Gudang asal tidak ditemukan.' };

  // Strict business rule: Packaging cannot be dispatched standalone without eggs
  if (item.category === 'Bahan Kemasan') {
    return {
      error:
        'Bahan kemasan (Egg Tray / Egg Carton) tidak dapat dikeluarkan secara terpisah tanpa produk telur.',
    };
  }

  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    return { error: 'Jumlah barang keluar harus lebih dari 0.' };
  }
  if (!input.destination.trim()) return { error: 'Tujuan pengeluaran wajib diisi.' };
  if (!input.officer.trim()) return { error: 'Nama petugas wajib diisi.' };
  if (!input.date) return { error: 'Tanggal pengeluaran wajib diisi.' };

  const stockId = makeStockId(warehouse.id, item.id);
  const stockRecord = state.stocks.find((s) => s.id === stockId);
  const availableStock = stockRecord?.quantity ?? 0;

  if (input.quantity > availableStock) {
    return {
      error: `Stok tidak mencukupi. Stok tersedia di ${warehouse.name}: ${formatNumber(availableStock)} ${item.unit}.`,
    };
  }

  // Validate optional bundled packaging when dispatching eggs
  let bundledRecord: OutboundTransaction['bundledPackaging'] | undefined;
  let bundledStockId: string | null = null;
  if (
    item.category === 'Produk Telur' &&
    input.bundledPackaging &&
    input.bundledPackaging.quantity > 0
  ) {
    const pkgItem = state.items.find((i) => i.id === input.bundledPackaging!.itemId);
    if (!pkgItem || pkgItem.category !== 'Bahan Kemasan') {
      return { error: 'Item kemasan bundling tidak valid.' };
    }
    const pkgStockId = makeStockId(warehouse.id, pkgItem.id);
    const pkgStock = state.stocks.find((s) => s.id === pkgStockId);
    const pkgAvailable = pkgStock?.quantity ?? 0;
    if (input.bundledPackaging.quantity > pkgAvailable) {
      return {
        error: `Stok kemasan ${pkgItem.name} tidak mencukupi di ${warehouse.name} (tersedia ${formatNumber(pkgAvailable)} ${pkgItem.unit}).`,
      };
    }
    bundledStockId = pkgStockId;
    bundledRecord = {
      itemId: pkgItem.id,
      quantity: input.bundledPackaging.quantity,
      unit: pkgItem.unit,
    };
  }

  // Validate manual batch selection if batches exist for this warehouse+item
  const matchingBatches = state.batches.filter(
    (b) => b.warehouseId === warehouse.id && b.itemId === item.id && b.remainingQuantity > 0
  );
  const selectedBatchNumber = input.batchNumber.trim();
  let batchIdx = -1;

  if (selectedBatchNumber) {
    batchIdx = state.batches.findIndex(
      (b) =>
        b.warehouseId === warehouse.id &&
        b.itemId === item.id &&
        b.batchNumber === selectedBatchNumber
    );
    if (batchIdx >= 0 && input.quantity > state.batches[batchIdx].remainingQuantity) {
      return {
        error: `Stok batch ${selectedBatchNumber} tidak mencukupi. Sisa batch: ${formatNumber(state.batches[batchIdx].remainingQuantity)} ${item.unit}.`,
      };
    }
    if (batchIdx < 0 && matchingBatches.length > 0) {
      return { error: 'Silakan pilih batch yang valid dari daftar yang tersedia.' };
    }
  } else if (matchingBatches.length > 0) {
    return { error: 'Pilih nomor batch secara manual terlebih dahulu.' };
  }

  const txId = generateTransactionId(
    'OUT',
    input.date,
    state.outbound.map((t) => t.id)
  );
  const nowISO = new Date().toISOString();

  const transaction: OutboundTransaction = {
    id: txId,
    date: input.date,
    itemId: item.id,
    warehouseId: warehouse.id,
    quantity: input.quantity,
    unit: item.unit,
    outboundType: input.outboundType,
    destination: input.destination.trim(),
    batchNumber: selectedBatchNumber || 'NON-BATCH',
    officer: input.officer.trim(),
    notes: input.notes.trim(),
    bundledPackaging: bundledRecord,
    createdAt: nowISO,
  };

  const nextStocks = state.stocks.map((s) => {
    if (s.id === stockId) {
      return { ...s, quantity: Math.max(0, s.quantity - input.quantity), updatedAt: nowISO };
    }
    if (bundledStockId && bundledRecord && s.id === bundledStockId) {
      return {
        ...s,
        quantity: Math.max(0, s.quantity - bundledRecord.quantity),
        updatedAt: nowISO,
      };
    }
    return s;
  });

  let nextBatches =
    batchIdx >= 0
      ? state.batches.map((b, idx) =>
          idx === batchIdx
            ? { ...b, remainingQuantity: Math.max(0, b.remainingQuantity - input.quantity) }
            : b
        )
      : state.batches;

  // Also deduct bundled packaging from the first available batch in the warehouse (if tracked)
  if (bundledRecord) {
    let remainingToDeduct = bundledRecord.quantity;
    nextBatches = nextBatches.map((b) => {
      if (
        remainingToDeduct > 0 &&
        b.warehouseId === warehouse.id &&
        b.itemId === bundledRecord!.itemId &&
        b.remainingQuantity > 0
      ) {
        const deduct = Math.min(b.remainingQuantity, remainingToDeduct);
        remainingToDeduct -= deduct;
        return { ...b, remainingQuantity: b.remainingQuantity - deduct };
      }
      return b;
    });
  }

  return {
    transaction,
    nextState: {
      ...state,
      stocks: nextStocks,
      batches: nextBatches,
      outbound: [transaction, ...state.outbound],
    },
  };
}

export function createTransferRequest(
  state: WmsState,
  input: {
    requestDate: string;
    sourceWarehouseId: string;
    destinationWarehouseId: string;
    itemId: string;
    quantity: number;
    batchNumber: string;
    requestedBy: string;
    notes: string;
  }
): { nextState?: WmsState; transfer?: WarehouseTransfer; error?: string } {
  if (input.sourceWarehouseId === input.destinationWarehouseId) {
    return { error: 'Gudang asal dan gudang tujuan tidak boleh sama.' };
  }
  const item = state.items.find((i) => i.id === input.itemId);
  const src = state.warehouses.find((w) => w.id === input.sourceWarehouseId);
  const dst = state.warehouses.find((w) => w.id === input.destinationWarehouseId);
  if (!item || !src || !dst) return { error: 'Data barang atau gudang tidak valid.' };
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    return { error: 'Jumlah transfer harus lebih dari 0.' };
  }
  const srcStock = state.stocks.find((s) => s.id === makeStockId(src.id, item.id));
  if (!srcStock || input.quantity > srcStock.quantity) {
    return {
      error: `Stok di ${src.name} tidak mencukupi (tersedia: ${formatNumber(srcStock?.quantity ?? 0)} ${item.unit}).`,
    };
  }
  const cleanBatch = input.batchNumber.trim();
  if (cleanBatch) {
    const batch = state.batches.find(
      (b) => b.warehouseId === src.id && b.itemId === item.id && b.batchNumber === cleanBatch
    );
    if (batch && input.quantity > batch.remainingQuantity) {
      return {
        error: `Sisa batch ${cleanBatch} di ${src.name} hanya ${formatNumber(batch.remainingQuantity)} ${item.unit}.`,
      };
    }
  }

  const nowISO = new Date().toISOString();
  const id = generateTransactionId(
    'TRF',
    input.requestDate,
    state.transfers.map((t) => t.id)
  );

  const transfer: WarehouseTransfer = {
    id,
    requestDate: input.requestDate,
    sourceWarehouseId: src.id,
    destinationWarehouseId: dst.id,
    itemId: item.id,
    quantity: input.quantity,
    unit: item.unit,
    batchNumber: cleanBatch || 'GENERAL',
    requestedBy: input.requestedBy.trim() || state.profile.name,
    notes: input.notes.trim(),
    status: 'Requested',
    history: [
      {
        status: 'Requested',
        timestamp: nowISO,
        actor: input.requestedBy.trim() || state.profile.name,
        note: `Pengajuan transfer dari ${src.name} ke ${dst.name}.`,
      },
    ],
    updatedAt: nowISO,
  };

  return {
    transfer,
    nextState: {
      ...state,
      transfers: [transfer, ...state.transfers],
    },
  };
}

export function transitionTransferStatus(
  state: WmsState,
  transferId: string,
  targetStatus: TransferStatus,
  note?: string
): { nextState?: WmsState; error?: string } {
  const idx = state.transfers.findIndex((t) => t.id === transferId);
  if (idx < 0) return { error: 'Data transfer tidak ditemukan.' };
  const trf = state.transfers[idx];
  const nowISO = new Date().toISOString();
  const actor = state.profile.name;

  // Enforce strict state machine transitions
  const allowed: Record<TransferStatus, TransferStatus[]> = {
    Requested: ['Approved', 'Rejected'],
    Approved: ['Shipped', 'Rejected'],
    Shipped: ['Received'],
    Received: [],
    Rejected: [],
  };

  if (!allowed[trf.status].includes(targetStatus)) {
    return {
      error: `Perubahan status dari ${trf.status} ke ${targetStatus} tidak diizinkan.`,
    };
  }

  let nextStocks = state.stocks;
  let nextBatches = state.batches;

  if (targetStatus === 'Shipped') {
    const srcStockId = makeStockId(trf.sourceWarehouseId, trf.itemId);
    const srcStock = state.stocks.find((s) => s.id === srcStockId);
    const available = srcStock?.quantity ?? 0;
    if (trf.quantity > available) {
      return {
        error: `Pengiriman gagal: stok gudang asal tidak mencukupi (tersedia ${formatNumber(available)} ${trf.unit}).`,
      };
    }

    // Deduct source stock immediately upon Shipped; do NOT add to destination yet!
    nextStocks = state.stocks.map((s) =>
      s.id === srcStockId
        ? { ...s, quantity: Math.max(0, s.quantity - trf.quantity), updatedAt: nowISO }
        : s
    );

    // Deduct from source batch if matching
    const srcBatchIdx = state.batches.findIndex(
      (b) =>
        b.warehouseId === trf.sourceWarehouseId &&
        b.itemId === trf.itemId &&
        b.batchNumber === trf.batchNumber
    );
    if (srcBatchIdx >= 0) {
      if (trf.quantity > state.batches[srcBatchIdx].remainingQuantity) {
        return {
          error: `Pengiriman gagal: sisa batch ${trf.batchNumber} tidak mencukupi.`,
        };
      }
      nextBatches = state.batches.map((b, i) =>
        i === srcBatchIdx
          ? { ...b, remainingQuantity: Math.max(0, b.remainingQuantity - trf.quantity) }
          : b
      );
    }
  }

  if (targetStatus === 'Received') {
    // Only add to destination stock when Confirmed Received (prevents double counting)
    const dstStockId = makeStockId(trf.destinationWarehouseId, trf.itemId);
    const dstExists = state.stocks.some((s) => s.id === dstStockId);
    if (dstExists) {
      nextStocks = state.stocks.map((s) =>
        s.id === dstStockId
          ? { ...s, quantity: s.quantity + trf.quantity, updatedAt: nowISO }
          : s
      );
    } else {
      nextStocks = [
        ...state.stocks,
        {
          id: dstStockId,
          warehouseId: trf.destinationWarehouseId,
          itemId: trf.itemId,
          quantity: trf.quantity,
          reorderPoint: Math.max(10, Math.round(trf.quantity * 0.2)),
          updatedAt: nowISO,
        },
      ];
    }

    // Carry batch expiry metadata to destination warehouse
    const sourceBatch = state.batches.find(
      (b) =>
        b.warehouseId === trf.sourceWarehouseId &&
        b.itemId === trf.itemId &&
        b.batchNumber === trf.batchNumber
    );
    const dstBatchIdx = state.batches.findIndex(
      (b) =>
        b.warehouseId === trf.destinationWarehouseId &&
        b.itemId === trf.itemId &&
        b.batchNumber === trf.batchNumber
    );
    if (dstBatchIdx >= 0) {
      nextBatches = state.batches.map((b, i) =>
        i === dstBatchIdx
          ? {
              ...b,
              initialQuantity: b.initialQuantity + trf.quantity,
              remainingQuantity: b.remainingQuantity + trf.quantity,
            }
          : b
      );
    } else {
      nextBatches = [
        {
          id: `BATCH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          batchNumber: trf.batchNumber === 'GENERAL' ? `TR-${trf.id.slice(-7)}` : trf.batchNumber,
          itemId: trf.itemId,
          warehouseId: trf.destinationWarehouseId,
          initialQuantity: trf.quantity,
          remainingQuantity: trf.quantity,
          receivedDate: formatDateISO(new Date()),
          expiryDate: sourceBatch?.expiryDate ?? null,
          notes: `Transfer dari ${trf.id}`,
        },
        ...state.batches,
      ];
    }
  }

  const defaultNotes: Record<TransferStatus, string> = {
    Requested: 'Pengajuan dibuat.',
    Approved: 'Transfer disetujui untuk persiapan pengiriman.',
    Shipped: 'Barang telah diberangkatkan dari gudang asal (in-transit).',
    Received: 'Barang telah diterima dan masuk ke stok gudang tujuan.',
    Rejected: 'Permintaan transfer ditolak.',
  };

  const updatedTransfer: WarehouseTransfer = {
    ...trf,
    status: targetStatus,
    updatedAt: nowISO,
    history: [
      ...trf.history,
      {
        status: targetStatus,
        timestamp: nowISO,
        actor,
        note: note?.trim() || defaultNotes[targetStatus],
      },
    ],
  };

  return {
    nextState: {
      ...state,
      stocks: nextStocks,
      batches: nextBatches,
      transfers: state.transfers.map((t, i) => (i === idx ? updatedTransfer : t)),
    },
  };
}

export function createOpnameRecord(
  state: WmsState,
  input: {
    date: string;
    warehouseId: string;
    itemId: string;
    physicalStock: number;
    reason: string;
  }
): { nextState?: WmsState; record?: StockOpnameRecord; error?: string } {
  if (!Number.isFinite(input.physicalStock) || input.physicalStock < 0) {
    return { error: 'Stok fisik tidak boleh bernilai negatif.' };
  }
  const stockId = makeStockId(input.warehouseId, input.itemId);
  const stock = state.stocks.find((s) => s.id === stockId);
  if (!stock) return { error: 'Data stok barang pada gudang tersebut tidak ditemukan.' };
  const discrepancy = input.physicalStock - stock.quantity;
  if (discrepancy !== 0 && !input.reason.trim()) {
    return { error: 'Alasan selisih wajib diisi jika terdapat perbedaan stok.' };
  }

  const id = generateTransactionId(
    'OPN',
    input.date,
    state.opnames.map((o) => o.id)
  );
  const record: StockOpnameRecord = {
    id,
    date: input.date,
    warehouseId: input.warehouseId,
    itemId: input.itemId,
    systemStock: stock.quantity,
    physicalStock: input.physicalStock,
    discrepancy,
    reason: input.reason.trim() || 'Sesuai (tidak ada selisih)',
    checkedBy: state.profile.name,
    status: 'Pending Review',
  };

  return {
    record,
    nextState: {
      ...state,
      opnames: [record, ...state.opnames],
    },
  };
}

export function authorizeOpnameAdjustment(
  state: WmsState,
  opnameId: string
): { nextState?: WmsState; error?: string } {
  if (!state.profile.canAuthorizeAdjustment) {
    return { error: 'Anda tidak memiliki wewenang untuk melakukan adjustment stok.' };
  }
  const idx = state.opnames.findIndex((o) => o.id === opnameId);
  if (idx < 0) return { error: 'Catatan stock opname tidak ditemukan.' };
  const rec = state.opnames[idx];
  if (rec.status === 'Adjusted') return { error: 'Adjustment sudah pernah dikonfirmasi.' };

  const nowISO = new Date().toISOString();
  const stockId = makeStockId(rec.warehouseId, rec.itemId);
  const nextStocks = state.stocks.map((s) =>
    s.id === stockId ? { ...s, quantity: rec.physicalStock, updatedAt: nowISO } : s
  );

  const nextOpnames = state.opnames.map((o, i) =>
    i === idx
      ? {
          ...o,
          status: 'Adjusted' as const,
          adjustedBy: state.profile.name,
          adjustedAt: nowISO,
        }
      : o
  );

  return {
    nextState: {
      ...state,
      stocks: nextStocks,
      opnames: nextOpnames,
    },
  };
}

export function buildNotifications(state: WmsState, referenceISO: string = formatDateISO(new Date())): AlertNotification[] {
  const alerts: AlertNotification[] = [];
  const { lowStockAlertsEnabled, expiryAlertsEnabled, transferAlertsEnabled, expiryWarningDays } =
    state.notificationSettings;

  if (lowStockAlertsEnabled) {
    for (const stock of state.stocks) {
      const status = getStockStatus(stock.quantity, stock.reorderPoint);
      if (status === 'Out of Stock' || status === 'Low Stock') {
        const item = state.items.find((i) => i.id === stock.itemId);
        const wh = state.warehouses.find((w) => w.id === stock.warehouseId);
        if (!item || !wh) continue;
        alerts.push({
          id: `stk-${stock.id}`,
          type: status === 'Out of Stock' ? 'out_of_stock' : 'low_stock',
          title: status === 'Out of Stock' ? `Stok Habis: ${item.name}` : `Stok Menipis: ${item.name}`,
          description: `${wh.name} · ${formatNumber(stock.quantity)} ${item.unit} (ROP: ${formatNumber(stock.reorderPoint)} ${item.unit})`,
          route: '/inventory',
          severity: status === 'Out of Stock' ? 'critical' : 'warning',
        });
      }
    }
  }

  if (expiryAlertsEnabled) {
    for (const batch of state.batches) {
      if (batch.remainingQuantity <= 0) continue;
      const status = getBatchStatus(batch.expiryDate, expiryWarningDays, referenceISO);
      if (status === 'Expired' || status === 'Expiring Soon') {
        const item = state.items.find((i) => i.id === batch.itemId);
        const wh = state.warehouses.find((w) => w.id === batch.warehouseId);
        if (!item || !wh) continue;
        const days = daysUntilDate(batch.expiryDate, referenceISO);
        alerts.push({
          id: `bat-${batch.id}`,
          type: status === 'Expired' ? 'expired' : 'expiring',
          title: status === 'Expired' ? `Batch Kedaluwarsa: ${batch.batchNumber}` : `Segera Kedaluwarsa: ${batch.batchNumber}`,
          description: `${item.name} (${wh.name}) · ${days !== null && days < 0 ? `Lewat ${Math.abs(days)} hari` : `${days} hari lagi`}`,
          route: '/batches',
          severity: status === 'Expired' ? 'critical' : 'warning',
        });
      }
    }
  }

  if (transferAlertsEnabled) {
    for (const trf of state.transfers) {
      if (trf.status === 'Requested' || trf.status === 'Shipped') {
        const item = state.items.find((i) => i.id === trf.itemId);
        alerts.push({
          id: `trf-${trf.id}`,
          type: 'transfer_pending',
          title: trf.status === 'Requested' ? `Menunggu Persetujuan: ${trf.id}` : `Dalam Pengiriman: ${trf.id}`,
          description: `${item?.name ?? trf.itemId} · ${formatNumber(trf.quantity)} ${trf.unit}`,
          route: '/transfers',
          severity: 'info',
        });
      }
    }
  }

  return alerts;
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const escapeCell = (cell: string | number | null | undefined): string => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replaceAll('"', '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
