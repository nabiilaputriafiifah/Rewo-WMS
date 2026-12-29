import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedData } from '../data/seedData.ts';
import {
  ACTOR_ROLE_ORDER,
  canAccessTransfer,
  canAccessWarehouse,
  canPerform,
  getAssignedWarehouseId,
  getRoleConfig,
  isNavVisibleForRole,
  scopeWmsState,
} from './roles.ts';

test('defines all 3 distinct actor roles with proper warehouse assignments', () => {
  assert.deepEqual(ACTOR_ROLE_ORDER, ['management', 'head', 'staff']);
  assert.equal(getRoleConfig('management').label.id, 'Manajemen Gudang');
  assert.equal(getRoleConfig('head').label.id, 'Kepala Gudang');
  assert.equal(getRoleConfig('staff').label.id, 'Petugas Gudang');

  // Management oversees all warehouses; head=Farm B (WH-03); staff=Farm A (WH-02)
  assert.equal(getAssignedWarehouseId('management'), null);
  assert.equal(getAssignedWarehouseId('head'), 'WH-03');
  assert.equal(getAssignedWarehouseId('staff'), 'WH-02');
});

test('enforces separation of duties including opname input restricted to staff only', () => {
  // Manajemen Gudang: oversight & reports only
  assert.equal(canPerform('management', 'canAccessReports'), true);
  assert.equal(canPerform('management', 'canApproveTransfer'), false);
  assert.equal(canPerform('management', 'canAuthorizeAdjustment'), false);
  assert.equal(canPerform('management', 'canRecordTransactions'), false);
  assert.equal(canPerform('management', 'canSubmitOpname'), false);

  // Kepala Gudang: supervision & approvals, NO opname input
  assert.equal(canPerform('head', 'canApproveTransfer'), true);
  assert.equal(canPerform('head', 'canAuthorizeAdjustment'), true);
  assert.equal(canPerform('head', 'canManageMasterInventory'), true);
  assert.equal(canPerform('head', 'canSubmitOpname'), false);

  // Petugas Gudang: daily execution & opname input, cannot approve or authorize
  assert.equal(canPerform('staff', 'canRecordTransactions'), true);
  assert.equal(canPerform('staff', 'canExecuteTransfer'), true);
  assert.equal(canPerform('staff', 'canSubmitOpname'), true);
  assert.equal(canPerform('staff', 'canApproveTransfer'), false);
  assert.equal(canPerform('staff', 'canAuthorizeAdjustment'), false);
  assert.equal(canPerform('staff', 'canAccessSettings'), false);
});

test('filters navigation menus cleanly per actor role', () => {
  assert.equal(isNavVisibleForRole('management', '/reports'), true);
  assert.equal(isNavVisibleForRole('management', '/inbound'), false);
  assert.equal(isNavVisibleForRole('staff', '/inbound'), true);
  assert.equal(isNavVisibleForRole('staff', '/outbound'), true);
  assert.equal(isNavVisibleForRole('staff', '/settings'), false);
  assert.equal(isNavVisibleForRole('head', '/transfers'), true);
  assert.equal(isNavVisibleForRole('head', '/opname'), true);
});

test('scopes WMS records strictly to assigned warehouse for head and staff', () => {
  const seed = createSeedData();

  const mgmtView = scopeWmsState(seed, null);
  assert.equal(mgmtView.warehouses.length, 7);
  assert.equal(mgmtView.stocks.length, seed.stocks.length);

  const headView = scopeWmsState(seed, 'WH-03');
  assert.equal(headView.warehouses.length, 1);
  assert.equal(headView.warehouses[0].id, 'WH-03');
  assert.ok(headView.stocks.every((s) => s.warehouseId === 'WH-03'));
  assert.ok(headView.batches.every((b) => b.warehouseId === 'WH-03'));
  assert.ok(headView.inbound.every((tx) => tx.warehouseId === 'WH-03'));
  assert.ok(headView.outbound.every((tx) => tx.warehouseId === 'WH-03'));
  assert.ok(headView.opnames.every((op) => op.warehouseId === 'WH-03'));
  assert.ok(
    headView.transfers.every(
      (tr) => tr.sourceWarehouseId === 'WH-03' || tr.destinationWarehouseId === 'WH-03'
    )
  );
  assert.equal(canAccessWarehouse('WH-03', 'WH-02'), false);
  assert.equal(canAccessWarehouse('WH-03', 'WH-03'), true);
  assert.equal(
    canAccessTransfer('WH-02', { sourceWarehouseId: 'WH-01', destinationWarehouseId: 'WH-02' }),
    true
  );
  assert.equal(
    canAccessTransfer('WH-02', { sourceWarehouseId: 'WH-01', destinationWarehouseId: 'WH-03' }),
    false
  );
});
