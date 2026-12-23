import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Store,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useOrderin } from '../context/OrderinContext';

interface AdminLayoutProps {
  title: string;
  breadcrumb: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function AdminLayout({
  title,
  breadcrumb,
  action,
  children,
}: AdminLayoutProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { currentAdmin, isReady, logout } = useAdminAuth();
  const { orders, notify } = useOrderin();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!isReady) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-sm text-slate-400">
        Memuat ruang kerja toko...
      </div>
    );
  }

  if (!currentAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  const ownerEmail = currentAdmin.email.trim().toLowerCase();
  const waitingPaymentCount = orders.filter(
    (o) =>
      o.ownerEmail.trim().toLowerCase() === ownerEmail &&
      o.status === 'MENUNGGU_BAYAR'
  ).length;

  const handleLogout = () => {
    logout();
    notify({
      type: 'info',
      title: 'Anda telah keluar',
      description: 'Sesi panel admin telah dihapus.',
    });
    navigate('/', { replace: true });
  };

  const navItems = [
    {
      to: '/admin',
      label: 'Ringkasan',
      icon: LayoutDashboard,
      active: pathname === '/admin',
    },
    {
      to: '/admin/products',
      label: 'Produk & Batch',
      icon: Package,
      active: pathname.startsWith('/admin/products'),
    },
    {
      to: '/admin/orders',
      label: 'Pesanan',
      icon: ClipboardList,
      active: pathname.startsWith('/admin/orders'),
      count: waitingPaymentCount > 0 ? waitingPaymentCount : undefined,
    },
    {
      to: '/admin/reports',
      label: 'Laporan',
      icon: BarChart3,
      active: pathname.startsWith('/admin/reports'),
    },
    {
      to: '/admin/settings',
      label: 'Pengaturan Pembayaran',
      icon: CreditCard,
      active: pathname.startsWith('/admin/settings'),
    },
  ];

  const renderNavLinks = (onNavigate?: () => void) => (
    <div className="flex flex-col gap-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              item.active
                ? 'bg-teal-500/12 text-teal-300 border border-teal-500/25'
                : 'text-slate-400 border border-transparent hover:text-slate-100 hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-3">
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.8} />
              <span>{item.label}</span>
            </span>
            {item.count !== undefined && (
              <span className="font-mono tabular-nums text-[11px] font-medium text-amber-300">
                {item.count}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );

  const renderAccountFooter = (onAction?: () => void) => (
    <div className="pt-4 border-t border-slate-800/80 space-y-2">
      <div className="px-3 py-2.5 rounded-lg bg-[#0F172A] border border-slate-800/90">
        <p className="text-xs font-semibold text-teal-400 flex items-center gap-1.5 truncate">
          <Store className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{currentAdmin.storeName}</span>
        </p>
        <p className="text-xs font-medium text-slate-200 truncate mt-1">
          {currentAdmin.name}
        </p>
        <p className="text-[11px] text-slate-500 truncate font-mono mt-0.5">
          {currentAdmin.email}
        </p>
      </div>

      <Link
        to="/"
        onClick={onAction}
        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors whitespace-nowrap"
      >
        <ArrowLeft className="w-4 h-4 shrink-0" />
        <span>Katalog Publik</span>
      </Link>

      <button
        type="button"
        onClick={() => {
          onAction?.();
          handleLogout();
        }}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 transition-colors whitespace-nowrap cursor-pointer"
      >
        <LogOut className="w-4 h-4 shrink-0" />
        <span>Logout</span>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex bg-[#0B1120] text-slate-100 print:bg-white print:text-slate-900 print:block">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-800/80 bg-[#080D1A] sticky top-0 h-screen print:hidden">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap"
          >
            Orderin<span className="text-teal-400">PO</span>
          </Link>
        </div>

        <nav
          aria-label="Navigasi admin"
          className="flex-1 p-4 flex flex-col justify-between gap-6 overflow-y-auto"
        >
          <div className="space-y-4">
            <p className="px-3 text-xs font-medium text-slate-500 truncate">
              {currentAdmin.storeName}
            </p>
            {renderNavLinks()}
          </div>

          {renderAccountFooter()}
        </nav>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-black/70 backdrop-blur-sm print:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSidebarOpen(false);
          }}
        >
          <aside className="w-64 max-w-[82vw] h-full bg-[#080D1A] border-r border-slate-800 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="text-xl font-bold tracking-tight text-slate-50"
              >
                Orderin<span className="text-teal-400">PO</span>
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Tutup menu"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 p-4 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-4">
                <p className="px-3 text-xs font-medium text-slate-500 truncate">
                  {currentAdmin.storeName}
                </p>
                {renderNavLinks(() => setSidebarOpen(false))}
              </div>
              {renderAccountFooter(() => setSidebarOpen(false))}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 sm:h-16 px-3 sm:px-6 lg:px-8 border-b border-slate-800/80 bg-[#0B1120]/90 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-4 print:hidden">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka navigasi admin"
              className="lg:hidden shrink-0 p-2 -ml-1 rounded-lg text-slate-300 hover:text-slate-100 hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs sm:text-xs text-slate-400 truncate">
                <span className="hidden sm:inline text-teal-400 font-medium">
                  {currentAdmin.storeName}
                </span>
                <span
                  aria-hidden="true"
                  className="hidden sm:inline mx-1.5 text-slate-600"
                >
                  /
                </span>
                <span className="font-medium text-slate-200 sm:font-normal sm:text-slate-400">
                  {breadcrumb}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {action}
            <button
              type="button"
              onClick={handleLogout}
              title="Logout dari panel admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700/80 text-xs font-medium text-slate-300 hover:text-rose-200 hover:border-rose-500/40 hover:bg-rose-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 w-full min-w-0 px-3.5 py-5 sm:p-6 lg:p-8 max-w-7xl mx-auto overflow-x-hidden print:p-0 print:max-w-none print:overflow-visible">
          <div className="mb-4 sm:mb-6 min-w-0 print:hidden">
            <p className="sm:hidden text-xs font-medium text-teal-400 truncate mb-0.5 flex items-center gap-1">
              <Store className="w-3 h-3 shrink-0" />
              <span className="truncate">{currentAdmin.storeName}</span>
            </p>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50 break-words">
              {title}
            </h1>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
