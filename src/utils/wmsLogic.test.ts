import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../data/seedData';
import {
  applyInbound,
  applyOutbound,
  authorizeOpnameAdjustment,
  createOpnameRecord,
  createTransferRequest,
  getBatchStatus,
  getStockStatus,
  makeStockId,
  transitionTransferStatus,
} from './wmsLogic';

test('seedData contains exactly 7 warehouses: Central, Farm A–E, and Packing & Finished Goods', () => {
  const state = createSeedData();
  assert.equal(state.warehouses.length, 7);
  const names = state.warehouses.map((w) => w.name);
  assert.ok(names.includes('Central Warehouse'));
  assert.ok(names.includes('Farm A Warehouse'));
  assert.ok(names.includes('Farm B Warehouse'));
  assert.ok(names.includes('Farm C Warehouse'));
  assert.ok(names.includes('Farm D Warehouse'));
  assert.ok(names.includes('Farm E Warehouse'));
  assert.ok(names.includes('Packing & Finished Goods Warehouse'));
});

test('seedData outbound contains zero standalone packaging items', () => {
  const state = createSeedData();
  const packagingIds = new Set(
    state.items.filter((i) => i.category === 'Bahan Kemasan').map((i) => i.id)
  );
  for (const tx of state.outbound) {
    assert.equal(
      packagingIds.has(tx.itemId),
      false,
      `Found standalone packaging outbound: ${tx.id}`
    );
  }
});

test('applyOutbound blocks standalone Egg Tray / Egg Carton dispatch', () => {
  const state = createSeedData();
  const res = applyOutbound(state, {
    date: '2026-12-29',
    itemId: 'ITEM-PKG-001',
    warehouseId: 'WH-07',
    quantity: 100,
    outboundType: 'Kebutuhan Produksi',
    destination: 'Unit Sortir',
    batchNumber: 'PKG-2612-T1',
    officer: 'Dwi',
    notes: 'Harus ditolak',
  });
  assert.ok(res.error);
});

test('applyOutbound deducts bundled packaging when shipping egg products', () => {
  const state = createSeedData();
  const eggStockId = makeStockId('WH-07', 'ITEM-TEL-001');
  const pkgStockId = makeStockId('WH-07', 'ITEM-PKG-002');
  const eggBefore = state.stocks.find((s) => s.id === eggStockId)!.quantity;
  const pkgBefore = state.stocks.find((s) => s.id === pkgStockId)!.quantity;

  const res = applyOutbound(state, {
    date: '2026-12-29',
    itemId: 'ITEM-TEL-001',
    warehouseId: 'WH-07',
    quantity: 250,
    outboundType: 'Distribusi Produk',
    destination: 'Retail Mitra',
    batchNumber: 'TEL-2612-R1',
    officer: 'Dwi Santoso',
    notes: 'Kirim telur + karton',
    bundledPackaging: { itemId: 'ITEM-PKG-002', quantity: 250 },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.nextState!.stocks.find((s) => s.id === eggStockId)!.quantity, eggBefore - 250);
  assert.equal(res.nextState!.stocks.find((s) => s.id === pkgStockId)!.quantity, pkgBefore - 250);
  assert.equal(res.transaction!.bundledPackaging?.quantity, 250);
});

test('getStockStatus distinguishes In Stock, Low Stock, and Out of Stock', () => {
  assert.equal(getStockStatus(0, 100), 'Out of Stock');
  assert.equal(getStockStatus(100, 100), 'Low Stock');
  assert.equal(getStockStatus(50, 100), 'Low Stock');
  assert.equal(getStockStatus(101, 100), 'In Stock');
});

test('getBatchStatus classifies Safe, Expiring Soon, and Expired', () => {
  const ref = '2026-12-29';
  assert.equal(getBatchStatus(null, 30, ref), 'Safe');
  assert.equal(getBatchStatus('2026-12-28', 30, ref), 'Expired');
  assert.equal(getBatchStatus('2027-01-10', 30, ref), 'Expiring Soon');
  assert.equal(getBatchStatus('2027-03-15', 30, ref), 'Safe');
});

test('applyInbound increases warehouse stock and creates/updates batch', () => {
  const state = createSeedData();
  const stockId = makeStockId('WH-01', 'ITEM-PKN-001');
  const before = state.stocks.find((s) => s.id === stockId)!.quantity;

  const res = applyInbound(state, {
    date: '2026-12-29',
    itemId: 'ITEM-PKN-001',
    warehouseId: 'WH-01',
    quantity: 500,
    source: 'PT Nutrisi Unggas Jaya',
    batchNumber: 'B-TEST-001',
    expiryDate: '2027-04-01',
    notes: 'Uji penerimaan',
  });

  assert.equal(res.error, undefined);
  assert.ok(res.nextState);
  const after = res.nextState!.stocks.find((s) => s.id === stockId)!.quantity;
  assert.equal(after, before + 500);
  const batch = res.nextState!.batches.find((b) => b.batchNumber === 'B-TEST-001');
  assert.equal(batch?.remainingQuantity, 500);
});

test('warehouse transfer updates stock only at Shipped (source) and Received (destination) without double counting', () => {
  const s0 = createSeedData();
  const srcId = makeStockId('WH-01', 'ITEM-PKN-001');
  const dstId = makeStockId('WH-02', 'ITEM-PKN-001');
  const srcStart = s0.stocks.find((s) => s.id === srcId)!.quantity;
  const dstStart = s0.stocks.find((s) => s.id === dstId)!.quantity;

  const created = createTransferRequest(s0, {
    requestDate: '2026-12-29',
    sourceWarehouseId: 'WH-01',
    destinationWarehouseId: 'WH-02',
    itemId: 'ITEM-PKN-001',
    quantity: 500,
    batchNumber: 'PKN-2612-A1',
    requestedBy: 'Rudi Hartono',
    notes: 'Tes transfer',
  });
  assert.ok(created.nextState && created.transfer);
  const s1 = created.nextState!;
  const trfId = created.transfer!.id;

  const skipErr = transitionTransferStatus(s1, trfId, 'Shipped');
  assert.ok(skipErr.error);

  const s2 = transitionTransferStatus(s1, trfId, 'Approved').nextState!;
  assert.equal(s2.stocks.find((s) => s.id === srcId)!.quantity, srcStart);
  assert.equal(s2.stocks.find((s) => s.id === dstId)!.quantity, dstStart);

  const s3 = transitionTransferStatus(s2, trfId, 'Shipped').nextState!;
  assert.equal(s3.stocks.find((s) => s.id === srcId)!.quantity, srcStart - 500);
  assert.equal(s3.stocks.find((s) => s.id === dstId)!.quantity, dstStart);

  const s4 = transitionTransferStatus(s3, trfId, 'Received').nextState!;
  assert.equal(s4.stocks.find((s) => s.id === srcId)!.quantity, srcStart - 500);
  assert.equal(s4.stocks.find((s) => s.id === dstId)!.quantity, dstStart + 500);
});

test('stock opname calculates discrepancy and authorizes adjustment', () => {
  const s0 = createSeedData();
  const stockId = makeStockId('WH-01', 'ITEM-PKN-001');
  const created = createOpnameRecord(s0, {
    date: '2026-12-29',
    warehouseId: 'WH-01',
    itemId: 'ITEM-PKN-001',
    physicalStock: 9950,
    reason: 'Susut timbang',
  });
  assert.ok(created.nextState && created.record);
  assert.equal(created.record!.discrepancy, -50);

  const adj = authorizeOpnameAdjustment(created.nextState!, created.record!.id);
  assert.ok(adj.nextState);
  assert.equal(adj.nextState!.stocks.find((s) => s.id === stockId)!.quantity, 9950);
});
