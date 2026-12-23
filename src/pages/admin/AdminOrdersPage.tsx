import { ExternalLink, Search, Store, Truck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { Modal } from '../../components/Modal';
import { OrderStatusBadge } from '../../components/StatusBadge';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useOrderin } from '../../context/OrderinContext';
import {
  formatDateTimeID,
  formatRupiah,
  normalizePhoneForWhatsApp,
  ORDER_STATUS_FLOW,
} from '../../lib/format';
import { formatPaymentSummary } from '../../lib/payment';
import type { Order, OrderStatus } from '../../types';

export function AdminOrdersPage() {
  const { currentAdmin } = useAdminAuth();
  const { orders, products, batches, updateOrderStatus } = useOrderin();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'SEMUA'>('SEMUA');
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<{
    order: Order;
    batchName: string;
  } | null>(null);

  const ownerEmail = (currentAdmin?.email ?? '').trim().toLowerCase();

  const myOrders = useMemo(
    () =>
      ownerEmail
        ? orders.filter(
            (o) => o.ownerEmail.trim().toLowerCase() === ownerEmail
          )
        : [],
    [orders, ownerEmail]
  );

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

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...myOrders]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .filter((order) => {
        const matchStatus =
          statusFilter === 'SEMUA' || order.status === statusFilter;
        const product = myProducts.find((p) => p.id === order.productId);
        const matchQuery =
          !q ||
          order.orderCode.toLowerCase().includes(q) ||
          order.customerName.toLowerCase().includes(q) ||
          order.customerPhone.toLowerCase().includes(q) ||
          (product?.name.toLowerCase().includes(q) ?? false);
        return matchStatus && matchQuery;
      });
  }, [myOrders, myProducts, searchQuery, statusFilter]);

  const detailOrder = detailOrderId
    ? myOrders.find((o) => o.id === detailOrderId) ?? null
    : null;
  const detailProduct = detailOrder
    ? myProducts.find((p) => p.id === detailOrder.productId)
    : undefined;
  const detailBatch = detailOrder
    ? myBatches.find((b) => b.id === detailOrder.batchId)
    : undefined;

  const handleStatusChange = (order: Order, nextStatus: OrderStatus) => {
    if (order.status === nextStatus) return;
    if (nextStatus === 'BATAL' && order.status !== 'BATAL') {
      const batch = myBatches.find((b) => b.id === order.batchId);
      setPendingCancel({
        order,
        batchName: batch?.name ?? 'Batch terkait',
      });
      return;
    }
    updateOrderStatus(order.id, ownerEmail, nextStatus);
  };

  const confirmCancelOrder = () => {
    if (!pendingCancel) return;
    updateOrderStatus(pendingCancel.order.id, ownerEmail, 'BATAL');
    setPendingCancel(null);
  };

  return (
    <AdminLayout
      title="Manajemen Pesanan"
      breadcrumb="Pesanan"
    >
      {/* Search & Status Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-6 min-w-0">
        <div className="relative w-full lg:flex-1 lg:max-w-md min-w-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode PO, nama pembeli, atau produk..."
            className="w-full h-11 sm:h-10 pl-10 pr-4 rounded-lg bg-[#0F172A] border border-slate-700 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
          />
        </div>

        <div className="w-full lg:w-auto flex items-center gap-1.5 overflow-x-auto md:flex-wrap max-w-full p-1 rounded-lg bg-[#0F172A] border border-slate-800 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(['SEMUA', ...ORDER_STATUS_FLOW] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`shrink-0 min-h-[34px] px-2.5 py-1.5 rounded-md font-mono text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-teal-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List / Table */}
      <section className="w-full rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden">
        {myOrders.length === 0 ? (
          <div className="py-12 sm:py-16 px-4 sm:px-6 text-center">
            <p className="text-sm font-medium text-slate-200">
              Belum ada pesanan masuk untuk {currentAdmin?.storeName}
            </p>
            <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto">
              Setiap pesanan dari pembeli yang melakukan checkout produk toko Anda akan muncul otomatis di sini.
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-12 sm:py-16 px-4 sm:px-6 text-center">
            <p className="text-sm font-medium text-slate-200">
              Tidak ada pesanan yang cocok dengan filter
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Coba hapus kata kunci pencarian atau pilih status SEMUA.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Order Card List */}
            <div className="block md:hidden p-3.5 sm:p-4 space-y-3">
              {filteredOrders.map((order) => {
                const product = myProducts.find((p) => p.id === order.productId);
                const batch = myBatches.find((b) => b.id === order.batchId);

                return (
                  <article
                    key={order.id}
                    className="rounded-lg bg-[#0B1120] border border-slate-800/90 p-3.5 space-y-2.5 overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => setDetailOrderId(order.id)}
                        className="font-mono text-xs font-semibold text-teal-400 hover:text-teal-300 underline-offset-2 hover:underline truncate cursor-pointer"
                      >
                        {order.orderCode}
                      </button>
                      <span className="shrink-0">
                        <OrderStatusBadge status={order.status} />
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-baseline justify-between gap-2 min-w-0">
                        <p className="text-sm font-semibold text-slate-100 truncate">
                          {order.customerName}
                        </p>
                        <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                          {order.customerPhone}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {product?.name ?? 'Produk'}
                        {batch?.name ? ` · ${batch.name}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono tabular-nums text-slate-400">
                          Qty: <strong className="text-slate-200">{order.quantity}</strong>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap ${
                            order.deliveryMethod === 'DELIVERY' && !order.freeShippingApplied
                              ? 'bg-teal-500/12 border-teal-500/30 text-teal-300'
                              : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                          }`}
                        >
                          {order.deliveryMethod === 'DELIVERY'
                            ? order.freeShippingApplied
                              ? 'Gratis Ongkir'
                              : `Dikirim (+${formatRupiah(order.shippingFee)})`
                            : 'Ambil di Toko'}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-semibold text-emerald-400 whitespace-nowrap">
                        {formatRupiah(order.totalPrice)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-2.5 border-t border-slate-800/80 min-w-0">
                      <select
                        aria-label={`Ubah status ${order.orderCode}`}
                        value={order.status}
                        onChange={(e) =>
                          handleStatusChange(
                            order,
                            e.target.value as OrderStatus
                          )
                        }
                        className="flex-1 min-w-0 h-9 px-2.5 rounded-md bg-[#0F172A] border border-slate-700 font-mono text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60 cursor-pointer"
                      >
                        {ORDER_STATUS_FLOW.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setDetailOrderId(order.id)}
                        className="shrink-0 h-9 px-3 rounded-md border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-teal-300 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Detail
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop & Wide Tablet Orders Table */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                  <th className="py-3.5 px-5 whitespace-nowrap">Kode PO</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Pembeli & WA</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Produk & Batch</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Qty</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Total</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Status Saat Ini</th>
                  <th className="py-3.5 px-5 whitespace-nowrap">Ubah Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {filteredOrders.map((order) => {
                  const product = myProducts.find((p) => p.id === order.productId);
                  const batch = myBatches.find((b) => b.id === order.batchId);

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-4 px-5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailOrderId(order.id)}
                          className="font-mono text-xs font-semibold text-teal-400 hover:text-teal-300 underline-offset-2 hover:underline cursor-pointer"
                        >
                          {order.orderCode}
                        </button>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <p className="text-slate-100 font-medium text-sm">
                          {order.customerName}
                        </p>
                        <p className="font-mono text-xs text-slate-500 mt-0.5">
                          {order.customerPhone}
                        </p>
                      </td>
                      <td className="py-4 px-4 max-w-[220px]">
                        <p className="text-slate-200 truncate text-sm">
                          {product?.name ?? 'Produk'}
                        </p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {batch?.name ?? '-'}
                        </p>
                        <p className="mt-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap ${
                              order.deliveryMethod === 'DELIVERY' && !order.freeShippingApplied
                                ? 'bg-teal-500/12 border-teal-500/30 text-teal-300'
                                : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                            }`}
                          >
                            {order.deliveryMethod === 'DELIVERY'
                              ? order.freeShippingApplied
                                ? `Gratis Ongkir (> ${order.freeShippingMinQtySnapshot ?? 5})`
                                : `Dikirim (+${formatRupiah(order.shippingFee)})`
                              : 'Ambil di Toko'}
                          </span>
                        </p>
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {order.quantity}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums font-medium text-slate-100 whitespace-nowrap">
                        {formatRupiah(order.totalPrice)}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <select
                          aria-label={`Ubah status ${order.orderCode}`}
                          value={order.status}
                          onChange={(e) =>
                            handleStatusChange(
                              order,
                              e.target.value as OrderStatus
                            )
                          }
                          className="h-8 px-2.5 rounded-md bg-[#0B1120] border border-slate-700 font-mono text-[11px] text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60 cursor-pointer"
                        >
                          {ORDER_STATUS_FLOW.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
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

      {/* Cancel Order Confirmation Modal */}
      <Modal
        open={pendingCancel !== null}
        onClose={() => setPendingCancel(null)}
        title="Konfirmasi Pembatalan Pesanan"
        description="Simulasi pengembalian kuota batch otomatis akan dijalankan."
      >
        {pendingCancel && (
          <div className="space-y-4 sm:space-y-5">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 sm:p-4 text-xs sm:text-sm text-amber-100 leading-relaxed break-words">
              Mengubah <span className="font-mono font-semibold">{pendingCancel.order.orderCode}</span> menjadi{' '}
              <span className="font-mono font-semibold">BATAL</span> akan mengembalikan{' '}
              <strong className="font-mono tabular-nums">+{pendingCancel.order.quantity}</strong> kuota ke{' '}
              <strong>{pendingCancel.batchName}</strong> dan mencatat log riwayat status.
            </div>

            <div className="text-sm space-y-1.5 text-slate-300">
              <p className="break-words">Pembeli: <span className="text-slate-100 font-medium">{pendingCancel.order.customerName}</span></p>
              <p>Total: <span className="font-mono tabular-nums text-slate-100">{formatRupiah(pendingCancel.order.totalPrice)}</span></p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingCancel(null)}
                className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={confirmCancelOrder}
                className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400 cursor-pointer"
              >
                Ya, Batalkan & Kembalikan Kuota
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Order Detail & Timeline Modal */}
      <Modal
        open={detailOrder !== null}
        onClose={() => setDetailOrderId(null)}
        title={detailOrder ? `Detail Pesanan ${detailOrder.orderCode}` : 'Detail Pesanan'}
        maxWidthClass="max-w-xl"
      >
        {detailOrder && (
          <div className="space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-slate-800">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-100 break-words">
                  {detailOrder.customerName}
                </p>
                <p className="font-mono text-xs text-slate-400 mt-0.5">
                  {detailOrder.customerPhone}
                </p>
              </div>
              <span className="shrink-0">
                <OrderStatusBadge status={detailOrder.status} />
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-sm">
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Produk</p>
                <p className="text-slate-100 mt-0.5 break-words">
                  {detailProduct?.name ?? '-'}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Batch</p>
                <p className="text-teal-400 mt-0.5 break-words">
                  {detailBatch?.name ?? '-'}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Jumlah</p>
                <p className="font-mono tabular-nums text-slate-200 mt-0.5">
                  {detailOrder.quantity} unit
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Total Harga</p>
                <p className="font-mono tabular-nums font-semibold text-teal-400 mt-0.5">
                  {formatRupiah(detailOrder.totalPrice)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                  Produk {formatRupiah(detailOrder.quantity * detailOrder.unitPrice)} + Ongkir {formatRupiah(detailOrder.shippingFee)}
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-3 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400">Pengambilan / Pengiriman</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-medium ${
                    detailOrder.deliveryMethod === 'DELIVERY' && !detailOrder.freeShippingApplied
                      ? 'bg-teal-500/12 border-teal-500/30 text-teal-300'
                      : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                  }`}
                >
                  {detailOrder.deliveryMethod === 'DELIVERY' ? (
                    <>
                      <Truck className="w-3 h-3 shrink-0" />
                      {detailOrder.freeShippingApplied
                        ? `Dikirim · Gratis Ongkir (Pembelian > ${detailOrder.freeShippingMinQtySnapshot ?? 5})`
                        : `Dikirim (+${formatRupiah(detailOrder.shippingFee)})`}
                    </>
                  ) : (
                    <>
                      <Store className="w-3 h-3 shrink-0" />
                      Ambil di Toko (Gratis)
                    </>
                  )}
                </span>
              </div>
              {detailOrder.deliveryMethod === 'DELIVERY' && detailOrder.shippingAddress ? (
                <p className="text-slate-300 leading-relaxed break-words">
                  <span className="text-slate-500">Alamat kirim: </span>
                  {detailOrder.shippingAddress}
                </p>
              ) : (
                <p className="text-slate-400 leading-relaxed break-words">
                  <span className="text-slate-500">Lokasi ambil: </span>
                  {currentAdmin?.storeAddress?.trim() ||
                    'Alamat pengambilan akan diinformasikan oleh admin toko'}
                </p>
              )}
            </div>

            {detailOrder.payment && (
              <div className="rounded-lg bg-emerald-500/8 border border-emerald-500/25 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-slate-400 block">Pembayaran Nontunai</span>
                  <span className="text-emerald-200 font-medium break-words">
                    {formatPaymentSummary(
                      detailOrder.payment.method,
                      detailOrder.payment.provider
                    )}
                  </span>
                </div>
                {detailOrder.payment.referenceCode && (
                  <span className="font-mono text-slate-300 break-all">
                    {detailOrder.payment.referenceCode}
                  </span>
                )}
              </div>
            )}

            {detailOrder.notes && (
              <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3 text-xs text-slate-300 break-words">
                <span className="text-slate-500 block mb-1">Catatan Pembeli</span>
                {detailOrder.notes}
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold text-slate-400 mb-3">
                Log Riwayat Status
              </h3>
              <ul className="space-y-3">
                {[...detailOrder.statusLogs]
                  .sort(
                    (a, b) =>
                      new Date(b.createdAt).getTime() -
                      new Date(a.createdAt).getTime()
                  )
                  .map((log) => (
                    <li
                      key={log.id}
                      className="rounded-lg bg-[#0B1120] border border-slate-800/80 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <OrderStatusBadge status={log.status} />
                        <span className="font-mono tabular-nums text-[11px] text-slate-500 break-words">
                          {formatDateTimeID(log.createdAt)} · {log.changedBy}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed break-words">
                        {log.note}
                      </p>
                    </li>
                  ))}
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-800">
              <a
                href={`https://wa.me/${normalizePhoneForWhatsApp(detailOrder.customerPhone)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 py-1"
              >
                Hubungi via WhatsApp
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <Link
                to={`/cek-pesanan?code=${detailOrder.orderCode}`}
                className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto h-10 sm:h-auto px-3.5 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Buka Halaman Lacak
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
