import { ArrowLeft, KeyRound, Store } from 'lucide-react';
import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useOrderin } from '../../context/OrderinContext';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { currentAdmin, login, register } = useAdminAuth();
  const { notify } = useOrderin();

  const [tab, setTab] = useState<'login' | 'register'>('login');

  // Login Form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Register Form
  const [regName, setRegName] = useState('');
  const [regStoreName, setRegStoreName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regAccessCode, setRegAccessCode] = useState('');
  const [regError, setRegError] = useState<string | null>(null);

  if (currentAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const result = login(loginEmail, loginPassword);
    if (!result.ok) {
      setLoginError(result.error);
      return;
    }
    notify({
      type: 'success',
      title: `Selamat datang, ${result.admin.name}`,
      description: `Mengelola toko ${result.admin.storeName}.`,
    });
    navigate('/admin', { replace: true });
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    const result = register({
      name: regName,
      storeName: regStoreName,
      email: regEmail,
      password: regPassword,
      confirmPassword: regConfirmPassword,
      accessCode: regAccessCode,
    });
    if (!result.ok) {
      setRegError(result.error);
      return;
    }
    notify({
      type: 'success',
      title: `Toko ${result.admin.storeName} berhasil dibuat`,
      description: 'Dashboard Anda dimulai dalam keadaan kosong. Tambahkan produk pertama Anda.',
    });
    navigate('/admin', { replace: true });
  };

  const fillDemo = (email: string) => {
    setTab('login');
    setLoginEmail(email);
    setLoginPassword('admin123');
    setLoginError(null);
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col bg-[#0B1120] text-slate-100">
      <header className="border-b border-slate-800/80 bg-[#080D1A]/80">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="text-lg sm:text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap"
          >
            Orderin<span className="text-teal-400">PO</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-slate-400 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            Katalog Publik
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-3.5 sm:px-4 py-7 sm:py-16">
        <div className="w-full max-w-md min-w-0">
          <div className="mb-6 sm:mb-7 text-center">
            <div className="inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-teal-500/12 border border-teal-500/30 text-teal-400 mb-3.5 sm:mb-4">
              <Store className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.7} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Portal Admin Toko
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-400 leading-relaxed">
              Setiap akun admin memiliki ruang kerja terpisah untuk mengelola produk, batch PO, dan pesanan tokonya sendiri.
            </p>
          </div>

          <div className="w-full min-w-0 overflow-hidden rounded-xl bg-[#0F172A] border border-slate-800 p-4 sm:p-7 shadow-xl shadow-black/30">
            {/* Tabs: Masuk & Daftar Sekarang */}
            <div
              role="tablist"
              aria-label="Akses akun admin"
              className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0B1120] border border-slate-800 mb-5 sm:mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                onClick={() => {
                  setTab('login');
                  setLoginError(null);
                }}
                className={`h-10 px-2 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  tab === 'login'
                    ? 'bg-teal-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                onClick={() => {
                  setTab('register');
                  setRegError(null);
                }}
                className={`h-10 px-2 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  tab === 'register'
                    ? 'bg-teal-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Daftar Sekarang
              </button>
            </div>

            {tab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {loginError && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
                    {loginError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Email Admin
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="rendang@orderinpo.id"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Kata Sandi
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
                >
                  Masuk ke Panel Admin
                </button>

                {/* Demo Accounts Picker */}
                <div className="pt-5 mt-5 border-t border-slate-800 space-y-2.5">
                  <p className="text-xs font-medium text-slate-400">
                    Uji isolasi data dengan akun demo:
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => fillDemo('rendang@orderinpo.id')}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-700/80 bg-[#0B1120] hover:border-teal-500/50 transition-colors text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100">
                          Toko A · Dapur Nusantara
                        </p>
                        <p className="font-mono text-[11px] text-slate-400 truncate mt-0.5">
                          rendang@orderinpo.id / admin123
                        </p>
                      </div>
                      <span className="text-[11px] font-medium text-teal-400 shrink-0 ml-2">
                        Pakai
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemo('kopi@orderinpo.id')}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-700/80 bg-[#0B1120] hover:border-teal-500/50 transition-colors text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100">
                          Toko B · Seduha & Kriya
                        </p>
                        <p className="font-mono text-[11px] text-slate-400 truncate mt-0.5">
                          kopi@orderinpo.id / admin123
                        </p>
                      </div>
                      <span className="text-[11px] font-medium text-teal-400 shrink-0 ml-2">
                        Pakai
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                {regError && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
                    {regError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Nama Lengkap <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Contoh: Siti Aminah"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-store"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Nama Toko / UMKM <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="reg-store"
                    type="text"
                    value={regStoreName}
                    onChange={(e) => setRegStoreName(e.target.value)}
                    placeholder="Contoh: Kedai Kue Sari"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Email <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="owner@tokosaya.id"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-medium text-slate-200 mb-1.5"
                    >
                      Kata Sandi <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-confirm"
                      className="block text-sm font-medium text-slate-200 mb-1.5"
                    >
                      Konfirmasi <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Ulangi sandi"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-code"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Kode Akses Admin <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-code"
                      type="text"
                      value={regAccessCode}
                      onChange={(e) => setRegAccessCode(e.target.value)}
                      placeholder="Masukkan kode akses"
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B1120] border border-slate-700 font-mono text-base text-slate-100 placeholder:font-sans placeholder:text-slate-500 uppercase focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Akun baru otomatis dimulai dengan dashboard kosong (0 produk, 0 batch, 0 pesanan).
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
                >
                  Daftar & Buka Dashboard Toko
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
