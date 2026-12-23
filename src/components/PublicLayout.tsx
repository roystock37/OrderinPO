import { Menu, X } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (target: string) =>
    target === '/' ? pathname === '/' : pathname.startsWith(target);

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1120] text-slate-100 overflow-x-hidden">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0B1120]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded"
          >
            Orderin<span className="text-teal-400">PO</span>
          </Link>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <Link
              to="/"
              className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                isActive('/') && !pathname.startsWith('/checkout')
                  ? 'text-slate-50 border-teal-400'
                  : 'text-slate-400 border-transparent hover:text-slate-100'
              }`}
            >
              Katalog PO
            </Link>
            <Link
              to="/#cara-pesan"
              className="whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 border-transparent text-slate-400 hover:text-slate-100"
            >
              Alur Pre-Order
            </Link>
          </nav>

          {/* Zone 3: 1 primary buyer action */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/cek-pesanan"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1120]"
            >
              Cek Pesanan
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Buka menu navigasi"
              className="md:hidden p-2 rounded-lg text-slate-300 hover:text-slate-100 hover:bg-slate-800/80 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi seluler"
            className="md:hidden border-t border-slate-800 bg-[#0F172A] px-4 py-3 flex flex-col gap-1"
          >
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              Katalog PO
            </Link>
            <Link
              to="/cek-pesanan"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-950 bg-teal-400 text-center"
            >
              Cek Pesanan
            </Link>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-800/80 bg-[#080D1A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-base font-semibold tracking-tight text-slate-100">
              Orderin<span className="text-teal-400">PO</span>
            </p>
            <p className="text-xs text-slate-400 mt-1.5 max-w-md leading-relaxed">
              Platform katalog dan pencatatan pre-order berbasis batch untuk pelaku UMKM kuliner, kue rumahan, dan kriya lokal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <Link to="/" className="hover:text-slate-200 transition-colors whitespace-nowrap">
              Katalog PO
            </Link>
            <Link to="/cek-pesanan" className="hover:text-slate-200 transition-colors whitespace-nowrap">
              Cek Pesanan
            </Link>
            <Link to="/admin/login" className="text-slate-500 hover:text-slate-300 transition-colors whitespace-nowrap">
              Login Admin
            </Link>
            <span className="text-slate-500 whitespace-nowrap">© 2026 OrderinPO</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
