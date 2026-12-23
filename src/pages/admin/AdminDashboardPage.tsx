import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Layers,
  ShoppingBag,
  Store,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { BatchStatusBadge, OrderStatusBadge } from '../../components/StatusBadge';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useOrderin } from '../../context/OrderinContext';
import { formatDateID, formatRupiah } from '../../lib/format';

export function AdminDashboardPage() {
  const { currentAdmin } = useAdminAuth();
  const { orders, batches, products, notify } = useOrderin();
  const [copiedLink, setCopiedLink] = useState(false);

  const ownerEmail = (currentAdmin?.email ?? '').trim().toLowerCase();

  const myProducts = useMemo(
    () =>
      ownerEmail
        ? products.filter(
            (p) => p.ownerEmail.trim().toLowerCase() === ownerEmail
          )
        : [],
    [products, ownerEmail]
  );

  const myBatches = useMemo(
    () =>
      ownerEmail
        ? batches.filter(
            (b) => b.ownerEmail.trim().toLowerCase() === ownerEmail
          )
        : [],
    [batches, ownerEmail]
  );

  const myOrders = useMemo(
    () =>
      ownerEmail
        ? orders.filter(
            (o) => o.ownerEmail.trim().toLowerCase() === ownerEmail
          )
        : [],
    [orders, ownerEmail]
  );

  const stats = useMemo(() => {
    const totalOrders = myOrders.length;
    const confirmedRevenue = myOrders
      .filter(
        (o) =>
          o.status === 'LUNAS' ||
          o.status === 'DIPRODUKSI' ||
          o.status === 'SELESAI'
      )
      .reduce((sum, o) => sum + o.totalPrice, 0);
    const activeBatches = myBatches.filter((b) => b.status === 'BUKA').length;
    const pendingPayments = myOrders.filter(
      (o) => o.status === 'MENUNGGU_BAYAR'
    ).length;

    return {
      totalOrders,
      confirmedRevenue,
      activeBatches,
      pendingPayments,
    };
  }, [myOrders, myBatches]);

  const recentOrders = useMemo(
    () =>
      [...myOrders]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .slice(0, 6),
    [myOrders]
  );

  const activeBatchList = useMemo(
    () => myBatches.filter((b) => b.status === 'BUKA'),
    [myBatches]
  );

  const storePath = currentAdmin?.storeSlug
    ? `/toko/${currentAdmin.storeSlug}`
    : '/';
  const fullStoreUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${storePath}`
      : storePath;

  const handleCopyStoreLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullStoreUrl);
      } else {
        const temp = document.createElement('textarea');
        temp.value = fullStoreUrl;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedLink(true);
      notify({
        type: 'success',
        title: 'Link toko berhasil disalin!',
        description: fullStoreUrl,
      });
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      notify({
        type: 'error',
        title: 'Gagal menyalin link toko',
        description: 'Silakan salin alamat secara manual.',
      });
    }
  };

  return (
    <AdminLayout
      title="Ringkasan Operasional"
      breadcrumb="Ringkasan"
      action={
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors whitespace-nowrap shrink-0"
        >
          Kelola Batch
        </Link>
      }
    >
      {/* Shareable Storefront Link Bar */}
      {currentAdmin?.storeSlug && (
        <section
          aria-label="Link etalase toko"
          className="mb-5 sm:mb-6 rounded-xl bg-[#0F172A] border border-slate-800 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-500/12 border border-teal-500/25 flex items-center justify-center text-teal-400 shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400">
                Link Etalase Toko Anda
              </p>
              <p className="font-mono text-xs sm:text-sm font-medium text-teal-300 truncate mt-0.5">
                {storePath}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyStoreLink}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              {copiedLink ? 'Tersalin' : 'Salin Link'}
            </button>
            <a
              href={storePath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-teal-300 transition-colors whitespace-nowrap"
            >
              Buka Toko
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </section>
      )}

      {/* KPI Stat Grid */}
      <section
        aria-label="Statistik utama"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 mb-6 sm:mb-8"
      >
        <div className="min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3 lg:p-5">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <p className="text-xs lg:text-sm leading-snug font-medium text-slate-400">
              Total Pesanan
            </p>
            <ShoppingBag
              className="w-4 h-4 lg:w-5 lg:h-5 text-slate-400 shrink-0 mt-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 lg:mt-2 font-mono tabular-nums text-base lg:text-2xl font-bold break-words text-slate-50">
            {stats.totalOrders}
          </p>
          <p className="mt-1 lg:mt-1.5 text-[11px] lg:text-xs text-slate-500 break-words">
            Pesanan untuk {currentAdmin?.storeName}
          </p>
        </div>

        <div className="min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3 lg:p-5">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <p className="text-xs lg:text-sm leading-snug font-medium text-slate-400">
              Estimasi Omzet Terkonfirmasi
            </p>
            <Wallet
              className="w-4 h-4 lg:w-5 lg:h-5 text-teal-400 shrink-0 mt-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 lg:mt-2 font-mono tabular-nums text-base lg:text-2xl font-bold break-words text-teal-400 leading-tight">
            {formatRupiah(stats.confirmedRevenue)}
          </p>
          <p className="mt-1 lg:mt-1.5 text-[11px] lg:text-xs text-slate-500">
            Dari status LUNAS hingga SELESAI
          </p>
        </div>

        <div className="min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3 lg:p-5">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <p className="text-xs lg:text-sm leading-snug font-medium text-slate-400">
              Batch Aktif
            </p>
            <Layers
              className="w-4 h-4 lg:w-5 lg:h-5 text-emerald-400 shrink-0 mt-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 lg:mt-2 font-mono tabular-nums text-base lg:text-2xl font-bold break-words text-slate-50">
            {stats.activeBatches}
          </p>
          <p className="mt-1 lg:mt-1.5 text-[11px] lg:text-xs text-slate-500">
            Dari {myBatches.length} batch · {myProducts.length} produk
          </p>
        </div>

        <div className="min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3 lg:p-5">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <p className="text-xs lg:text-sm leading-snug font-medium text-slate-400">
              Menunggu Pembayaran
            </p>
            <Clock
              className="w-4 h-4 lg:w-5 lg:h-5 text-amber-300 shrink-0 mt-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 lg:mt-2 font-mono tabular-nums text-base lg:text-2xl font-bold break-words text-amber-300">
            {stats.pendingPayments}
          </p>
          <p className="mt-1 lg:mt-1.5 text-[11px] lg:text-xs text-slate-500">
            Perlu verifikasi pembayaran
          </p>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Recent Orders Section */}
        <section className="xl:col-span-8 w-full rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden">
          <div className="p-4 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100 truncate">
              Pesanan Terbaru
            </h2>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
            >
              Lihat Semua
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-6 sm:py-14 text-center">
              <p className="text-sm font-medium text-slate-200">
                {myProducts.length === 0
                  ? 'Belum ada produk di toko Anda'
                  : 'Belum ada pesanan masuk untuk toko Anda'}
              </p>
              <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto">
                Tambahkan produk dan buka batch PO pertama agar pembeli dapat mulai memesan melalui katalog publik.
              </p>
              <Link
                to="/admin/products"
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors"
              >
                + Tambah Produk Pertama
              </Link>
            </div>
          ) : (
            <>
              {/* Mobile Card List (block md:hidden) */}
              <div className="block md:hidden p-3.5 sm:p-4 space-y-3">
                {recentOrders.map((order) => {
                  const product = myProducts.find((p) => p.id === order.productId);
                  const batch = myBatches.find((b) => b.id === order.batchId);
                  return (
                    <article
                      key={order.id}
                      className="rounded-lg bg-[#0B1120] border border-slate-800/90 p-3.5 space-y-2.5 overflow-hidden"
                    >
                      {/* Top Row: Order Code & Status Badge */}
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-mono text-xs font-medium text-teal-400 truncate">
                          {order.orderCode}
                        </span>
                        <span className="shrink-0">
                          <OrderStatusBadge status={order.status} />
                        </span>
                      </div>

                      {/* Middle Row: Customer Name & Product · Batch */}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-100 truncate">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {product?.name ?? 'Produk'}
                          {batch?.name ? ` · ${batch.name}` : ''}
                        </p>
                      </div>

                      {/* Bottom Row: Qty & Total Price + Action Button */}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 min-w-0">
                        <div className="min-w-0 truncate">
                          <span className="font-mono tabular-nums text-[11px] text-slate-400 mr-1.5">
                            {order.quantity}x
                          </span>
                          <span className="font-mono tabular-nums text-sm font-semibold text-emerald-400 whitespace-nowrap">
                            {formatRupiah(order.totalPrice)}
                          </span>
                        </div>
                        <Link
                          to="/admin/orders"
                          className="inline-flex items-center justify-center min-h-[34px] px-3 py-1.5 rounded-md border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
                        >
                          Ubah Status
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop & Wide Tablet Table (hidden md:block) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                      <th className="py-3 px-6 whitespace-nowrap">Kode Pesanan</th>
                      <th className="py-3 px-4 whitespace-nowrap">Pembeli</th>
                      <th className="py-3 px-4 whitespace-nowrap">Produk / Batch</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Qty</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Total Harga</th>
                      <th className="py-3 px-4 whitespace-nowrap">Status</th>
                      <th className="py-3 px-6 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-sm">
                    {recentOrders.map((order) => {
                      const product = myProducts.find((p) => p.id === order.productId);
                      const batch = myBatches.find((b) => b.id === order.batchId);
                      return (
                        <tr
                          key={order.id}
                          className="hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-3.5 px-6 whitespace-nowrap">
                            <Link
                              to={`/cek-pesanan?code=${order.orderCode}`}
                              className="font-mono text-xs font-medium text-teal-400 hover:text-teal-300"
                            >
                              {order.orderCode}
                            </Link>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="text-slate-100 font-medium text-sm">
                              {order.customerName}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 max-w-[220px]">
                            <p className="text-slate-200 truncate text-sm">
                              {product?.name ?? 'Produk'}
                            </p>
                            {batch?.name && (
                              <p className="text-xs text-slate-500 truncate mt-0.5">
                                {batch.name}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {order.quantity}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-400 font-semibold whitespace-nowrap">
                            {formatRupiah(order.totalPrice)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <OrderStatusBadge status={order.status} />
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <Link
                              to="/admin/orders"
                              className="inline-flex items-center px-3 py-1.5 rounded-md border border-slate-700 text-xs font-medium text-slate-200 hover:border-teal-500/50 hover:text-teal-300 hover:bg-slate-800/60 transition-colors whitespace-nowrap"
                            >
                              Detail
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* Active Batches Quota Panel */}
        <section className="xl:col-span-4 w-full min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden">
          <div className="p-4 sm:px-5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100 truncate">
              Kuota Batch Aktif
            </h2>
            <Link
              to="/admin/products"
              className="text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
            >
              Atur
            </Link>
          </div>

          <div className="divide-y divide-slate-800/70">
            {activeBatchList.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 text-center">
                Belum ada batch berstatus BUKA untuk toko Anda.
              </p>
            ) : (
              activeBatchList.map((batch) => {
                const product = myProducts.find((p) => p.id === batch.productId);
                const filled = batch.quotaTotal - batch.quotaRemaining;
                const percent = Math.round(
                  (filled / Math.max(1, batch.quotaTotal)) * 100
                );
                const low = batch.quotaRemaining <= Math.ceil(batch.quotaTotal * 0.25);

                return (
                  <div key={batch.id} className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3 min-w-0">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100 truncate">
                          {product?.name ?? 'Produk'}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">
                          {batch.name} · Tutup {formatDateID(batch.closeAt)}
                        </p>
                      </div>
                      <span className="shrink-0">
                        <BatchStatusBadge status={batch.status} />
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className={low ? 'text-amber-300' : 'text-slate-300'}>
                        Sisa {batch.quotaRemaining} / {batch.quotaTotal}
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {percent}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          low ? 'bg-amber-400' : 'bg-teal-400'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
