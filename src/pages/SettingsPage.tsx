import React, { useEffect, useState } from 'react';
import { Bell, Boxes, Plus, RotateCcw, Sliders, Trash2, User, Warehouse as WarehouseIcon } from 'lucide-react';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { Warehouse } from '../types/wms';
import { formatNumber } from '../utils/wmsLogic';
import { Modal } from '../components/Modal';

type SettingsTab = 'profile' | 'warehouses' | 'items' | 'reorder' | 'notifications';

export const SettingsPage: React.FC = () => {
  const {
    state,
    scopedState,
    assignedWarehouseId,
    updateProfile,
    addWarehouse,
    deleteWarehouse,
    updateReorderPoint,
    updateNotificationSettings,
    resetDemoData,
  } = useWms();
  const { lang, t, tCategory, tWhType } = useLanguage();

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [profileForm, setProfileForm] = useState(state.profile);
  const [notifForm, setNotifForm] = useState(state.notificationSettings);

  useEffect(() => {
    setProfileForm(state.profile);
  }, [state.profile]);

  const [whModalOpen, setWhModalOpen] = useState(false);
  const [whForm, setWhForm] = useState<Omit<Warehouse, 'id'>>({
    code: '',
    name: '',
    location: '',
    type: 'Peternakan',
    manager: '',
    capacityNote: '',
  });
  const [whError, setWhError] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile(profileForm);
  };

  const handleAddWarehouse = (e: React.FormEvent) => {
    e.preventDefault();
    setWhError(null);
    const res = addWarehouse(whForm);
    if (!res.ok) {
      setWhError(
        res.error ??
          (lang === 'id' ? 'Gagal menambahkan gudang.' : 'Failed to add warehouse.')
      );
      return;
    }
    setWhForm({ code: '', name: '', location: '', type: 'Peternakan', manager: '', capacityNote: '' });
    setWhModalOpen(false);
  };

  const handleSaveNotif = (e: React.FormEvent) => {
    e.preventDefault();
    updateNotificationSettings(notifForm);
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'profile', label: t('set.tab.profile'), icon: User },
    { id: 'warehouses', label: t('set.tab.warehouses'), icon: WarehouseIcon },
    { id: 'items', label: t('set.tab.items'), icon: Boxes },
    { id: 'reorder', label: t('set.tab.reorder'), icon: Sliders },
    { id: 'notifications', label: t('set.tab.notifications'), icon: Bell },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E4E6DC] rounded-2xl p-2 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-[#24372D] text-white'
                  : 'text-[#5E665F] hover:text-[#252A26] hover:bg-[#F3F4EE]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Profile */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveProfile} className="lg:col-span-8 bg-white border border-[#E4E6DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#252A26] pb-3 border-b border-[#E4E6DC]">
              {t('set.tab.profile')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                  {t('set.prof.name')}
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="prof-role" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                  {t('set.prof.role')}
                </label>
                <input
                  id="prof-role"
                  type="text"
                  required
                  value={profileForm.role}
                  onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="prof-email" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                  {t('set.prof.email')}
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="prof-dept" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                  {t('set.prof.dept')}
                </label>
                <input
                  id="prof-dept"
                  type="text"
                  value={profileForm.department}
                  onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
                />
              </div>
            </div>
            <div className="pt-2 space-y-2.5">
              <label className="flex items-center gap-2.5 text-sm text-[#252A26]">
                <input
                  type="checkbox"
                  checked={profileForm.canAuthorizeAdjustment}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, canAuthorizeAdjustment: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#24372D]"
                />
                <span>{t('set.prof.authAdj')}</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-[#252A26]">
                <input
                  type="checkbox"
                  checked={profileForm.canApproveTransfer}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, canApproveTransfer: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#24372D]"
                />
                <span>{t('set.prof.authTrf')}</span>
              </label>
            </div>
            <div className="pt-3 border-t border-[#E4E6DC] flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium rounded-xl"
              >
                {t('set.prof.save')}
              </button>
            </div>
          </form>

          <div className="lg:col-span-4 bg-white border border-[#E4E6DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#252A26]">{t('set.demo.title')}</h2>
            <p className="text-xs text-[#5E665F] leading-relaxed">
              {t('set.demo.desc')}
            </p>
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#EFC3C3] bg-white hover:bg-[#FCEAEA] text-[#8E2424] text-sm font-medium rounded-xl transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              {t('set.demo.btn')}
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Warehouses */}
      {tab === 'warehouses' && (
        <div className="bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#E4E6DC] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#252A26]">{t('set.tab.warehouses')}</h2>
              <p className="text-xs text-[#5E665F]">
                {lang === 'id'
                  ? `${scopedState.warehouses.length} lokasi operasional Rewo Berdaya Group`
                  : `${scopedState.warehouses.length} operational locations of Rewo Berdaya Group`}
              </p>
            </div>
            {!assignedWarehouseId && (
              <button
                type="button"
                onClick={() => {
                  setWhError(null);
                  setWhModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium rounded-xl whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {t('set.wh.add')}
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFBF7] border-b border-[#E4E6DC] text-xs font-semibold text-[#5E665F]">
                  <th className="py-3 px-5 whitespace-nowrap">{t('set.wh.code')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t('set.wh.name')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t('set.wh.type')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t('set.wh.loc')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t('set.wh.mgr')}</th>
                  {!assignedWarehouseId && (
                    <th className="py-3 px-5 text-right whitespace-nowrap">{t('common.action')}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1EB] text-sm">
                {scopedState.warehouses.map((w) => (
                  <tr key={w.id} className="hover:bg-[#FAFBF7]">
                    <td className="py-3.5 px-5 font-mono text-xs font-medium text-[#24372D] whitespace-nowrap">{w.code}</td>
                    <td className="py-3.5 px-4 font-medium text-[#252A26] whitespace-nowrap">{w.name}</td>
                    <td className="py-3.5 px-4 text-xs text-[#5E665F] whitespace-nowrap">{tWhType(w.type)}</td>
                    <td className="py-3.5 px-4 text-xs text-[#5E665F] whitespace-nowrap">{w.location}</td>
                    <td className="py-3.5 px-4 text-xs text-[#252A26] whitespace-nowrap">{w.manager}</td>
                    {!assignedWarehouseId && (
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => deleteWarehouse(w.id)}
                          aria-label={`${t('common.delete')} ${w.name}`}
                          className="p-1.5 rounded-lg text-[#5E665F] hover:text-[#8E2424] hover:bg-[#FCEAEA]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Master Items */}
      {tab === 'items' && (
        <div className="bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#E4E6DC]">
            <h2 className="text-base font-semibold text-[#252A26]">{t('set.tab.items')}</h2>
            <p className="text-xs text-[#5E665F] mt-0.5">
              {lang === 'id'
                ? `Total ${state.items.length} jenis barang terdaftar. Tambah atau edit stok melalui halaman Manajemen Inventaris.`
                : `${state.items.length} master items registered. Add or edit warehouse stock in Inventory Management.`}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFBF7] border-b border-[#E4E6DC] text-xs font-semibold text-[#5E665F]">
                  <th className="py-3 px-5 whitespace-nowrap">{t('set.wh.code')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t('inv.col.name')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t('common.category')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t('common.unit')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{lang === 'id' ? 'Lacak Kedaluwarsa' : 'Expiry Tracking'}</th>
                  <th className="py-3 px-5 whitespace-nowrap">{lang === 'id' ? 'Deskripsi' : 'Description'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1EB] text-sm">
                {state.items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFBF7]">
                    <td className="py-3.5 px-5 font-mono text-xs font-medium text-[#24372D] whitespace-nowrap">{item.code}</td>
                    <td className="py-3.5 px-4 font-medium text-[#252A26] whitespace-nowrap">{item.name}</td>
                    <td className="py-3.5 px-4 text-xs text-[#5E665F] whitespace-nowrap">{tCategory(item.category)}</td>
                    <td className="py-3.5 px-4 text-xs text-[#252A26] whitespace-nowrap">{item.unit}</td>
                    <td className="py-3.5 px-4 text-xs text-[#5E665F] whitespace-nowrap">
                      {item.tracksExpiry
                        ? lang === 'id' ? 'Aktif' : 'Active'
                        : lang === 'id' ? 'Tidak' : 'No'}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-[#5E665F] max-w-sm truncate">
                      {item.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Reorder Point per Warehouse & Item */}
      {tab === 'reorder' && (
        <div className="bg-white border border-[#E4E6DC] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#E4E6DC]">
            <h2 className="text-base font-semibold text-[#252A26]">{t('set.tab.reorder')}</h2>
            <p className="text-xs text-[#5E665F] mt-0.5">
              {lang === 'id'
                ? 'Nilai batas stok minimum berbeda untuk setiap barang di masing-masing gudang. Perubahan langsung mempengaruhi notifikasi.'
                : 'Minimum stock thresholds are configured per item per warehouse. Updates immediately affect alerts.'}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFBF7] border-b border-[#E4E6DC] text-xs font-semibold text-[#5E665F]">
                  <th className="py-3 px-5 whitespace-nowrap">{t('common.item')}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t('common.warehouse')}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{lang === 'id' ? 'Stok Saat Ini' : 'Current Stock'}</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">Reorder Point (ROP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1EB] text-sm">
                {scopedState.stocks.map((s) => {
                  const item = state.items.find((i) => i.id === s.itemId);
                  const wh = state.warehouses.find((w) => w.id === s.warehouseId);
                  if (!item || !wh) return null;
                  return (
                    <tr key={s.id} className="hover:bg-[#FAFBF7]">
                      <td className="py-3 px-5">
                        <div className="font-medium text-[#252A26]">{item.name}</div>
                        <div className="font-mono text-[11px] text-[#5E665F]">{item.code}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5E665F] whitespace-nowrap">{wh.name}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#252A26] tabular-nums whitespace-nowrap">
                        {formatNumber(s.quantity)} {item.unit}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <input
                          type="number"
                          min={0}
                          aria-label={`ROP ${item.name} (${wh.name})`}
                          defaultValue={s.reorderPoint}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val >= 0 && val !== s.reorderPoint) {
                              updateReorderPoint(s.id, val);
                            }
                          }}
                          className="w-28 px-2.5 py-1.5 text-right text-xs font-mono tabular-nums border border-[#DCE0D2] rounded-lg bg-white focus:border-[#536B48] focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: Notifications */}
      {tab === 'notifications' && (
        <form onSubmit={handleSaveNotif} className="max-w-2xl bg-white border border-[#E4E6DC] rounded-2xl p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#252A26] pb-3 border-b border-[#E4E6DC]">
            {t('set.tab.notifications')}
          </h2>
          <div>
            <label htmlFor="notif-days" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('set.notif.daysLabel')}
            </label>
            <input
              id="notif-days"
              type="number"
              min={1}
              max={180}
              value={notifForm.expiryWarningDays}
              onChange={(e) =>
                setNotifForm({
                  ...notifForm,
                  expiryWarningDays: Math.max(1, Number(e.target.value) || 30),
                })
              }
              className="w-36 px-3 py-2 text-sm font-mono tabular-nums border border-[#DCE0D2] rounded-xl bg-white focus:border-[#536B48] focus:outline-none"
            />
            <p className="text-xs text-[#5E665F] mt-1">
              {lang === 'id'
                ? 'Batch dengan sisa umur kurang dari atau sama dengan nilai ini akan diberi status Segera Kedaluwarsa.'
                : 'Batches with remaining shelf life at or below this value are flagged as Expiring Soon.'}
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-2.5 text-sm text-[#252A26]">
              <input
                type="checkbox"
                checked={notifForm.lowStockAlertsEnabled}
                onChange={(e) =>
                  setNotifForm({ ...notifForm, lowStockAlertsEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#24372D]"
              />
              <span>{t('set.notif.low')}</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-[#252A26]">
              <input
                type="checkbox"
                checked={notifForm.expiryAlertsEnabled}
                onChange={(e) =>
                  setNotifForm({ ...notifForm, expiryAlertsEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#24372D]"
              />
              <span>{t('set.notif.exp')}</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-[#252A26]">
              <input
                type="checkbox"
                checked={notifForm.transferAlertsEnabled}
                onChange={(e) =>
                  setNotifForm({ ...notifForm, transferAlertsEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#24372D]"
              />
              <span>{t('set.notif.trf')}</span>
            </label>
          </div>

          <div className="pt-3 border-t border-[#E4E6DC] flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 bg-[#24372D] hover:bg-[#1B2A22] text-white text-sm font-medium rounded-xl"
            >
              {t('set.notif.save')}
            </button>
          </div>
        </form>
      )}

      {/* Add Warehouse Modal */}
      <Modal
        open={whModalOpen}
        onClose={() => setWhModalOpen(false)}
        title={t('set.wh.add')}
      >
        <form onSubmit={handleAddWarehouse} className="space-y-4">
          {whError && (
            <div className="rounded-xl bg-[#FCEAEA] border border-[#EFC3C3] px-4 py-3 text-xs font-medium text-[#8E2424]">
              {whError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wh-code" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('set.wh.code')}
              </label>
              <input
                id="wh-code"
                type="text"
                required
                value={whForm.code}
                onChange={(e) => setWhForm({ ...whForm, code: e.target.value })}
                placeholder="FF-01"
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white"
              />
            </div>
            <div>
              <label htmlFor="wh-type" className="block text-xs font-semibold text-[#252A26] mb-1.5">
                {t('set.wh.type')}
              </label>
              <select
                id="wh-type"
                value={whForm.type}
                onChange={(e) =>
                  setWhForm({ ...whForm, type: e.target.value as Warehouse['type'] })
                }
                className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white"
              >
                <option value="Pusat">{tWhType('Pusat')}</option>
                <option value="Peternakan">{tWhType('Peternakan')}</option>
                <option value="Kemasan & Produk Jadi">{tWhType('Kemasan & Produk Jadi')}</option>
                <option value="Kemasan">{tWhType('Kemasan')}</option>
                <option value="Produk Jadi">{tWhType('Produk Jadi')}</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="wh-name" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('set.wh.name')}
            </label>
            <input
              id="wh-name"
              type="text"
              required
              value={whForm.name}
              onChange={(e) => setWhForm({ ...whForm, name: e.target.value })}
              placeholder="Farm F Warehouse"
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white"
            />
          </div>
          <div>
            <label htmlFor="wh-loc" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('set.wh.loc')}
            </label>
            <input
              id="wh-loc"
              type="text"
              value={whForm.location}
              onChange={(e) => setWhForm({ ...whForm, location: e.target.value })}
              placeholder={lang === 'id' ? 'Alamat / zona lokasi' : 'Address / site zone'}
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white"
            />
          </div>
          <div>
            <label htmlFor="wh-mgr" className="block text-xs font-semibold text-[#252A26] mb-1.5">
              {t('set.wh.mgr')}
            </label>
            <input
              id="wh-mgr"
              type="text"
              value={whForm.manager}
              onChange={(e) => setWhForm({ ...whForm, manager: e.target.value })}
              placeholder={lang === 'id' ? 'Nama supervisor gudang' : 'Warehouse supervisor name'}
              className="w-full px-3 py-2 text-sm border border-[#DCE0D2] rounded-xl bg-white"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E6DC]">
            <button
              type="button"
              onClick={() => setWhModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#5E665F] hover:bg-[#F3F4EE] rounded-xl"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#24372D] hover:bg-[#1B2A22] rounded-xl"
            >
              {t('common.save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Demo Data Modal */}
      <Modal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title={t('set.demo.confirmTitle')}
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-[#5E665F] leading-relaxed">
          {t('set.demo.desc')}
        </p>
        <div className="flex justify-end gap-2.5 mt-6">
          <button
            type="button"
            onClick={() => setResetConfirmOpen(false)}
            className="px-4 py-2 text-sm font-medium text-[#5E665F] hover:bg-[#F3F4EE] rounded-xl"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              resetDemoData();
              setResetConfirmOpen(false);
            }}
            className="px-4 py-2 text-sm font-medium text-white bg-[#8E2424] hover:bg-[#741C1C] rounded-xl"
          >
            {t('set.demo.confirmBtn')}
          </button>
        </div>
      </Modal>
    </div>
  );
};
