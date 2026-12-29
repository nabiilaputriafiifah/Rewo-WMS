import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Boxes,
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardCheck,
  FileSpreadsheet,
  Globe,
  HardHat,
  LayoutDashboard,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Building2,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ToastContainer } from './ToastContainer';
import { useWms } from '../context/WmsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ActorRole } from '../types/wms';
import {
  ACTOR_ROLE_ORDER,
  getRoleConfig,
  isNavVisibleForRole,
} from '../utils/roles';

const ADMIN_AVATAR_URL = '/src/assets/images/admin_gudang_avatar_1798549176750.jpg';

const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/inventory', labelKey: 'nav.inventory', icon: Boxes },
  { to: '/inbound', labelKey: 'nav.inbound', icon: ArrowDownToLine },
  { to: '/outbound', labelKey: 'nav.outbound', icon: ArrowUpFromLine },
  { to: '/transfers', labelKey: 'nav.transfers', icon: ArrowLeftRight },
  { to: '/batches', labelKey: 'nav.batches', icon: CalendarClock },
  { to: '/opname', labelKey: 'nav.opname', icon: ClipboardCheck },
  { to: '/reports', labelKey: 'nav.reports', icon: FileSpreadsheet },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings },
];

const PAGE_KEYS: Record<string, { title: string; sub: string }> = {
  '/': { title: 'page.dashboard.title', sub: 'page.dashboard.sub' },
  '/inventory': { title: 'page.inventory.title', sub: 'page.inventory.sub' },
  '/inbound': { title: 'page.inbound.title', sub: 'page.inbound.sub' },
  '/outbound': { title: 'page.outbound.title', sub: 'page.outbound.sub' },
  '/transfers': { title: 'page.transfers.title', sub: 'page.transfers.sub' },
  '/batches': { title: 'page.batches.title', sub: 'page.batches.sub' },
  '/opname': { title: 'page.opname.title', sub: 'page.opname.sub' },
  '/reports': { title: 'page.reports.title', sub: 'page.reports.sub' },
  '/settings': { title: 'page.settings.title', sub: 'page.settings.sub' },
};

const ROLE_ICON_MAP: Record<ActorRole, React.ComponentType<{ className?: string }>> = {
  management: Building2,
  head: ShieldCheck,
  staff: HardHat,
};

export const Layout: React.FC = () => {
  const {
    state,
    scopedState,
    assignedWarehouse,
    activeRole,
    setActiveRole,
    alerts,
    globalSearch,
    setGlobalSearch,
  } = useWms();
  const { lang, setLang, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  const pageMeta = PAGE_KEYS[location.pathname] ?? PAGE_KEYS['/'];
  const roleConfig = getRoleConfig(activeRole);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => isNavVisibleForRole(activeRole, item.to)),
    [activeRole]
  );

  // Subtle role-relevant queue counts in sidebar (scoped to active actor's warehouse)
  const navBadges = useMemo<Partial<Record<string, number>>>(() => {
    if (activeRole === 'head') {
      return {
        '/transfers': scopedState.transfers.filter((tr) => tr.status === 'Requested').length,
        '/opname': scopedState.opnames.filter((op) => op.status === 'Pending Review').length,
      };
    }
    if (activeRole === 'staff') {
      return {
        '/transfers': scopedState.transfers.filter(
          (tr) => tr.status === 'Approved' || tr.status === 'Shipped'
        ).length,
      };
    }
    return {};
  }, [activeRole, scopedState.transfers, scopedState.opnames]);

  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
    setRoleMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSelectRole = (role: ActorRole) => {
    if (role !== activeRole) {
      setActiveRole(role, lang);
      // If current page is not in the newly selected actor's menu, bring them cleanly to Dashboard
      if (!isNavVisibleForRole(role, location.pathname)) {
        navigate('/');
      }
    }
    setRoleMenuOpen(false);
    setSidebarOpen(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (location.pathname !== '/inventory') {
      navigate('/inventory');
    }
  };

  const headerSubtitle =
    location.pathname === '/'
      ? assignedWarehouse
        ? `${roleConfig.scope[lang]} · ${assignedWarehouse.name}`
        : roleConfig.scope[lang]
      : assignedWarehouse
      ? `${assignedWarehouse.name} — ${t(pageMeta.sub)}`
      : t(pageMeta.sub);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#24372D] text-white">
      <div className="h-[72px] px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <NavLink to="/" className="min-w-0 focus-visible:outline-[#D5E3A0]">
          <BrandLogo />
        </NavLink>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav
        aria-label={t('brand.menuGroup')}
        className="flex-1 overflow-y-auto sidebar-scroll px-3 py-4 space-y-1"
      >
        <div className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#D5E3A0]/70">
          {t('brand.menuGroup')}
        </div>
        {visibleNavItems.map(({ to, labelKey, icon: Icon, end }) => {
          const badgeCount = navBadges[to] ?? 0;
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#536B48] text-white shadow-sm'
                    : 'text-white/75 hover:text-white hover:bg-white/8'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        isActive ? 'text-[#D5E3A0]' : 'text-white/60'
                      }`}
                    />
                    <span className="truncate">{t(labelKey)}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-[#D5E3A0] text-[#24372D]'
                          : 'bg-[#F59E0B]/20 text-[#FCD34D]'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 shrink-0">
        <div className="rounded-xl bg-[#1B2A22] px-3.5 py-3">
          {assignedWarehouse ? (
            <>
              <div className="text-xs font-semibold text-[#D5E3A0] truncate">
                {assignedWarehouse.name}
              </div>
              <div className="text-[11px] text-white/65 mt-1 leading-relaxed truncate">
                {assignedWarehouse.code} · {assignedWarehouse.location}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-semibold text-[#D5E3A0]">
                {state.warehouses.length}{' '}
                {lang === 'id' ? 'Gudang Terhubung' : 'Connected Warehouses'}
              </div>
              <div className="text-[11px] text-white/65 mt-1 leading-relaxed">
                {t('brand.connectedDesc')}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F7F2] text-[#252A26]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1B2A22]/50 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[82vw] h-full shadow-2xl z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[72px] bg-white/95 backdrop-blur-sm border-b border-[#E4E6DC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#252A26] hover:bg-[#F3F4EE] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[18px] sm:text-[20px] font-semibold text-[#252A26] tracking-[-0.015em] leading-tight truncate">
                {t(pageMeta.title)}
              </h1>
              <p className="hidden sm:block text-xs text-[#5E665F] truncate mt-0.5">
                {headerSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <form onSubmit={handleSearchSubmit} className="hidden xl:block relative">
              <Search className="w-4 h-4 text-[#788078] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={t('search.placeholder')}
                aria-label={t('search.aria')}
                className="w-[210px] pl-9 pr-3 py-2 text-sm bg-[#F7F7F2] border border-[#E4E6DC] rounded-xl text-[#252A26] placeholder:text-[#788078] focus:bg-white focus:border-[#536B48] focus:outline-none transition-colors"
              />
            </form>

            {/* Language Switcher (ID | EN) */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center gap-0.5 p-1 bg-[#F3F4EE] border border-[#E4E6DC] rounded-xl shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#5E665F] ml-1.5 mr-0.5 hidden sm:block" />
              <button
                type="button"
                onClick={() => setLang('id')}
                aria-pressed={lang === 'id'}
                className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  lang === 'id'
                    ? 'bg-[#24372D] text-white shadow-sm'
                    : 'text-[#5E665F] hover:text-[#252A26]'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-[#24372D] text-white shadow-sm'
                    : 'text-[#5E665F] hover:text-[#252A26]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setRoleMenuOpen(false);
                }}
                aria-label={`${t('notif.title')} (${alerts.length})`}
                aria-expanded={notifOpen}
                className="relative w-10 h-10 rounded-xl border border-[#E4E6DC] bg-white hover:bg-[#F7F7F2] flex items-center justify-center text-[#252A26] transition-colors"
              >
                <Bell className="w-[18px] h-[18px]" />
                {alerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B42318] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {alerts.length > 99 ? '99+' : alerts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[330px] sm:w-[360px] bg-white border border-[#E4E6DC] rounded-2xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-[#E4E6DC] flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#252A26]">
                      {t('notif.title')}
                    </span>
                    <span className="text-xs text-[#5E665F] tabular-nums">
                      {alerts.length} {t('notif.active')}
                    </span>
                  </div>
                  <div className="max-h-[340px] overflow-y-auto divide-y divide-[#F0F1EB]">
                    {alerts.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-[#5E665F]">
                        {t('notif.empty')}
                      </div>
                    ) : (
                      alerts.slice(0, 8).map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(alert.route);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-[#F7F7F2] transition-colors block"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[#252A26] truncate">
                              {alert.title}
                            </span>
                            <span
                              className={`text-[11px] font-medium shrink-0 ${
                                alert.severity === 'critical'
                                  ? 'text-[#8E2424]'
                                  : alert.severity === 'warning'
                                  ? 'text-[#8C5310]'
                                  : 'text-[#536B48]'
                              }`}
                            >
                              {alert.severity === 'critical'
                                ? t('notif.critical')
                                : alert.severity === 'warning'
                                ? t('notif.warning')
                                : t('notif.info')}
                            </span>
                          </div>
                          <div className="text-xs text-[#5E665F] mt-0.5 truncate">
                            {alert.description}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  {alerts.length > 0 && (
                    <div className="px-4 py-2.5 border-t border-[#E4E6DC] bg-[#F7F7F2] flex justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/inventory');
                        }}
                        className="font-medium text-[#536B48] hover:underline"
                      >
                        {t('notif.viewLowStock')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/batches');
                        }}
                        className="font-medium text-[#536B48] hover:underline"
                      >
                        {t('notif.checkExpiry')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Profile + Actor Dropdown */}
            <div className="relative" ref={roleRef}>
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-expanded={roleMenuOpen}
                aria-haspopup="menu"
                aria-label={lang === 'id' ? 'Aktor' : 'Actor'}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl border border-transparent hover:border-[#E4E6DC] hover:bg-[#F7F7F2] transition-colors text-left"
              >
                {activeRole === 'head' && !avatarFailed ? (
                  <img
                    src={ADMIN_AVATAR_URL}
                    alt={roleConfig.personaName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-9 h-9 rounded-full object-cover border border-[#DCE0D2] shrink-0"
                  />
                ) : (
                  <div
                    className={`w-9 h-9 rounded-full text-xs font-bold flex items-center justify-center shrink-0 border ${
                      activeRole === 'management'
                        ? 'bg-[#24372D] text-[#D5E3A0] border-[#24372D]'
                        : 'bg-[#EEF4D6] text-[#24372D] border-[#C9D69B]'
                    }`}
                  >
                    {roleConfig.initials}
                  </div>
                )}
                <div className="hidden md:block leading-tight min-w-0">
                  <div className="text-[13px] font-semibold text-[#252A26] whitespace-nowrap">
                    {roleConfig.personaName}
                  </div>
                  <div className="text-[11px] text-[#536B48] font-medium whitespace-nowrap">
                    {assignedWarehouse
                      ? `${roleConfig.label[lang]} · ${assignedWarehouse.name.replace(' Warehouse', '')}`
                      : roleConfig.label[lang]}
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-[#5E665F] hidden sm:block shrink-0" />
              </button>

              {roleMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-[300px] bg-white border border-[#E4E6DC] rounded-2xl shadow-xl overflow-hidden z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[#E4E6DC] bg-[#FAFBF7]">
                    <div className="text-xs font-semibold text-[#252A26]">
                      {lang === 'id' ? 'Aktor' : 'Actor'}
                    </div>
                  </div>
                  <div className="p-2 space-y-1">
                    {ACTOR_ROLE_ORDER.map((rId) => {
                      const cfg = getRoleConfig(rId);
                      const Icon = ROLE_ICON_MAP[rId];
                      const selected = activeRole === rId;
                      return (
                        <button
                          key={rId}
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelectRole(rId)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-3 transition-colors ${
                            selected ? 'bg-[#EEF4D6]' : 'hover:bg-[#F7F7F2]'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                              selected ? 'bg-[#24372D] text-[#D5E3A0]' : 'bg-[#F3F4EE] text-[#5E665F]'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[#252A26]">
                                {cfg.label[lang]}
                              </span>
                              {selected && <Check className="w-4 h-4 text-[#24372D] shrink-0" />}
                            </div>
                            <div className="text-[11px] font-medium text-[#536B48] mt-0.5">
                              {cfg.personaName} · {cfg.locationLabel[lang]}
                            </div>
                            <div className="text-[11px] text-[#5E665F] leading-snug mt-0.5">
                              {cfg.scope[lang]}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {roleConfig.permissions.canAccessSettings && (
                    <div className="px-2 pb-2 pt-1 border-t border-[#E4E6DC]">
                      <button
                        type="button"
                        onClick={() => {
                          setRoleMenuOpen(false);
                          navigate('/settings');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#5E665F] hover:text-[#252A26] hover:bg-[#F7F7F2] flex items-center gap-2"
                      >
                        <Settings className="w-3.5 h-3.5" />
                        {t('nav.settings')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
};
