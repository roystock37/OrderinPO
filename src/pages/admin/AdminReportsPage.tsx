import {
  Clock,
  Download,
  Package,
  Printer,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { OrderStatusBadge } from '../../components/StatusBadge';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useOrderin } from '../../context/OrderinContext';
import {
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  ORDER_STATUS_FLOW,
  slugify,
} from '../../lib/format';
import { formatPaymentSummary } from '../../lib/payment';
import type { OrderStatus } from '../../types';

type DatePreset = 'ALL' | '7D' | '30D' | 'THIS_MONTH' | 'CUSTOM';

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: 'ALL', label: 'Semua Waktu' },
  { id: '7D', label: '7 Hari' },
  { id: '30D', label: '30 Hari' },
  { id: 'THIS_MONTH', label: 'Bulan Ini' },
  { id: 'CUSTOM', label: 'Rentang Tanggal' },
];

function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AdminReportsPage() {
  const { currentAdmin } = useAdminAuth();
  const { orders, products, batches, notify } = useOrderin();

  const ownerEmail = (currentAdmin?.email ?? '').trim().toLowerCase();

  // Isolasi multi-tenant ketat per email admin/toko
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

  // Filter state
  const [datePreset, setDatePreset] = useState<DatePreset>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'SEMUA'>('SEMUA');
  const [productFilter, setProductFilter] = useState('SEMUA');
  const [batchFilter, setBatchFilter] = useState('SEMUA');

  const availableBatches = useMemo(() => {
    if (productFilter === 'SEMUA') return myBatches;
    return myBatches.filter((b) => b.productId === productFilter);
  }, [myBatches, productFilter]);

  const applyDatePreset = (preset: DatePreset) => {
    setDatePreset(preset);
    if (preset === 'ALL' || preset === 'CUSTOM') {
      if (preset === 'ALL') {
        setDateFrom('');
        setDateTo('');
      }
      return;
    }

    const now = new Date();
    const start = new Date(now);
    if (preset === '7D') {
      start.setDate(now.getDate() - 6);
    } else if (preset === '30D') {
      start.setDate(now.getDate() - 29);
    } else if (preset === 'THIS_MONTH') {
      start.setDate(1);
    }
    setDateFrom(toDateInputValue(start));
    setDateTo(toDateInputValue(now));
  };

  const resetFilters = () => {
    setDatePreset('ALL');
    setDateFrom('');
    setDateTo('');
    setStatusFilter('SEMUA');
    setProductFilter('SEMUA');
    setBatchFilter('SEMUA');
  };

  const hasActiveFilter =
    datePreset !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    statusFilter !== 'SEMUA' ||
    productFilter !== 'SEMUA' ||
    batchFilter !== 'SEMUA';

  const filteredOrders = useMemo(() => {
    const startMs = dateFrom
      ? new Date(`${dateFrom}T00:00:00`).getTime()
      : null;
    const endMs = dateTo
      ? new Date(`${dateTo}T23:59:59.999`).getTime()
      : null;

    return [...myOrders]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .filter((order) => {
        const createdMs = new Date(order.createdAt).getTime();
        if (startMs !== null && createdMs < startMs) return false;
        if (endMs !== null && createdMs > endMs) return false;
        if (statusFilter !== 'SEMUA' && order.status !== statusFilter) {
          return false;
        }
        if (productFilter !== 'SEMUA' && order.productId !== productFilter) {
          return false;
        }
        if (batchFilter !== 'SEMUA' && order.batchId !== batchFilter) {
          return false;
        }
        return true;
      });
  }, [myOrders, dateFrom, dateTo, statusFilter, productFilter, batchFilter]);

  const metrics = useMemo(() => {
    const confirmedOrders = filteredOrders.filter(
      (o) =>
        o.status === 'LUNAS' ||
        o.status === 'DIPRODUKSI' ||
        o.status === 'SELESAI'
    );
    const pendingOrders = filteredOrders.filter(
      (o) => o.status === 'MENUNGGU_BAYAR'
    );
    const cancelledOrders = filteredOrders.filter((o) => o.status === 'BATAL');
    const validOrders = filteredOrders.filter((o) => o.status !== 'BATAL');

    const confirmedRevenue = confirmedOrders.reduce(
      (sum, o) => sum + o.totalPrice,
      0
    );
    const pendingRevenue = pendingOrders.reduce(
      (sum, o) => sum + o.totalPrice,
      0
    );
    const unitsSold = validOrders.reduce((sum, o) => sum + o.quantity, 0);
    const averageOrderValue =
      confirmedOrders.length > 0
        ? Math.round(confirmedRevenue / confirmedOrders.length)
        : 0;

    return {
      totalOrders: filteredOrders.length,
      confirmedCount: confirmedOrders.length,
      pendingCount: pendingOrders.length,
      cancelledCount: cancelledOrders.length,
      confirmedRevenue,
      pendingRevenue,
      unitsSold,
      averageOrderValue,
    };
  }, [filteredOrders]);

  const productBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        productId: string;
        name: string;
        category: string;
        ordersCount: number;
        unitsSold: number;
        confirmedRevenue: number;
        pendingRevenue: number;
      }
    >();

    for (const order of filteredOrders) {
      if (order.status === 'BATAL') continue;
      const product = myProducts.find((p) => p.id === order.productId);
      const existing = map.get(order.productId) ?? {
        productId: order.productId,
        name: product?.name ?? 'Produk',
        category: product?.category ?? '-',
        ordersCount: 0,
        unitsSold: 0,
        confirmedRevenue: 0,
        pendingRevenue: 0,
      };
      existing.ordersCount += 1;
      existing.unitsSold += order.quantity;
      if (order.status === 'MENUNGGU_BAYAR') {
        existing.pendingRevenue += order.totalPrice;
      } else {
        existing.confirmedRevenue += order.totalPrice;
      }
      map.set(order.productId, existing);
    }

    return [...map.values()].sort(
      (a, b) =>
        b.confirmedRevenue - a.confirmedRevenue || b.unitsSold - a.unitsSold
    );
  }, [filteredOrders, myProducts]);

  const periodLabel = useMemo(() => {
    if (dateFrom && dateTo) {
      return `${formatDateID(`${dateFrom}T00:00:00`)} – ${formatDateID(`${dateTo}T00:00:00`)}`;
    }
    if (dateFrom) return `Mulai ${formatDateID(`${dateFrom}T00:00:00`)}`;
    if (dateTo) return `Hingga ${formatDateID(`${dateTo}T00:00:00`)}`;
    return 'Semua Waktu';
  }, [dateFrom, dateTo]);

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) {
      notify({
        type: 'warning',
        title: 'Tidak ada data untuk diekspor',
        description: 'Sesuaikan filter agar minimal terdapat 1 pesanan.',
      });
      return;
    }

    const headers = [
      'Kode PO',
      'Tanggal Pesan',
      'Nama Pembeli',
      'No WhatsApp',
      'Produk',
      'Batch',
      'Qty',
      'Harga Satuan (Rp)',
      'Biaya Pengiriman (Rp)',
      'Total Harga (Rp)',
      'Metode Pengiriman',
      'Alamat Pengiriman',
      'Status',
      'Metode Pembayaran',
      'Provider',
      'Kode Referensi',
      'Catatan',
    ];

    const rows = filteredOrders.map((order) => {
      const product = myProducts.find((p) => p.id === order.productId);
      const batch = myBatches.find((b) => b.id === order.batchId);
      return [
        order.orderCode,
        formatDateTimeID(order.createdAt),
        order.customerName,
        order.customerPhone,
        product?.name ?? '-',
        batch?.name ?? '-',
        order.quantity,
        order.unitPrice,
        order.shippingFee,
        order.totalPrice,
        order.deliveryMethod === 'DELIVERY'
          ? order.freeShippingApplied
            ? `Dikirim - Gratis Ongkir (Pembelian > ${order.freeShippingMinQtySnapshot ?? 5})`
            : 'Dikirim'
          : 'Ambil di Toko',
        order.deliveryMethod === 'DELIVERY' ? order.shippingAddress ?? '-' : '-',
        order.status,
        order.payment
          ? formatPaymentSummary(order.payment.method, order.payment.provider)
          : '-',
        order.payment?.provider ?? '-',
        order.payment?.referenceCode ?? '-',
        order.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const storeSlug = slugify(currentAdmin?.storeName ?? 'toko') || 'toko';
    const today = toDateInputValue(new Date());
    link.href = url;
    link.setAttribute('download', `laporan-orderinpo-${storeSlug}-${today}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    notify({
      type: 'success',
      title: 'Laporan CSV berhasil diunduh',
      description: `${filteredOrders.length} baris pesanan dari ${currentAdmin?.storeName}.`,
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const selectedProductName =
    productFilter === 'SEMUA'
      ? 'Semua Produk'
      : myProducts.find((p) => p.id === productFilter)?.name ?? 'Produk';
  const selectedBatchName =
    batchFilter === 'SEMUA'
      ? 'Semua Batch'
      : myBatches.find((b) => b.id === batchFilter)?.name ?? 'Batch';

  return (
    <AdminLayout
      title="Laporan Penjualan & Pesanan"
      breadcrumb="Laporan"
      action={
        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredOrders.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:border-teal-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            Cetak Laporan
          </button>
        </div>
      }
    >
      {/* Print-Only Header */}
      <div className="hidden print:block mb-5 pb-4 border-b border-slate-300">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              OrderinPO · Laporan Penjualan & Pesanan
            </p>
            <h1 className="text-xl font-bold text-slate-900 mt-1">
              {currentAdmin?.storeName}
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Periode: {periodLabel} · Status: {statusFilter} · Produk:{' '}
              {selectedProductName} · Batch: {selectedBatchName}
            </p>
          </div>
          <div className="text-right text-xs text-slate-600 shrink-0">
            <p>Dicetak pada</p>
            <p className="font-mono font-medium text-slate-800">
              {formatDateTimeID(new Date().toISOString())}
            </p>
            <p className="mt-1">{currentAdmin?.name}</p>
          </div>
        </div>
      </div>

      {/* Mobile Export / Print Actions */}
      <div className="grid grid-cols-2 gap-2.5 sm:hidden mb-4 print:hidden">
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredOrders.length === 0}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          Ekspor CSV
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 shrink-0" />
          Cetak Laporan
        </button>
      </div>

      {/* Filters Toolbar */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800 p-4 sm:p-5 mb-5 sm:mb-6 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="w-full lg:w-auto flex items-center gap-1.5 overflow-x-auto md:flex-wrap max-w-full pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {DATE_PRESETS.map((preset) => {
              const active = datePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyDatePreset(preset.id)}
                  className={`shrink-0 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-teal-500 border-teal-400 text-slate-950 font-semibold'
                      : 'bg-[#0B1120] border-slate-800 text-slate-300 hover:text-slate-100 hover:border-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label
              htmlFor="report-date-from"
              className="block text-[11px] font-medium text-slate-400 mb-1"
            >
              Dari Tanggal
            </label>
            <input
              id="report-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setDatePreset('CUSTOM');
              }}
              className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
            />
          </div>
          <div>
            <label
              htmlFor="report-date-to"
              className="block text-[11px] font-medium text-slate-400 mb-1"
            >
              Sampai Tanggal
            </label>
            <input
              id="report-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setDatePreset('CUSTOM');
              }}
              className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
            />
          </div>
          <div>
            <label
              htmlFor="report-status"
              className="block text-[11px] font-medium text-slate-400 mb-1"
            >
              Status Pesanan
            </label>
            <select
              id="report-status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as OrderStatus | 'SEMUA')
              }
              className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60 cursor-pointer"
            >
              <option value="SEMUA">Semua Status</option>
              {ORDER_STATUS_FLOW.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="report-product"
              className="block text-[11px] font-medium text-slate-400 mb-1"
            >
              Produk
            </label>
            <select
              id="report-product"
              value={productFilter}
              onChange={(e) => {
                setProductFilter(e.target.value);
                setBatchFilter('SEMUA');
              }}
              className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60 cursor-pointer"
            >
              <option value="SEMUA">Semua Produk</option>
              {myProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="report-batch"
              className="block text-[11px] font-medium text-slate-400 mb-1"
            >
              Batch PO
            </label>
            <select
              id="report-batch"
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60 cursor-pointer"
            >
              <option value="SEMUA">Semua Batch</option>
              {availableBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Summary Metrics Grid */}
      <section
        aria-label="Ringkasan metrik laporan"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 mb-5 sm:mb-6"
      >
        <div className="min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3 lg:p-5 print:bg-white print:border-slate-300">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <p className="text-xs lg:text-sm leading-snug font-medium text-slate-400 print:text-slate-600">
              Omzet Terkonfirmasi
            </p>
            <Wallet
              className="w-4 h-4 lg:w-5 lg:h-5 text-teal-400 shrink-0 mt-0.5 print:text-teal-700"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 lg:mt-2 font-mono tabular-nums text-base lg:text-2xl font-bold break-words text-teal-400 print:text-teal-800">
            {formatRupiah(metrics.confirmedRevenue)}
          </p>
          <p className="mt-1 text-[11px] lg:text-xs text-slate-500 print:text-slate-600">
            {metrics.confirmedCount} pesanan LUNAS–SELESAI
          </p>
        </div>

        <div className="min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3 lg:p-5 print:bg-white print:border-slate-300">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <p className="text-xs lg:text-sm leading-snug font-medium text-slate-400 print:text-slate-600">
              Unit Terjual
            </p>
            <Package
              className="w-4 h-4 lg:w-5 lg:h-5 text-emerald-400 shrink-0 mt-0.5 print:text-emerald-700"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 lg:mt-2 font-mono tabular-nums text-base lg:text-2xl font-bold break-words text-slate-50 print:text-slate-900">
            {metrics.unitsSold}
          </p>
          <p className="mt-1 text-[11px] lg:text-xs text-slate-500 print:text-slate-600">
            Pesanan aktif (non-BATAL)
          </p>
        </div>

        <div className="min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3 lg:p-5 print:bg-white print:border-slate-300">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <p className="text-xs lg:text-sm leading-snug font-medium text-slate-400 print:text-slate-600">
              Total Pesanan
            </p>
            <ShoppingBag
              className="w-4 h-4 lg:w-5 lg:h-5 text-slate-400 shrink-0 mt-0.5 print:text-slate-600"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 lg:mt-2 font-mono tabular-nums text-base lg:text-2xl font-bold break-words text-slate-50 print:text-slate-900">
            {metrics.totalOrders}
          </p>
          <p className="mt-1 text-[11px] lg:text-xs text-slate-500 print:text-slate-600">
            {metrics.pendingCount} menunggu · {metrics.cancelledCount} batal
          </p>
        </div>

        <div className="min-w-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3 lg:p-5 print:bg-white print:border-slate-300">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <p className="text-xs lg:text-sm leading-snug font-medium text-slate-400 print:text-slate-600">
              Rata-rata Nilai Pesanan
            </p>
            <TrendingUp
              className="w-4 h-4 lg:w-5 lg:h-5 text-emerald-400 shrink-0 mt-0.5 print:text-emerald-700"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 lg:mt-2 font-mono tabular-nums text-base lg:text-2xl font-bold break-words text-emerald-400 print:text-emerald-800">
            {formatRupiah(metrics.averageOrderValue)}
          </p>
          <p className="mt-1 text-[11px] lg:text-xs text-slate-500 print:text-slate-600">
            Dari transaksi terkonfirmasi
          </p>
        </div>
      </section>

      {metrics.pendingRevenue > 0 && (
        <div className="rounded-xl bg-amber-500/8 border border-amber-500/25 px-4 py-3 mb-5 sm:mb-6 flex flex-wrap items-center justify-between gap-2 text-xs print:bg-amber-50 print:border-amber-300 print:text-amber-900">
          <span className="inline-flex items-center gap-2 text-amber-200 print:text-amber-900">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              Potensi omzet dari <strong>{metrics.pendingCount}</strong> pesanan berstatus MENUNGGU_BAYAR
            </span>
          </span>
          <span className="font-mono tabular-nums font-semibold text-amber-300 print:text-amber-900">
            {formatRupiah(metrics.pendingRevenue)}
          </span>
        </div>
      )}

      {/* Product Breakdown Section */}
      {productBreakdown.length > 0 && (
        <section className="w-full rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden mb-5 sm:mb-6 print:bg-white print:border-slate-300 print:break-inside-avoid">
          <div className="p-4 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2 print:border-slate-300">
            <h2 className="text-sm sm:text-base font-semibold text-slate-100 print:text-slate-900">
              Rekap Penjualan per Produk
            </h2>
            <span className="text-xs text-slate-400 print:text-slate-600 shrink-0">
              {productBreakdown.length} produk
            </span>
          </div>

          {/* Mobile Breakdown Cards */}
          <div className="block md:hidden print:hidden p-3.5 sm:p-4 space-y-3">
            {productBreakdown.map((item) => {
              const share =
                metrics.confirmedRevenue > 0
                  ? Math.round(
                      (item.confirmedRevenue / metrics.confirmedRevenue) * 100
                    )
                  : 0;
              return (
                <article
                  key={item.productId}
                  className="rounded-lg bg-[#0B1120] border border-slate-800/90 p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-100 truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {item.category} · {item.ordersCount} pesanan ·{' '}
                        {item.unitsSold} unit
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                      {share}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-400"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-400">Omzet Terkonfirmasi</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-400">
                      {formatRupiah(item.confirmedRevenue)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop & Print Breakdown Table */}
          <div className="hidden md:block print:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 print:border-slate-300 print:text-slate-700">
                  <th className="py-3 px-6 whitespace-nowrap">Produk</th>
                  <th className="py-3 px-4 whitespace-nowrap">Kategori</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Pesanan</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Unit</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Menunggu Bayar</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Omzet Terkonfirmasi</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm print:divide-slate-200">
                {productBreakdown.map((item) => {
                  const share =
                    metrics.confirmedRevenue > 0
                      ? Math.round(
                          (item.confirmedRevenue / metrics.confirmedRevenue) * 100
                        )
                      : 0;
                  return (
                    <tr key={item.productId} className="hover:bg-slate-800/30 print:hover:bg-transparent">
                      <td className="py-3 px-6 font-medium text-slate-100 print:text-slate-900">
                        {item.name}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-400 print:text-slate-600 whitespace-nowrap">
                        {item.category}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200 print:text-slate-800 whitespace-nowrap">
                        {item.ordersCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200 print:text-slate-800 whitespace-nowrap">
                        {item.unitsSold}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-300 print:text-amber-800 whitespace-nowrap">
                        {formatRupiah(item.pendingRevenue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-400 print:text-emerald-800 whitespace-nowrap">
                        {formatRupiah(item.confirmedRevenue)}
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-400 print:text-slate-700 whitespace-nowrap">
                        {share}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Filtered Orders Detail Section */}
      <section className="w-full rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden print:bg-white print:border-slate-300">
        <div className="p-4 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2 print:border-slate-300">
          <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate print:text-slate-900">
            Rincian Pesanan ({filteredOrders.length})
          </h2>
          <span className="text-xs text-slate-400 shrink-0 print:text-slate-600">
            {periodLabel}
          </span>
        </div>

        {myOrders.length === 0 ? (
          <div className="py-12 sm:py-16 px-4 sm:px-6 text-center">
            <p className="text-sm font-medium text-slate-200 print:text-slate-900">
              Belum ada data pesanan untuk {currentAdmin?.storeName}
            </p>
            <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto print:text-slate-600">
              Laporan penjualan akan terisi otomatis begitu pembeli mulai melakukan pre-order produk toko Anda.
            </p>
            <Link
              to="/admin/products"
              className="mt-4 inline-flex items-center px-4 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors print:hidden"
            >
              Kelola Produk & Batch
            </Link>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-12 sm:py-16 px-4 sm:px-6 text-center">
            <p className="text-sm font-medium text-slate-200 print:text-slate-900">
              Tidak ada pesanan yang cocok dengan filter
            </p>
            <p className="text-xs text-slate-500 mt-1.5 print:text-slate-600">
              Ubah rentang tanggal, status, produk, atau batch untuk melihat data lainnya.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer print:hidden"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Order Cards */}
            <div className="block md:hidden print:hidden p-3.5 sm:p-4 space-y-3">
              {filteredOrders.map((order) => {
                const product = myProducts.find((p) => p.id === order.productId);
                const batch = myBatches.find((b) => b.id === order.batchId);
                return (
                  <article
                    key={order.id}
                    className="rounded-lg bg-[#0B1120] border border-slate-800/90 p-3.5 space-y-2 overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="font-mono text-xs font-semibold text-teal-400 truncate">
                        {order.orderCode}
                      </span>
                      <span className="shrink-0">
                        <OrderStatusBadge status={order.status} />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-100 truncate">
                        {order.customerName}
                      </p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {product?.name ?? 'Produk'}
                        {batch?.name ? ` · ${batch.name}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatDateID(order.createdAt)}
                        {' · '}
                        <span
                          className={
                            order.deliveryMethod === 'DELIVERY' && !order.freeShippingApplied
                              ? 'text-teal-300'
                              : 'text-emerald-300'
                          }
                        >
                          {order.deliveryMethod === 'DELIVERY'
                            ? order.freeShippingApplied
                              ? `Gratis Ongkir (Pembelian > ${order.freeShippingMinQtySnapshot ?? 5})`
                              : `Dikirim (+${formatRupiah(order.shippingFee)})`
                            : 'Ambil di Toko'}
                        </span>
                        {order.payment ? ` · ${order.payment.provider}` : ''}
                      </p>
                      {order.deliveryMethod === 'DELIVERY' && order.shippingAddress && (
                        <p className="text-[11px] text-slate-400 mt-1 break-words">
                          Alamat: {order.shippingAddress}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                      <span className="font-mono tabular-nums text-slate-400">
                        {order.quantity} × {formatRupiah(order.unitPrice)}
                      </span>
                      <span className="font-mono tabular-nums text-sm font-semibold text-emerald-400 whitespace-nowrap">
                        {formatRupiah(order.totalPrice)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop & Print Orders Table */}
            <div className="hidden md:block print:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 print:border-slate-300 print:text-slate-700">
                    <th className="py-3.5 px-5 whitespace-nowrap">Tanggal</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Kode PO</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Pembeli</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Produk / Batch</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Qty</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Total</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Pembayaran</th>
                    <th className="py-3.5 px-5 whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm print:divide-slate-200">
                  {filteredOrders.map((order) => {
                    const product = myProducts.find(
                      (p) => p.id === order.productId
                    );
                    const batch = myBatches.find((b) => b.id === order.batchId);
                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-slate-800/30 print:hover:bg-transparent print:break-inside-avoid"
                      >
                        <td className="py-3 px-5 text-xs text-slate-400 print:text-slate-600 whitespace-nowrap">
                          {formatDateID(order.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-medium text-teal-400 print:text-teal-800 whitespace-nowrap">
                          {order.orderCode}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="text-slate-100 print:text-slate-900 font-medium text-sm">
                            {order.customerName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 print:text-slate-600">
                            {order.customerPhone}
                          </p>
                        </td>
                        <td className="py-3 px-4 max-w-[240px]">
                          <p className="text-slate-200 print:text-slate-900 truncate text-sm">
                            {product?.name ?? 'Produk'}
                          </p>
                          <p className="text-xs text-slate-500 print:text-slate-600 truncate">
                            {batch?.name ?? '-'} ·{' '}
                            {order.deliveryMethod === 'DELIVERY'
                              ? order.freeShippingApplied
                                ? `Gratis Ongkir (> ${order.freeShippingMinQtySnapshot ?? 5})`
                                : `Dikirim (+${formatRupiah(order.shippingFee)})`
                              : 'Ambil di Toko'}
                          </p>
                          {order.deliveryMethod === 'DELIVERY' && order.shippingAddress && (
                            <p className="text-[11px] text-slate-400 print:text-slate-600 truncate">
                              {order.shippingAddress}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200 print:text-slate-800 whitespace-nowrap">
                          {order.quantity}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-400 print:text-emerald-800 whitespace-nowrap">
                          {formatRupiah(order.totalPrice)}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-300 print:text-slate-700 whitespace-nowrap">
                          {order.payment ? order.payment.provider : '-'}
                        </td>
                        <td className="py-3 px-5 whitespace-nowrap">
                          <span className="print:hidden">
                            <OrderStatusBadge status={order.status} />
                          </span>
                          <span className="hidden print:inline font-mono text-[11px] font-semibold text-slate-800">
                            {order.status}
                          </span>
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
    </AdminLayout>
  );
}
