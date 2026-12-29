import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BatchStatus, ItemCategory, OutboundType, StockStatus, TransferStatus } from '../types/wms';

export type Language = 'id' | 'en';

const LANG_KEY = 'rewo_wms_lang_v1';

type Dict = Record<string, { id: string; en: string }>;

const DICT: Dict = {
  // Brand & Shell
  'brand.menuGroup': { id: 'Menu Operasional', en: 'Operations Menu' },
  'brand.connectedTitle': { id: '7 Gudang Terhubung', en: '7 Connected Warehouses' },
  'brand.connectedDesc': {
    id: 'Central, Farm A–E, dan Packing & Finished Goods.',
    en: 'Central, Farm A–E, and Packing & Finished Goods.',
  },
  'search.placeholder': { id: 'Cari barang atau kode...', en: 'Search item or code...' },
  'search.aria': { id: 'Pencarian cepat barang', en: 'Quick item search' },
  'notif.title': { id: 'Notifikasi Operasional', en: 'Operational Alerts' },
  'notif.active': { id: 'aktif', en: 'active' },
  'notif.empty': {
    id: 'Semua stok dan batch dalam kondisi aman.',
    en: 'All stock and batches are in good condition.',
  },
  'notif.critical': { id: 'Kritis', en: 'Critical' },
  'notif.warning': { id: 'Perhatian', en: 'Warning' },
  'notif.info': { id: 'Info', en: 'Info' },
  'notif.viewLowStock': { id: 'Lihat Stok Minimum', en: 'View Low Stock' },
  'notif.checkExpiry': { id: 'Cek Kedaluwarsa', en: 'Check Expiry' },

  // Nav Items
  'nav.dashboard': { id: 'Dasbor', en: 'Dashboard' },
  'nav.inventory': { id: 'Manajemen Inventaris', en: 'Inventory Management' },
  'nav.inbound': { id: 'Barang Masuk', en: 'Inbound' },
  'nav.outbound': { id: 'Barang Keluar', en: 'Outbound' },
  'nav.transfers': { id: 'Transfer Gudang', en: 'Warehouse Transfer' },
  'nav.batches': { id: 'Batch & Kedaluwarsa', en: 'Batch & Expiry Tracking' },
  'nav.opname': { id: 'Stock Opname', en: 'Stock Opname' },
  'nav.reports': { id: 'Laporan', en: 'Reports' },
  'nav.settings': { id: 'Pengaturan', en: 'Settings' },

  // Page Titles & Subtitles
  'page.dashboard.title': { id: 'Dasbor', en: 'Dashboard' },
  'page.dashboard.sub': {
    id: 'Ringkasan operasional gudang terintegrasi Rewo Berdaya Group',
    en: 'Integrated warehouse operations overview for Rewo Berdaya Group',
  },
  'page.inventory.title': { id: 'Manajemen Inventaris', en: 'Inventory Management' },
  'page.inventory.sub': {
    id: 'Kelola persediaan lintas 7 gudang, stok minimum, dan detail barang',
    en: 'Manage stock across 7 warehouses, minimum thresholds, and item details',
  },
  'page.inbound.title': { id: 'Barang Masuk (Inbound)', en: 'Inbound Management' },
  'page.inbound.sub': {
    id: 'Pencatatan penerimaan barang dan penambahan batch otomatis',
    en: 'Record incoming goods and automatic batch updates',
  },
  'page.outbound.title': { id: 'Barang Keluar (Outbound)', en: 'Outbound Management' },
  'page.outbound.sub': {
    id: 'Pengeluaran barang batch manual; kemasan keluar bersama telur',
    en: 'Manual batch dispatch; packaging ships bundled with eggs',
  },
  'page.transfers.title': { id: 'Transfer Gudang', en: 'Warehouse Transfer' },
  'page.transfers.sub': {
    id: 'Alur perpindahan stok antargudang dengan validasi 4 tahap',
    en: 'Inter-warehouse stock movement workflow with 4-stage validation',
  },
  'page.batches.title': { id: 'Pelacakan Batch & Kedaluwarsa', en: 'Batch & Expiry Tracking' },
  'page.batches.sub': {
    id: 'Pemantauan nomor batch dan tanggal kedaluwarsa persediaan',
    en: 'Monitor batch numbers and inventory expiration dates',
  },
  'page.opname.title': { id: 'Stock Opname', en: 'Stock Opname' },
  'page.opname.sub': {
    id: 'Rekonsiliasi stok fisik terhadap stok sistem dan otorisasi penyesuaian',
    en: 'Reconcile physical counts against system stock with authorized adjustments',
  },
  'page.reports.title': { id: 'Laporan', en: 'Reports' },
  'page.reports.sub': {
    id: 'Laporan operasional persediaan lengkap dengan filter dan ekspor CSV',
    en: 'Operational inventory reports with filters and CSV export',
  },
  'page.settings.title': { id: 'Pengaturan', en: 'Settings' },
  'page.settings.sub': {
    id: 'Profil pengguna, daftar gudang, batas stok minimum, dan notifikasi',
    en: 'User profile, warehouse registry, reorder points, and alert preferences',
  },

  // Common
  'common.all': { id: 'Semua', en: 'All' },
  'common.cancel': { id: 'Batal', en: 'Cancel' },
  'common.save': { id: 'Simpan', en: 'Save' },
  'common.delete': { id: 'Hapus', en: 'Delete' },
  'common.reset': { id: 'Reset', en: 'Reset' },
  'common.action': { id: 'Aksi', en: 'Action' },
  'common.date': { id: 'Tanggal', en: 'Date' },
  'common.item': { id: 'Barang', en: 'Item' },
  'common.warehouse': { id: 'Gudang', en: 'Warehouse' },
  'common.category': { id: 'Kategori', en: 'Category' },
  'common.unit': { id: 'Satuan', en: 'Unit' },
  'common.qty': { id: 'Jumlah', en: 'Quantity' },
  'common.status': { id: 'Status', en: 'Status' },
  'common.batch': { id: 'Nomor Batch', en: 'Batch Number' },
  'common.notes': { id: 'Catatan', en: 'Notes' },
  'common.expiry': { id: 'Kedaluwarsa', en: 'Expiry' },
  'common.daysAgoOver': { id: 'Lewat', en: 'Overdue' },
  'common.daysLeft': { id: 'hari lagi', en: 'days left' },
  'common.days': { id: 'hari', en: 'days' },
  'common.allWarehouses': { id: 'Semua Gudang', en: 'All Warehouses' },
  'common.allCategories': { id: 'Semua Kategori', en: 'All Categories' },
  'common.allStatus': { id: 'Semua Status', en: 'All Statuses' },
  'common.viewAll': { id: 'Lihat semua', en: 'View all' },
  'common.manage': { id: 'Kelola', en: 'Manage' },
  'common.showing': { id: 'Menampilkan', en: 'Showing' },
  'common.of': { id: 'dari', en: 'of' },
  'common.by': { id: 'Oleh', en: 'By' },

  // Dashboard
  'dash.kpi.items': { id: 'Total Barang', en: 'Total Items' },
  'dash.kpi.itemsSub': { id: 'entri stok gudang', en: 'warehouse stock entries' },
  'dash.kpi.warehouses': { id: 'Total Gudang', en: 'Total Warehouses' },
  'dash.kpi.warehousesSub': { id: 'Central, Farm A–E & PFG', en: 'Central, Farm A–E & PFG' },
  'dash.kpi.tx': { id: 'Total Transaksi', en: 'Stock Transactions' },
  'dash.kpi.low': { id: 'Peringatan Stok Rendah', en: 'Low Stock Alerts' },
  'dash.kpi.lowSub': { id: 'Di bawah atau sama ROP', en: 'At or below ROP' },
  'dash.kpi.exp': { id: 'Segera Kedaluwarsa', en: 'Expiring Soon' },
  'dash.kpi.expSub': { id: 'hari / lewat', en: 'days / expired' },
  'dash.chart.movementTitle': {
    id: 'Pergerakan Barang 7 Hari Terakhir',
    en: '7-Day Stock Movement',
  },
  'dash.chart.movementSub': {
    id: 'Akumulasi kuantitas masuk & keluar per hari (lintas satuan)',
    en: 'Daily cumulative inbound & outbound quantities (across units)',
  },
  'dash.chart.catTitle': {
    id: 'Distribusi Stok per Kategori',
    en: 'Stock Distribution by Category',
  },
  'dash.chart.catSub': {
    id: 'Proporsi total unit tersimpan saat ini',
    en: 'Share of total units currently in storage',
  },
  'dash.chart.totalUnit': { id: 'Total Unit', en: 'Total Units' },
  'dash.wh.title': { id: 'Ringkasan Stok per Gudang', en: 'Stock Summary by Warehouse' },
  'dash.wh.allSafe': { id: 'Semua aman', en: 'All safe' },
  'dash.wh.ropWarn': { id: 'peringatan ROP', en: 'ROP alerts' },
  'dash.low.title': { id: 'Barang dengan Stok Terendah', en: 'Lowest Stock Items' },
  'dash.low.allStock': { id: 'Semua stok', en: 'All stock' },
  'dash.exp.title': { id: 'Batch Mendekati Kedaluwarsa', en: 'Batches Expiring Soon' },
  'dash.exp.empty': {
    id: 'Tidak ada batch mendekati kedaluwarsa.',
    en: 'No batches approaching expiration.',
  },
  'dash.recent.title': { id: 'Transaksi Terbaru', en: 'Recent Transactions' },
  'dash.recent.reports': { id: 'Laporan', en: 'Reports' },
  'dash.recent.idType': { id: 'ID & Tipe', en: 'ID & Type' },
  'dash.recent.location': { id: 'Lokasi', en: 'Location' },

  // Inventory
  'inv.stat.total': { id: 'Total Entri Stok', en: 'Total Stock Entries' },
  'inv.stat.totalSub': { id: 'Kombinasi barang × gudang', en: 'Item × warehouse combinations' },
  'inv.stat.inSub': { id: 'Di atas Reorder Point', en: 'Above Reorder Point' },
  'inv.stat.lowSub': { id: 'Perlu pemantauan minimum', en: 'Below minimum threshold' },
  'inv.stat.outSub': { id: 'Stok habis di lokasi', en: 'Out of stock at location' },
  'inv.addBtn': { id: 'Tambah Barang', en: 'Add Item' },
  'inv.col.code': { id: 'Kode Barang', en: 'Item Code' },
  'inv.col.name': { id: 'Nama Barang', en: 'Item Name' },
  'inv.col.stock': { id: 'Stok', en: 'Stock' },
  'inv.col.rop': { id: 'ROP', en: 'ROP' },
  'inv.col.status': { id: 'Status Stok', en: 'Stock Status' },
  'inv.emptyTitle': {
    id: 'Tidak ada barang yang sesuai dengan filter.',
    en: 'No items match your current filters.',
  },
  'inv.emptyDesc': {
    id: 'Ubah kata kunci pencarian atau reset filter untuk melihat seluruh inventaris.',
    en: 'Try another search term or reset filters to view all inventory.',
  },
  'inv.footerRows': { id: 'entri stok gudang', en: 'warehouse stock entries' },
  'inv.footerRop': {
    id: 'Batas stok minimum (ROP) ditetapkan berbeda per gudang sebagai peringatan',
    en: 'Reorder points are configured per warehouse as minimum stock alerts',
  },
  'inv.modal.addTitle': { id: 'Tambah Barang ke Inventaris', en: 'Add Item to Inventory' },
  'inv.modal.editTitle': { id: 'Edit Data Barang', en: 'Edit Item Data' },
  'inv.modal.addSub': {
    id: 'Masukkan kode baru atau gunakan kode yang sudah ada untuk menambahkan ke gudang lain.',
    en: 'Enter a new code or reuse an existing code to assign stock to another warehouse.',
  },
  'inv.modal.saveNew': { id: 'Simpan Barang', en: 'Save Item' },
  'inv.modal.saveEdit': { id: 'Simpan Perubahan', en: 'Save Changes' },
  'inv.modal.initialStock': { id: 'Stok Awal', en: 'Initial Stock' },
  'inv.modal.ropThisWh': { id: 'Batas Minimum (ROP)', en: 'Reorder Point (This Warehouse)' },
  'inv.modal.desc': { id: 'Deskripsi / Spesifikasi', en: 'Description / Specification' },
  'inv.modal.tracksExpiry': {
    id: 'Barang memiliki tanggal kedaluwarsa (Batch Tracking)',
    en: 'Item tracks expiration date (Batch Tracking)',
  },
  'inv.del.title': { id: 'Hapus Entri Stok Gudang', en: 'Delete Warehouse Stock Entry' },
  'inv.del.desc': {
    id: 'Tindakan ini hanya menghapus entri stok pada gudang ini dan tidak mengubah riwayat transaksi.',
    en: 'This removes the stock entry at this warehouse without altering transaction history.',
  },
  'inv.detail.available': { id: 'Stok Tersedia di', en: 'Available Stock at' },
  'inv.detail.inTransit': { id: 'Dalam Pengiriman (In-Transit)', en: 'In-Transit Incoming' },
  'inv.detail.ropNote': {
    id: 'Peringatan Stok Minimum: Stok berada pada atau di bawah Reorder Point. Tindak lanjut pembelian dilakukan melalui modul pengadaan terpisah.',
    en: 'Minimum Stock Alert: Stock is at or below Reorder Point. Purchasing follow-up is handled in a separate procurement module.',
  },
  'inv.detail.batches': { id: 'Daftar Batch di Gudang Ini', en: 'Batches in This Warehouse' },
  'inv.detail.noBatches': {
    id: 'Belum ada catatan batch untuk barang ini di gudang ini.',
    en: 'No batch records exist for this item at this warehouse.',
  },
  'inv.detail.pkgNote': {
    id: 'Catatan Kemasan: Item kemasan tidak dapat dikeluarkan terpisah pada menu Barang Keluar dan hanya keluar bersamaan dengan produk telur.',
    en: 'Packaging Policy: Packaging items cannot be issued standalone in Outbound and only leave together with egg products.',
  },

  // Inbound
  'inb.stat.tx': { id: 'Total Transaksi Masuk', en: 'Total Inbound Transactions' },
  'inb.stat.txSub': { id: 'Penerimaan tercatat', en: 'Recorded receipts' },
  'inb.stat.qty': { id: 'Total Kuantitas Masuk', en: 'Total Received Quantity' },
  'inb.stat.qtySub': { id: 'Akumulasi lintas satuan sesuai filter', en: 'Summed across units matching filter' },
  'inb.stat.auto': { id: 'Pencatatan Cepat', en: 'Automatic Update' },
  'inb.stat.autoTitle': { id: 'Stok bertambah otomatis', en: 'Stock increases automatically' },
  'inb.stat.autoSub': { id: 'Batch tersimpan saat konfirmasi', en: 'Batch recorded upon confirmation' },
  'inb.searchPlaceholder': { id: 'Cari ID, barang, sumber, batch...', en: 'Search ID, item, source, batch...' },
  'inb.allDest': { id: 'Semua Gudang Tujuan', en: 'All Destination Warehouses' },
  'inb.addBtn': { id: 'Tambah Barang Masuk', en: 'Add Inbound' },
  'inb.col.id': { id: 'ID Transaksi', en: 'Transaction ID' },
  'inb.col.dest': { id: 'Gudang Tujuan', en: 'Destination Warehouse' },
  'inb.col.source': { id: 'Sumber / Pemasok', en: 'Source / Supplier' },
  'inb.empty': {
    id: 'Belum ada transaksi barang masuk yang sesuai pencarian.',
    en: 'No inbound transactions match your search.',
  },
  'inb.modal.title': { id: 'Catat Barang Masuk', en: 'Record Inbound Receipt' },
  'inb.modal.sub': {
    id: 'Stok gudang tujuan dan data batch akan diperbarui otomatis setelah dikonfirmasi.',
    en: 'Destination warehouse stock and batch records update automatically upon confirmation.',
  },
  'inb.field.id': { id: 'ID Transaksi (Otomatis)', en: 'Transaction ID (Auto)' },
  'inb.field.date': { id: 'Tanggal Penerimaan', en: 'Receipt Date' },
  'inb.field.expOpt': { id: 'Tanggal Kedaluwarsa (Opsional)', en: 'Expiry Date (Optional)' },
  'inb.field.batchHint': { id: 'Kosongkan untuk otomatis', en: 'Leave blank for auto' },
  'inb.submit': { id: 'Konfirmasi Barang Masuk', en: 'Confirm Inbound' },

  // Outbound
  'out.stat.tx': { id: 'Total Transaksi Keluar', en: 'Total Outbound Transactions' },
  'out.stat.txSub': { id: 'Pengeluaran terkonfirmasi', en: 'Confirmed dispatches' },
  'out.stat.qty': { id: 'Total Kuantitas Keluar', en: 'Total Dispatched Quantity' },
  'out.stat.policy': { id: 'Kebijakan Pengeluaran', en: 'Dispatch Policy' },
  'out.stat.policyTitle': { id: 'Batch Manual & Bundel Kemasan', en: 'Manual Batch & Bundled Packaging' },
  'out.stat.policySub': {
    id: 'Kemasan hanya keluar bersama telur',
    en: 'Packaging ships only with eggs',
  },
  'out.searchPlaceholder': { id: 'Cari ID, barang, tujuan, petugas...', en: 'Search ID, item, destination, officer...' },
  'out.allTypes': { id: 'Semua Jenis Pengeluaran', en: 'All Outbound Types' },
  'out.addBtn': { id: 'Tambah Barang Keluar', en: 'Add Outbound' },
  'out.col.source': { id: 'Gudang Asal', en: 'Source Warehouse' },
  'out.col.typeDest': { id: 'Jenis & Tujuan', en: 'Type & Destination' },
  'out.col.officer': { id: 'Petugas', en: 'Officer' },
  'out.bundledTag': { id: 'Kemasan ikut', en: 'Bundled pkg' },
  'out.empty': {
    id: 'Belum ada transaksi barang keluar yang sesuai pencarian.',
    en: 'No outbound transactions match your search.',
  },
  'out.modal.title': { id: 'Catat Barang Keluar', en: 'Record Outbound Dispatch' },
  'out.modal.sub': {
    id: 'Pilih batch secara manual. Sistem mencegah pengeluaran melebihi stok tersedia dan menolak kemasan berdiri sendiri.',
    en: 'Select batches manually. System blocks exceeding stock and prevents standalone packaging dispatch.',
  },
  'out.field.type': { id: 'Jenis Pengeluaran', en: 'Outbound Type' },
  'out.field.dest': { id: 'Tujuan Pengeluaran', en: 'Destination' },
  'out.field.avail': { id: 'Stok tersedia di gudang asal:', en: 'Available stock at source warehouse:' },
  'out.field.batchLabel': { id: 'Nomor Batch (Pilihan Manual)', en: 'Batch Number (Manual Selection)' },
  'out.field.selectBatch': { id: '-- Pilih Batch Secara Manual --', en: '-- Select Batch Manually --' },
  'out.field.bundleTitle': {
    id: 'Sertakan pengurangan kemasan otomatis bersama telur',
    en: 'Deduct bundled packaging together with eggs',
  },
  'out.field.bundleItem': { id: 'Jenis Kemasan', en: 'Packaging Item' },
  'out.field.bundleQty': { id: 'Jumlah Kemasan Dipakai', en: 'Packaging Qty Used' },
  'out.submit': { id: 'Konfirmasi Barang Keluar', en: 'Confirm Outbound' },

  // Transfers
  'trf.stage': { id: 'Tahap', en: 'Stage' },
  'trf.desc.Requested': { id: 'Menunggu persetujuan', en: 'Awaiting approval' },
  'trf.desc.Approved': { id: 'Siap dikirim dari asal', en: 'Ready to ship from source' },
  'trf.desc.Shipped': { id: 'Dalam perjalanan (stok asal berkurang)', en: 'In-transit (source deducted)' },
  'trf.desc.Received': { id: 'Masuk stok gudang tujuan', en: 'Added to destination stock' },
  'trf.addBtn': { id: 'Ajukan Transfer Baru', en: 'New Transfer Request' },
  'trf.col.route': { id: 'Rute Gudang', en: 'Warehouse Route' },
  'trf.col.itemBatch': { id: 'Barang & Batch', en: 'Item & Batch' },
  'trf.col.actions': { id: 'Aksi Tahap', en: 'Stage Actions' },
  'trf.btn.approve': { id: 'Setujui', en: 'Approve' },
  'trf.btn.reject': { id: 'Tolak', en: 'Reject' },
  'trf.btn.ship': { id: 'Tandai Dikirim', en: 'Mark Shipped' },
  'trf.btn.receive': { id: 'Konfirmasi Terima', en: 'Confirm Received' },
  'trf.empty': {
    id: 'Tidak ada permintaan transfer pada status ini.',
    en: 'No transfer requests found for this status.',
  },
  'trf.rule': {
    id: 'Aturan Sistem: Stok gudang asal berkurang saat status Dikirim (Shipped), dan stok gudang tujuan baru bertambah saat status Diterima (Received) sehingga tidak terjadi penghitungan ganda.',
    en: 'System Rule: Source stock decreases on Shipped, and destination stock only increases on Received to prevent double counting.',
  },
  'trf.modal.title': { id: 'Ajukan Transfer Gudang', en: 'Submit Warehouse Transfer' },
  'trf.modal.sub': {
    id: 'Setiap permintaan wajib disetujui sebelum dapat dikirim.',
    en: 'Every transfer request must be approved before shipping.',
  },
  'trf.field.src': { id: 'Gudang Asal', en: 'Source Warehouse' },
  'trf.field.dst': { id: 'Gudang Tujuan', en: 'Destination Warehouse' },
  'trf.field.reqBy': { id: 'Diajukan Oleh', en: 'Requested By' },
  'trf.field.submit': { id: 'Kirim Pengajuan', en: 'Submit Request' },
  'trf.historyTitle': { id: 'Riwayat Perubahan Status', en: 'Status Change History' },

  // Batches
  'bat.bannerTitle': { id: 'Peringatan Kedaluwarsa:', en: 'Expiry Alert:' },
  'bat.bannerText1': { id: 'Terdapat', en: 'There are' },
  'bat.bannerText2': { id: 'batch sudah kedaluwarsa dan', en: 'expired batches and' },
  'bat.bannerText3': { id: 'batch mendekati kedaluwarsa (dalam ≤', en: 'batches expiring soon (within ≤' },
  'bat.bannerText4': {
    id: 'hari).',
    en: 'days).',
  },
  'bat.stat.total': { id: 'Total Batch Aktif', en: 'Active Batches' },
  'bat.stat.totalSub': { id: 'Stok tersisa > 0', en: 'Remaining qty > 0' },
  'bat.stat.safeSub': { id: 'Masa simpan >', en: 'Shelf life >' },
  'bat.stat.expSub': { id: 'Sisa ≤', en: 'Remaining ≤' },
  'bat.stat.overSub': { id: 'Melewati tanggal kedaluwarsa', en: 'Past expiration date' },
  'bat.col.init': { id: 'Qty Awal', en: 'Initial Qty' },
  'bat.col.rem': { id: 'Sisa Qty', en: 'Remaining Qty' },
  'bat.col.rec': { id: 'Tgl Terima', en: 'Received Date' },
  'bat.col.exp': { id: 'Tgl Kedaluwarsa', en: 'Expiry Date' },
  'bat.empty': {
    id: 'Tidak ada data batch yang sesuai dengan filter.',
    en: 'No batch records match your filter.',
  },

  // Opname
  'opn.form.title': { id: 'Input Hasil Pemeriksaan', en: 'Record Count Result' },
  'opn.form.sub': { id: 'Cocokkan stok fisik dengan sistem', en: 'Match physical count against system' },
  'opn.field.date': { id: 'Tanggal Pemeriksaan', en: 'Inspection Date' },
  'opn.field.wh': { id: 'Pilih Gudang', en: 'Select Warehouse' },
  'opn.field.item': { id: 'Pilih Barang', en: 'Select Item' },
  'opn.field.sys': { id: 'Stok Sistem', en: 'System Stock' },
  'opn.field.diff': { id: 'Selisih Otomatis', en: 'Auto Discrepancy' },
  'opn.field.phys': { id: 'Stok Fisik', en: 'Physical Stock' },
  'opn.field.reason': { id: 'Alasan Selisih', en: 'Discrepancy Reason' },
  'opn.field.req': { id: 'Wajib', en: 'Required' },
  'opn.field.opt': { id: 'Opsional', en: 'Optional' },
  'opn.submit': { id: 'Simpan Hasil Pemeriksaan', en: 'Save Inspection Result' },
  'opn.hist.title': { id: 'Riwayat Stock Opname', en: 'Stock Opname History' },
  'opn.hist.sub': {
    id: 'Penyesuaian stok hanya dapat dikonfirmasi oleh pengguna berwenang',
    en: 'Stock adjustments can only be confirmed by authorized users',
  },
  'opn.authLabel': { id: 'Wewenang', en: 'Authority' },
  'opn.authYes': { id: 'Diizinkan', en: 'Authorized' },
  'opn.authNo': { id: 'Terbatas (Tinjau Saja)', en: 'Restricted (Review Only)' },
  'opn.btn.adjust': { id: 'Sesuaikan Stok', en: 'Adjust Stock' },
  'opn.empty': { id: 'Belum ada catatan stock opname.', en: 'No stock opname records yet.' },

  // Reports
  'rep.tab.inventory': { id: 'Ringkasan Inventaris', en: 'Inventory Summary' },
  'rep.tab.inbound': { id: 'Laporan Barang Masuk', en: 'Inbound Report' },
  'rep.tab.outbound': { id: 'Laporan Barang Keluar', en: 'Outbound Report' },
  'rep.tab.transfer': { id: 'Laporan Transfer Gudang', en: 'Warehouse Transfer Report' },
  'rep.tab.low_stock': { id: 'Laporan Stok Rendah', en: 'Low Stock Report' },
  'rep.tab.batch': { id: 'Laporan Batch & Kedaluwarsa', en: 'Batch & Expiry Report' },
  'rep.tab.opname': { id: 'Laporan Stock Opname', en: 'Stock Opname Report' },
  'rep.rowsCount': { id: 'baris data sesuai filter aktif', en: 'rows matching active filters' },
  'rep.export': { id: 'Ekspor CSV', en: 'Export CSV' },
  'rep.empty': {
    id: 'Tidak ada data laporan untuk filter yang dipilih.',
    en: 'No report records match the selected filters.',
  },

  // Settings
  'set.tab.profile': { id: 'Profil Pengguna', en: 'User Profile' },
  'set.tab.warehouses': { id: 'Daftar Gudang', en: 'Warehouses' },
  'set.tab.items': { id: 'Data Barang', en: 'Master Items' },
  'set.tab.reorder': { id: 'Batas Stok Minimum', en: 'Reorder Points' },
  'set.tab.notifications': { id: 'Notifikasi', en: 'Notifications' },
  'set.prof.name': { id: 'Nama Lengkap', en: 'Full Name' },
  'set.prof.role': { id: 'Peran / Jabatan', en: 'Role / Title' },
  'set.prof.email': { id: 'Email Perusahaan', en: 'Work Email' },
  'set.prof.dept': { id: 'Departemen', en: 'Department' },
  'set.prof.authAdj': {
    id: 'Wewenang otorisasi penyesuaian pada Stock Opname',
    en: 'Authorized to approve Stock Opname adjustments',
  },
  'set.prof.authTrf': {
    id: 'Wewenang persetujuan Transfer Gudang',
    en: 'Authorized to approve Warehouse Transfers',
  },
  'set.prof.save': { id: 'Simpan Profil', en: 'Save Profile' },
  'set.demo.title': { id: 'Mode Demonstrasi', en: 'Demo Mode' },
  'set.demo.desc': {
    id: 'Seluruh perubahan disimpan otomatis pada LocalStorage browser. Gunakan tombol ini untuk mengembalikan data simulasi 7 gudang ke kondisi awal.',
    en: 'All changes persist automatically in browser LocalStorage. Use this button to restore the 7-warehouse seed dataset.',
  },
  'set.demo.btn': { id: 'Reset Data Simulasi', en: 'Reset Demo Data' },
  'set.demo.confirmTitle': { id: 'Reset Data Simulasi?', en: 'Reset Demo Data?' },
  'set.demo.confirmBtn': { id: 'Ya, Reset Data', en: 'Yes, Reset Data' },
  'set.wh.add': { id: 'Tambah Gudang', en: 'Add Warehouse' },
  'set.wh.code': { id: 'Kode', en: 'Code' },
  'set.wh.name': { id: 'Nama Gudang', en: 'Warehouse Name' },
  'set.wh.type': { id: 'Tipe', en: 'Type' },
  'set.wh.loc': { id: 'Lokasi', en: 'Location' },
  'set.wh.mgr': { id: 'Penanggung Jawab', en: 'Manager' },
  'set.notif.daysLabel': {
    id: 'Ambang Peringatan Kedaluwarsa (Hari)',
    en: 'Expiry Warning Threshold (Days)',
  },
  'set.notif.low': {
    id: 'Aktifkan notifikasi stok minimum (Stok Rendah & Stok Habis)',
    en: 'Enable minimum stock alerts (Low Stock & Out of Stock)',
  },
  'set.notif.exp': {
    id: 'Aktifkan notifikasi batch mendekati kedaluwarsa & kedaluwarsa',
    en: 'Enable expiring soon & expired batch alerts',
  },
  'set.notif.trf': {
    id: 'Aktifkan notifikasi transfer antargudang tertunda & dalam pengiriman',
    en: 'Enable pending & in-transit transfer alerts',
  },
  'set.notif.save': { id: 'Simpan Pengaturan', en: 'Save Settings' },
};

const CATEGORY_LABELS: Record<ItemCategory, { id: string; en: string }> = {
  'Pakan Ayam': { id: 'Pakan Ayam', en: 'Poultry Feed' },
  'Obat & Vitamin': { id: 'Obat & Vitamin', en: 'Medicine & Vitamins' },
  Vaksin: { id: 'Vaksin', en: 'Vaccines' },
  'Perlengkapan Peternakan': { id: 'Perlengkapan Peternakan', en: 'Farm Supplies' },
  'Bahan Kemasan': { id: 'Bahan Kemasan', en: 'Packaging Materials' },
  'Produk Telur': { id: 'Produk Telur', en: 'Egg Products' },
};

const STATUS_LABELS: Record<
  StockStatus | BatchStatus | TransferStatus | 'Pending Review' | 'Adjusted',
  { id: string; en: string }
> = {
  'In Stock': { id: 'Tersedia', en: 'In Stock' },
  'Low Stock': { id: 'Stok Menipis', en: 'Low Stock' },
  'Out of Stock': { id: 'Stok Habis', en: 'Out of Stock' },
  Safe: { id: 'Aman', en: 'Safe' },
  'Expiring Soon': { id: 'Segera Kedaluwarsa', en: 'Expiring Soon' },
  Expired: { id: 'Kedaluwarsa', en: 'Expired' },
  Requested: { id: 'Diajukan', en: 'Requested' },
  Approved: { id: 'Disetujui', en: 'Approved' },
  Shipped: { id: 'Dikirim', en: 'Shipped' },
  Received: { id: 'Diterima', en: 'Received' },
  Rejected: { id: 'Ditolak', en: 'Rejected' },
  'Pending Review': { id: 'Menunggu Tinjauan', en: 'Pending Review' },
  Adjusted: { id: 'Disesuaikan', en: 'Adjusted' },
};

const OUTBOUND_TYPE_LABELS: Record<OutboundType, { id: string; en: string }> = {
  'Operasional Peternakan': { id: 'Operasional Peternakan', en: 'Farm Operations' },
  'Kebutuhan Produksi': { id: 'Kebutuhan Produksi', en: 'Production Needs' },
  'Distribusi Produk': { id: 'Distribusi Produk', en: 'Product Distribution' },
  'Kebutuhan Lainnya': { id: 'Kebutuhan Lainnya', en: 'Other Needs' },
};

const WH_TYPE_LABELS: Record<string, { id: string; en: string }> = {
  Pusat: { id: 'Pusat', en: 'Central' },
  Peternakan: { id: 'Peternakan', en: 'Farm' },
  Kemasan: { id: 'Kemasan', en: 'Packaging' },
  'Produk Jadi': { id: 'Produk Jadi', en: 'Finished Goods' },
  'Kemasan & Produk Jadi': { id: 'Kemasan & Produk Jadi', en: 'Packing & Finished Goods' },
};

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
  tCategory: (cat: ItemCategory) => string;
  tStatus: (status: StockStatus | BatchStatus | TransferStatus | 'Pending Review' | 'Adjusted') => string;
  tOutboundType: (type: OutboundType) => string;
  tWhType: (type: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function loadInitialLang(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // Fallback to Indonesian
  }
  return 'id';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(loadInitialLang);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      // Ignore storage failures
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  const t = useCallback(
    (key: string) => DICT[key]?.[lang] ?? key,
    [lang]
  );

  const tCategory = useCallback(
    (cat: ItemCategory) => CATEGORY_LABELS[cat]?.[lang] ?? cat,
    [lang]
  );

  const tStatus = useCallback(
    (status: StockStatus | BatchStatus | TransferStatus | 'Pending Review' | 'Adjusted') =>
      STATUS_LABELS[status]?.[lang] ?? status,
    [lang]
  );

  const tOutboundType = useCallback(
    (type: OutboundType) => OUTBOUND_TYPE_LABELS[type]?.[lang] ?? type,
    [lang]
  );

  const tWhType = useCallback(
    (type: string) => WH_TYPE_LABELS[type]?.[lang] ?? type,
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, t, tCategory, tStatus, tOutboundType, tWhType }),
    [lang, setLang, t, tCategory, tStatus, tOutboundType, tWhType]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
