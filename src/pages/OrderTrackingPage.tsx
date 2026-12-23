import { Check, Clock, Copy, ExternalLink, Search, Store, Truck } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CashlessPaymentPanel } from '../components/CashlessPaymentPanel';
import { ProductImage } from '../components/ProductImage';
import { PublicLayout } from '../components/PublicLayout';
import { OrderStatusBadge } from '../components/StatusBadge';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useOrderin } from '../context/OrderinContext';
import {
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  ORDER_STATUS_META,
} from '../lib/format';
import { formatPaymentSummary } from '../lib/payment';

export function OrderTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { getAdminByEmail, getAdminById } = useAdminAuth();
  const { getOrderByCode, getProductById, getBatchById, orders, notify } =
    useOrderin();

  const initialCode = searchParams.get('code') ?? '';
  const [inputCode, setInputCode] = useState(initialCode);
  const [searchedCode, setSearchedCode] = useState(initialCode);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const paramCode = searchParams.get('code') ?? '';
    if (paramCode) {
      setInputCode(paramCode);
      setSearchedCode(paramCode);
    }
  }, [searchParams]);

  const foundOrder = searchedCode ? getOrderByCode(searchedCode) : undefined;
  const product = foundOrder ? getProductById(foundOrder.productId) : undefined;
  const batch = foundOrder ? getBatchById(foundOrder.batchId) : undefined;
  const storeAdmin = foundOrder
    ? getAdminByEmail(foundOrder.ownerEmail) ?? getAdminById(foundOrder.ownerId)
    : undefined;
  const rawMapsUrl = storeAdmin?.storeMapsUrl?.trim() ?? '';
  const safeStoreMapsUrl = /^https?:\/\//i.test(rawMapsUrl) ? rawMapsUrl : undefined;
  const storePickupHours = storeAdmin?.pickupHours?.trim() || undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputCode.trim().toUpperCase();
    setSearchedCode(cleaned);
    if (cleaned) {
      setSearchParams({ code: cleaned });
    } else {
      setSearchParams({});
    }
  };

  const handlePickExample = (code: string) => {
    setInputCode(code);
    setSearchedCode(code);
    setSearchParams({ code });
  };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback
    }
    setCopied(true);
    notify({ type: 'info', title: 'Kode pesanan disalin', description: code });
    window.setTimeout(() => setCopied(false), 1800);
  };

  const quickExamples = orders.slice(0, 4).map((o) => o.orderCode);

  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-slate-50">
            Cek Status Pesanan
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-400 leading-relaxed">
            Masukkan Kode Pesanan yang Anda terima saat checkout untuk melihat rincian order dan riwayat perubahan status terbaru.
          </p>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSubmit} className="mt-8 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="Contoh: PO-2026-002"
              aria-label="Masukkan kode pesanan"
              className="w-full h-12 pl-10 pr-4 rounded-lg bg-[#0F172A] border border-slate-700 font-mono text-sm text-slate-100 placeholder:font-sans placeholder:text-slate-500 uppercase focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
            />
          </div>
          <button
            type="submit"
            className="h-12 px-6 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cari Pesanan
          </button>
        </form>

        {/* Quick Examples */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>Coba kode:</span>
          {quickExamples.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => handlePickExample(code)}
              className="font-mono px-2.5 py-1 rounded bg-[#0F172A] border border-slate-800 text-slate-300 hover:border-teal-500/50 hover:text-teal-300 transition-colors cursor-pointer"
            >
              {code}
            </button>
          ))}
        </div>

        {/* Results Area */}
        <div className="mt-10">
          {!searchedCode ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0F172A]/40 p-10 text-center">
              <p className="text-sm font-medium text-slate-300">
                Belum ada kode pesanan yang dicari
              </p>
              <p className="text-xs text-slate-500 mt-1.5">
                Pilih salah satu contoh kode di atas atau ketik kode pesanan Anda sendiri.
              </p>
            </div>
          ) : !foundOrder ? (
            <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-10 text-center">
              <p className="text-base font-semibold text-slate-100">
                Pesanan <span className="font-mono text-rose-300">{searchedCode}</span> tidak ditemukan
              </p>
              <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
                Pastikan format kode pesanan sudah benar (misalnya PO-2026-001) dan sesuai dengan bukti pemesanan Anda.
              </p>
              <Link
                to="/"
                className="mt-5 inline-flex items-center px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                Kembali ke Katalog
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Order Summary Card */}
              <div className="rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden">
                <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-400">Kode Pesanan</p>
                    <div className="flex items-center gap-2.5 mt-1">
                      <h2 className="font-mono text-2xl font-bold text-slate-50">
                        {foundOrder.orderCode}
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleCopy(foundOrder.orderCode)}
                        aria-label="Salin kode pesanan"
                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        {copied ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col sm:items-end gap-1.5">
                    <OrderStatusBadge status={foundOrder.status} />
                    <p className="text-xs text-slate-400">
                      {ORDER_STATUS_META[foundOrder.status].shortDesc}
                    </p>
                  </div>
                </div>

                <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  {product && (
                    <div className="md:col-span-5 flex gap-4">
                      <div className="w-24 h-20 rounded-lg overflow-hidden shrink-0 bg-slate-900 border border-slate-800">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          category={product.category}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-slate-400">{product.category}</p>
                        <p className="text-sm font-semibold text-slate-100 leading-snug mt-0.5">
                          {product.name}
                        </p>
                        {batch && (
                          <p className="text-xs text-teal-400 mt-1">{batch.name}</p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="md:col-span-7 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Pembeli</p>
                      <p className="text-slate-100 font-medium mt-0.5">
                        {foundOrder.customerName}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">WhatsApp</p>
                      <p className="font-mono text-slate-200 mt-0.5">
                        {foundOrder.customerPhone}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Jumlah & Harga</p>
                      <p className="font-mono tabular-nums text-slate-200 mt-0.5">
                        {foundOrder.quantity} × {formatRupiah(foundOrder.unitPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Total Harga</p>
                      <p className="font-mono tabular-nums font-semibold text-teal-400 mt-0.5">
                        {formatRupiah(foundOrder.totalPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Tanggal Pesan</p>
                      <p className="text-slate-300 mt-0.5">
                        {formatDateID(foundOrder.createdAt)}
                      </p>
                    </div>
                    {batch && (
                      <div>
                        <p className="text-xs text-slate-500">Estimasi Siap</p>
                        <p className="text-slate-300 mt-0.5">
                          {formatDateID(batch.estimatedReadyAt)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-6 py-4 bg-[#0B1120]/70 border-t border-slate-800 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-400">Metode Pengambilan / Pengiriman</span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-medium ${
                        foundOrder.deliveryMethod === 'DELIVERY' &&
                        !foundOrder.freeShippingApplied
                          ? 'bg-teal-500/12 border-teal-500/30 text-teal-300'
                          : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                      }`}
                    >
                      {foundOrder.deliveryMethod === 'DELIVERY' ? (
                        <>
                          <Truck className="w-3.5 h-3.5 shrink-0" />
                          {foundOrder.freeShippingApplied
                            ? `Dikirim · Gratis Ongkir (Pembelian > ${foundOrder.freeShippingMinQtySnapshot ?? 5})`
                            : `Dikirim (+${formatRupiah(foundOrder.shippingFee)})`}
                        </>
                      ) : (
                        <>
                          <Store className="w-3.5 h-3.5 shrink-0" />
                          Ambil di Toko (Gratis)
                        </>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-800/80 text-slate-400">
                    <p>
                      Subtotal produk:{' '}
                      <span className="font-mono tabular-nums text-slate-200">
                        {formatRupiah(foundOrder.quantity * foundOrder.unitPrice)}
                      </span>
                    </p>
                    <p className="sm:text-right">
                      Biaya pengiriman:{' '}
                      <span className="font-mono tabular-nums text-slate-200">
                        {formatRupiah(foundOrder.shippingFee)}
                      </span>
                    </p>
                  </div>

                  {foundOrder.deliveryMethod === 'DELIVERY' && foundOrder.shippingAddress ? (
                    <p className="text-slate-400 break-words">
                      <span className="text-slate-500 mr-1.5">Alamat pengiriman:</span>
                      <span className="text-slate-200">{foundOrder.shippingAddress}</span>
                    </p>
                  ) : (
                    <div className="space-y-1 text-slate-400 break-words">
                      <p>
                        <span className="text-slate-500 mr-1.5">Lokasi pengambilan:</span>
                        <span className="text-slate-200">
                          {storeAdmin?.storeAddress?.trim() ||
                            'Alamat pengambilan akan diinformasikan oleh admin toko'}
                        </span>
                      </p>
                      {storePickupHours && (
                        <p className="inline-flex items-center gap-1.5 text-slate-300">
                          <Clock className="w-3.5 h-3.5 text-teal-400/80 shrink-0" />
                          <span>Jam ambil: {storePickupHours}</span>
                        </p>
                      )}
                      {safeStoreMapsUrl && (
                        <div>
                          <a
                            href={safeStoreMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 font-medium transition-colors"
                          >
                            Buka di Google Maps
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {foundOrder.notes && (
                  <div className="px-6 py-4 bg-slate-900/50 border-t border-slate-800 text-xs text-slate-300">
                    <span className="text-slate-500 mr-2">Catatan pembeli:</span>
                    {foundOrder.notes}
                  </div>
                )}

                {foundOrder.payment && (
                  <div className="px-6 py-3.5 bg-emerald-500/5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-400">
                      Metode Pembayaran:{' '}
                      <strong className="text-emerald-300 font-medium">
                        {formatPaymentSummary(
                          foundOrder.payment.method,
                          foundOrder.payment.provider
                        )}
                      </strong>
                    </span>
                    {foundOrder.payment.referenceCode && (
                      <span className="font-mono text-slate-400">
                        Ref: {foundOrder.payment.referenceCode}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Cashless Payment Option for Unpaid Orders */}
              {foundOrder.status === 'MENUNGGU_BAYAR' && (
                <div className="rounded-xl bg-[#0F172A] border border-teal-500/30 p-4 sm:p-6">
                  <CashlessPaymentPanel
                    order={foundOrder}
                    storeName={storeAdmin?.storeName}
                    paymentMethods={storeAdmin?.paymentMethods ?? []}
                  />
                </div>
              )}

              {/* Status Timeline */}
              <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-6">
                <h3 className="text-base font-semibold text-slate-100 mb-6">
                  Riwayat Perubahan Status
                </h3>

                <ol className="relative space-y-6 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-slate-800">
                  {[...foundOrder.statusLogs]
                    .sort(
                      (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                    )
                    .map((log, index) => {
                      const isLatest = index === 0;
                      return (
                        <li key={log.id} className="relative pl-8">
                          <span
                            className={`absolute left-0 top-1.5 w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center ${
                              isLatest
                                ? log.status === 'BATAL'
                                  ? 'border-rose-400 bg-rose-500/20'
                                  : 'border-teal-400 bg-teal-500/20'
                                : 'border-slate-700 bg-[#0F172A]'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isLatest
                                  ? log.status === 'BATAL'
                                    ? 'bg-rose-400'
                                    : 'bg-teal-400'
                                  : 'bg-slate-600'
                              }`}
                            />
                          </span>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <OrderStatusBadge status={log.status} />
                              <span className="text-xs text-slate-500">
                                oleh {log.changedBy}
                              </span>
                            </div>
                            <time className="font-mono tabular-nums text-xs text-slate-400">
                              {formatDateTimeID(log.createdAt)}
                            </time>
                          </div>
                          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                            {log.note}
                          </p>
                        </li>
                      );
                    })}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
