import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  Minus,
  Plus,
  Store,
  Truck,
  Wallet,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Modal } from '../components/Modal';
import { ProductImage } from '../components/ProductImage';
import { PublicLayout } from '../components/PublicLayout';
import { BatchStatusBadge, OrderStatusBadge } from '../components/StatusBadge';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useOrderin } from '../context/OrderinContext';
import { DELIVERY_FEE_AMOUNT } from '../lib/config';
import { formatDateID, formatRupiah } from '../lib/format';
import type { DeliveryMethod } from '../types';

interface FormErrors {
  customerName?: string;
  customerPhone?: string;
  quantity?: string;
  shippingAddress?: string;
}

export function CheckoutPage() {
  const { batchId } = useParams<{ batchId: string }>();
  const navigate = useNavigate();
  const { getAdminByEmail, getAdminById } = useAdminAuth();
  const { getBatchById, getProductById, getOrderByCode, createOrder, notify } = useOrderin();

  const batch = batchId ? getBatchById(batchId) : undefined;
  const product = batch ? getProductById(batch.productId) : undefined;
  const storeAdmin = batch
    ? getAdminByEmail(batch.ownerEmail) ?? getAdminById(batch.ownerId)
    : undefined;
  const storeName = storeAdmin?.storeName ?? product?.brandName ?? '';
  const storePaymentMethods = storeAdmin?.paymentMethods ?? [];
  const storeShippingFee = storeAdmin?.shippingFee ?? DELIVERY_FEE_AMOUNT;
  const freeShippingMinQty = storeAdmin?.freeShippingMinQty ?? 5;
  const isFreeShippingActive = storeAdmin?.isFreeShippingActive ?? true;
  const rawMapsUrl = storeAdmin?.storeMapsUrl?.trim() ?? '';
  const safeStoreMapsUrl = /^https?:\/\//i.test(rawMapsUrl) ? rawMapsUrl : undefined;
  const storePickupHours = storeAdmin?.pickupHours?.trim() || undefined;

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('PICKUP');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrderCode, setCreatedOrderCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const createdOrder = createdOrderCode
    ? getOrderByCode(createdOrderCode) ?? null
    : null;

  const subtotal = useMemo(
    () => (product ? product.price * Math.max(1, quantity) : 0),
    [product, quantity]
  );
  const qualifiesForFreeShipping =
    isFreeShippingActive && quantity > freeShippingMinQty;
  const remainingQtyForFreeShipping = Math.max(
    0,
    freeShippingMinQty + 1 - quantity
  );
  const shippingFee =
    deliveryMethod === 'PICKUP'
      ? 0
      : qualifiesForFreeShipping
        ? 0
        : storeShippingFee;
  const totalPrice = subtotal + shippingFee;

  if (!batch || !product) {
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
          <h1 className="text-2xl font-semibold text-slate-100">
            Batch Pre-Order tidak ditemukan
          </h1>
          <p className="text-sm text-slate-400 mt-2">
            Tautan batch mungkin sudah tidak aktif atau salah alamat. Silakan pilih produk lain dari katalog.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const filled = batch.quotaTotal - batch.quotaRemaining;
  const fillPercent = Math.min(
    100,
    Math.round((filled / Math.max(1, batch.quotaTotal)) * 100)
  );
  const canOrder = batch.status === 'BUKA' && batch.quotaRemaining > 0;

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};
    if (customerName.trim().length < 2) {
      nextErrors.customerName = 'Nama pembeli minimal 2 karakter.';
    }
    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (cleanPhone.length < 9 || cleanPhone.length > 15) {
      nextErrors.customerPhone =
        'Masukkan nomor WhatsApp yang valid (9–15 digit, mis. 081234567890).';
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      nextErrors.quantity = 'Jumlah pesan minimal 1 unit.';
    } else if (quantity > batch.quotaRemaining) {
      nextErrors.quantity = `Maksimal ${batch.quotaRemaining} unit sesuai sisa kuota batch.`;
    }
    if (deliveryMethod === 'DELIVERY' && shippingAddress.trim().length < 5) {
      nextErrors.shippingAddress =
        'Alamat lengkap pengiriman wajib diisi (minimal 5 karakter).';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    const result = createOrder({
      batchId: batch.id,
      customerName,
      customerPhone,
      quantity,
      deliveryMethod,
      shippingAddress: deliveryMethod === 'DELIVERY' ? shippingAddress : undefined,
      shippingSettings: {
        shippingFee: storeShippingFee,
        freeShippingMinQty,
        isFreeShippingActive,
      },
      notes,
    });

    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }

    setCreatedOrderCode(result.order.orderCode);
    setCustomerName('');
    setCustomerPhone('');
    setQuantity(1);
    setDeliveryMethod('PICKUP');
    setShippingAddress('');
    setNotes('');
  };

  const handleCopyText = async (
    value: string,
    key: string,
    title: string,
    description?: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    notify({
      type: 'info',
      title,
      description: description ?? value,
    });
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-100 transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Katalog PO
        </Link>

        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            Checkout Pre-Order
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Lengkapi data pemesan untuk mengunci kuota di {batch.name}.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Product & Batch Summary */}
          <div className="lg:col-span-5 rounded-xl overflow-hidden bg-[#0F172A] border border-slate-800/90">
            <div className="aspect-[4/3] w-full overflow-hidden bg-slate-900">
              <ProductImage
                src={product.imageUrl}
                alt={product.name}
                category={product.category}
                className="w-full h-full"
              />
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  {product.category}
                  <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                  <span className="text-teal-400 font-medium">{storeName}</span>
                </p>
                <BatchStatusBadge status={batch.status} />
              </div>

              <h2 className="mt-2.5 text-xl font-semibold text-slate-50">
                {product.name}
              </h2>
              <p className="mt-1 text-sm text-teal-400 font-medium">
                {batch.name}
                <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                <span className="text-slate-400 font-normal">{product.unitLabel}</span>
              </p>

              <p className="mt-4 text-sm text-slate-400 leading-relaxed">
                {product.description}
              </p>

              <div className="mt-5 pt-5 border-t border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Harga satuan</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-100">
                    {formatRupiah(product.price)}
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-300 font-medium">
                      Sisa kuota: {batch.quotaRemaining} / {batch.quotaTotal}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {fillPercent}% terisi
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        batch.quotaRemaining === 0
                          ? 'bg-slate-500'
                          : batch.quotaRemaining <= Math.ceil(batch.quotaTotal * 0.25)
                            ? 'bg-amber-400'
                            : 'bg-teal-400'
                      }`}
                      style={{ width: `${fillPercent}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3">
                    <p className="text-slate-500 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Tutup PO
                    </p>
                    <p className="mt-1 font-medium text-slate-200">
                      {formatDateID(batch.closeAt)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3">
                    <p className="text-slate-500 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Estimasi Siap
                    </p>
                    <p className="mt-1 font-medium text-slate-200">
                      {formatDateID(batch.estimatedReadyAt)}
                    </p>
                  </div>
                </div>

                {batch.notes && (
                  <p className="text-xs text-slate-400 pt-1 leading-relaxed">
                    Catatan batch: {batch.notes}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Order Form */}
          <div className="lg:col-span-7 rounded-xl bg-[#0F172A] border border-slate-800/90 p-6 sm:p-8">
            {!canOrder && !createdOrder ? (
              <div className="py-10 text-center">
                <h3 className="text-lg font-semibold text-slate-100">
                  Batch ini sudah tidak menerima pesanan baru
                </h3>
                <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
                  Kuota telah habis atau status batch telah ditutup oleh admin. Silakan pilih produk lain yang masih berstatus BUKA.
                </p>
                <Link
                  to="/"
                  className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors"
                >
                  Lihat Batch Aktif
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div>
                  <h3 className="text-lg font-semibold text-slate-100">
                    Data Pemesan
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Informasi ini dipakai admin untuk konfirmasi pembayaran dan jadwal pengiriman.
                  </p>
                </div>

                {submitError && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                    {submitError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="customerName"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Nama Pembeli <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="customerName"
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (errors.customerName) setErrors((p) => ({ ...p, customerName: undefined }));
                    }}
                    placeholder="Contoh: Rina Wijaya"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                  />
                  {errors.customerName && (
                    <p className="mt-1.5 text-xs text-rose-400">{errors.customerName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="customerPhone"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Nomor WhatsApp <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="customerPhone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      if (errors.customerPhone) setErrors((p) => ({ ...p, customerPhone: undefined }));
                    }}
                    placeholder="Contoh: 081234567890"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm font-mono text-slate-100 placeholder:font-sans placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400"
                  />
                  {errors.customerPhone && (
                    <p className="mt-1.5 text-xs text-rose-400">{errors.customerPhone}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="quantity"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Jumlah Pesan <span className="text-rose-400">*</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center rounded-lg border border-slate-700 bg-[#0B1120] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                        aria-label="Kurangi jumlah"
                        className="h-11 w-11 flex items-center justify-center text-slate-300 hover:bg-slate-800 disabled:text-slate-600 disabled:hover:bg-transparent transition-colors cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        id="quantity"
                        type="number"
                        min={1}
                        max={batch.quotaRemaining}
                        value={quantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setQuantity(Number.isNaN(val) ? 1 : Math.min(batch.quotaRemaining, Math.max(1, val)));
                          if (errors.quantity) setErrors((p) => ({ ...p, quantity: undefined }));
                        }}
                        className="w-16 h-11 text-center font-mono tabular-nums text-sm font-semibold bg-transparent text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((q) => Math.min(batch.quotaRemaining, q + 1))
                        }
                        disabled={quantity >= batch.quotaRemaining}
                        aria-label="Tambah jumlah"
                        className="h-11 w-11 flex items-center justify-center text-slate-300 hover:bg-slate-800 disabled:text-slate-600 disabled:hover:bg-transparent transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <span className="text-xs text-slate-400">
                      Tersedia {batch.quotaRemaining} unit
                    </span>
                  </div>
                  {errors.quantity && (
                    <p className="mt-1.5 text-xs text-rose-400">{errors.quantity}</p>
                  )}
                </div>

                {/* Metode Pengambilan / Pengiriman */}
                <fieldset className="space-y-3">
                  <legend className="block text-sm font-medium text-slate-200">
                    Metode Pengambilan / Pengiriman <span className="text-rose-400">*</span>
                  </legend>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`relative flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors min-w-0 ${
                        deliveryMethod === 'PICKUP'
                          ? 'bg-teal-500/10 border-teal-400/80'
                          : 'bg-[#0B1120] border-slate-700/80 hover:border-slate-600'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value="PICKUP"
                        checked={deliveryMethod === 'PICKUP'}
                        onChange={() => {
                          setDeliveryMethod('PICKUP');
                          setErrors((p) => ({ ...p, shippingAddress: undefined }));
                        }}
                        className="sr-only"
                      />
                      <span
                        className={`mt-0.5 w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                          deliveryMethod === 'PICKUP'
                            ? 'bg-teal-400/20 border-teal-400/40 text-teal-300'
                            : 'bg-slate-800/80 border-slate-700 text-slate-400'
                        }`}
                      >
                        <Store className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-100 leading-snug">
                            Ambil di Toko
                          </span>
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                              deliveryMethod === 'PICKUP'
                                ? 'border-teal-400'
                                : 'border-slate-600'
                            }`}
                          >
                            {deliveryMethod === 'PICKUP' && (
                              <span className="w-2 h-2 rounded-full bg-teal-400" />
                            )}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-emerald-400 mt-1">
                          Gratis (Rp0)
                        </p>
                      </div>
                    </label>

                    <label
                      className={`relative flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors min-w-0 ${
                        deliveryMethod === 'DELIVERY'
                          ? 'bg-teal-500/10 border-teal-400/80'
                          : 'bg-[#0B1120] border-slate-700/80 hover:border-slate-600'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value="DELIVERY"
                        checked={deliveryMethod === 'DELIVERY'}
                        onChange={() => setDeliveryMethod('DELIVERY')}
                        className="sr-only"
                      />
                      <span
                        className={`mt-0.5 w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                          deliveryMethod === 'DELIVERY'
                            ? 'bg-teal-400/20 border-teal-400/40 text-teal-300'
                            : 'bg-slate-800/80 border-slate-700 text-slate-400'
                        }`}
                      >
                        <Truck className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-100 leading-snug">
                            Dikirim ke Alamat
                          </span>
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                              deliveryMethod === 'DELIVERY'
                                ? 'border-teal-400'
                                : 'border-slate-600'
                            }`}
                          >
                            {deliveryMethod === 'DELIVERY' && (
                              <span className="w-2 h-2 rounded-full bg-teal-400" />
                            )}
                          </span>
                        </div>
                        {qualifiesForFreeShipping ? (
                          <div className="mt-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {storeShippingFee > 0 && (
                                <span className="font-mono text-[11px] text-slate-500 line-through">
                                  {formatRupiah(storeShippingFee)}
                                </span>
                              )}
                              <span className="font-mono text-xs font-semibold text-emerald-400">
                                Rp 0
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-semibold text-emerald-300 whitespace-nowrap">
                                Gratis Ongkir
                              </span>
                            </div>
                            <p className="text-[11px] text-emerald-400/90">
                              Promo pembelian &gt; {freeShippingMinQty} item aktif!
                            </p>
                          </div>
                        ) : (
                          <div className="mt-1 space-y-0.5">
                            <p className="text-xs font-medium text-teal-300 font-mono">
                              +{formatRupiah(storeShippingFee)}
                            </p>
                            {isFreeShippingActive && (
                              <p className="text-[11px] text-amber-300/90 leading-snug">
                                Tambah {remainingQtyForFreeShipping} item lagi untuk Gratis Ongkir!
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </label>
                  </div>

                  {deliveryMethod === 'PICKUP' ? (
                    <div className="rounded-xl bg-[#0B1120] border border-slate-800 p-3.5 flex items-start gap-2.5 text-xs">
                      <MapPin className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold text-slate-200">
                          Lokasi pengambilan · {storeName}
                        </p>
                        <p className="text-slate-400 leading-relaxed break-words">
                          {storeAdmin?.storeAddress?.trim()
                            ? storeAdmin.storeAddress
                            : 'Alamat pengambilan akan diinformasikan oleh admin toko'}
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
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="shippingAddress"
                        className="block text-sm font-medium text-slate-200 mb-1.5"
                      >
                        Alamat Lengkap Pengiriman <span className="text-rose-400">*</span>
                      </label>
                      <textarea
                        id="shippingAddress"
                        rows={3}
                        value={shippingAddress}
                        onChange={(e) => {
                          setShippingAddress(e.target.value);
                          if (errors.shippingAddress) {
                            setErrors((p) => ({ ...p, shippingAddress: undefined }));
                          }
                        }}
                        placeholder="Contoh: Jl. Merdeka No. 10, RT 02/RW 05, Kelurahan, Kecamatan, Kota, patokan rumah..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400 resize-y"
                      />
                      {errors.shippingAddress && (
                        <p className="mt-1.5 text-xs text-rose-400">
                          {errors.shippingAddress}
                        </p>
                      )}
                    </div>
                  )}
                </fieldset>

                <div>
                  <label
                    htmlFor="notes"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Catatan Pesanan <span className="text-slate-500 font-normal">(opsional)</span>
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Level pedas sedang, kartu ucapan hampers, atau permintaan jadwal kirim."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400 resize-y"
                  />
                </div>

                {/* Price Breakdown */}
                <div className="pt-5 border-t border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-sm text-slate-400">
                    <span className="min-w-0 truncate">
                      Subtotal Produk ({quantity} × {formatRupiah(product.price)})
                    </span>
                    <span className="font-mono tabular-nums text-slate-200 shrink-0">
                      {formatRupiah(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm text-slate-400">
                    <span className="min-w-0">
                      Biaya Pengiriman{' '}
                      <span className="text-xs text-slate-500">
                        (
                        {deliveryMethod === 'PICKUP'
                          ? 'Ambil di Toko'
                          : qualifiesForFreeShipping
                            ? `Gratis Ongkir · > ${freeShippingMinQty} item`
                            : 'Dikirim'}
                        )
                      </span>
                    </span>
                    <span className="font-mono tabular-nums shrink-0 flex items-center gap-1.5">
                      {deliveryMethod === 'DELIVERY' &&
                        qualifiesForFreeShipping &&
                        storeShippingFee > 0 && (
                          <span className="text-xs text-slate-500 line-through">
                            {formatRupiah(storeShippingFee)}
                          </span>
                        )}
                      <span
                        className={
                          shippingFee === 0 ? 'text-emerald-400 font-semibold' : 'text-slate-200'
                        }
                      >
                        {formatRupiah(shippingFee)}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 pt-3 border-t border-slate-800">
                    <span className="text-base font-semibold text-slate-100">
                      Total Bayar
                    </span>
                    <span className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-teal-400 shrink-0">
                      {formatRupiah(totalPrice)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full h-12 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
                >
                  Konfirmasi & Kirim Pesanan PO
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Success & Store Payment Instructions Modal */}
      <Modal
        open={createdOrder !== null}
        onClose={() => setCreatedOrderCode(null)}
        title="Pesanan Pre-Order Berhasil Dicatat"
        description={`Simpan kode pesanan dan selesaikan pembayaran ke tujuan resmi ${storeName || 'toko'}.`}
        maxWidthClass="max-w-xl"
      >
        {createdOrder && (
          <div className="space-y-4 sm:space-y-5">
            {/* Order Code Card */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0B1120] border border-slate-700/80">
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Kode Pesanan</p>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <p className="font-mono text-xl sm:text-2xl font-bold tracking-wider text-teal-400 break-all">
                    {createdOrder.orderCode}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        createdOrder.orderCode,
                        'order-code',
                        'Kode pesanan disalin',
                        `${createdOrder.orderCode} siap ditempel di halaman Cek Pesanan.`
                      )
                    }
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-md border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedKey === 'order-code' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Salin Kode
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                <span className="text-[11px] text-slate-500">Status</span>
                <OrderStatusBadge status={createdOrder.status} />
              </div>
            </div>

            {/* Total Payment Breakdown */}
            <div className="rounded-xl bg-[#0B1120] border border-slate-800 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Total Pembayaran</p>
                  <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-emerald-400 mt-0.5 break-words">
                    {formatRupiah(createdOrder.totalPrice)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 break-words">
                    {product.name} · {createdOrder.quantity} × {formatRupiah(createdOrder.unitPrice)} ({batch.name})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      String(createdOrder.totalPrice),
                      'total-amount',
                      'Nominal pembayaran disalin',
                      formatRupiah(createdOrder.totalPrice)
                    )
                  }
                  className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-md border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === 'total-amount' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Salin Nominal
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2.5 border-t border-slate-800/80 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-slate-400">
                  <span>Subtotal produk</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {formatRupiah(createdOrder.quantity * createdOrder.unitPrice)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    {createdOrder.deliveryMethod === 'DELIVERY' ? (
                      <>
                        <Truck className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        {createdOrder.freeShippingApplied
                          ? `Dikirim · Gratis Ongkir (Pembelian > ${createdOrder.freeShippingMinQtySnapshot ?? 5})`
                          : `Dikirim (+${formatRupiah(createdOrder.shippingFee)})`}
                      </>
                    ) : (
                      <>
                        <Store className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        Ambil di Toko (Gratis)
                      </>
                    )}
                  </span>
                  <span
                    className={`font-mono tabular-nums shrink-0 ${
                      createdOrder.shippingFee === 0
                        ? 'text-emerald-400 font-semibold'
                        : 'text-slate-200'
                    }`}
                  >
                    {formatRupiah(createdOrder.shippingFee)}
                  </span>
                </div>
                {createdOrder.deliveryMethod === 'DELIVERY' && createdOrder.shippingAddress ? (
                  <p className="text-[11px] text-slate-400 pt-1 break-words">
                    Alamat: <span className="text-slate-200">{createdOrder.shippingAddress}</span>
                  </p>
                ) : (
                  <div className="text-[11px] text-slate-400 pt-1 space-y-0.5 break-words">
                    <p>
                      Lokasi: <span className="text-slate-200">{storeAdmin?.storeAddress?.trim() || 'Alamat pengambilan akan diinformasikan oleh admin toko'}</span>
                    </p>
                    {storePickupHours && (
                      <p>
                        Jam ambil: <span className="text-slate-200">{storePickupHours}</span>
                      </p>
                    )}
                    {safeStoreMapsUrl && (
                      <a
                        href={safeStoreMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 font-medium pt-0.5 transition-colors"
                      >
                        Buka di Google Maps
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Store Payment Methods List */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-100">
                  Rekening & Dompet Digital {storeName}
                </h4>
                {storePaymentMethods.length > 0 && (
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">
                    {storePaymentMethods.length} metode
                  </span>
                )}
              </div>

              {storePaymentMethods.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 sm:p-5 text-center">
                  <p className="text-sm text-slate-200 font-medium">
                    Instruksi pembayaran akan diinformasikan langsung oleh admin toko.
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Simpan kode pesanan Anda agar mudah dikonfirmasi ke admin {storeName}.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {storePaymentMethods.map((pm) => {
                    const isBank = pm.type === 'BANK';
                    const Icon = isBank ? Building2 : Wallet;
                    const copyId = `pm-${pm.id}`;
                    const cleanNumber = pm.accountNumber.replace(/\s+/g, '');

                    return (
                      <div
                        key={pm.id}
                        className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-3.5 sm:p-4 space-y-2 overflow-hidden"
                      >
                        <div className="flex items-start justify-between gap-2.5 min-w-0">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                                isBank
                                  ? 'bg-teal-500/10 border-teal-500/25 text-teal-400'
                                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                              }`}
                            >
                              <Icon className="w-4 h-4" strokeWidth={1.8} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-100 leading-snug">
                                {pm.provider}{' '}
                                <span className="text-[11px] font-normal text-slate-400">
                                  · {isBank ? 'Bank' : 'Dompet Digital'}
                                </span>
                              </p>
                              <p className="font-mono tabular-nums text-base font-semibold text-slate-50 tracking-wide mt-0.5 break-all">
                                {pm.accountNumber}
                              </p>
                              <p className="text-xs text-slate-400 mt-0.5 break-words">
                                a.n. <span className="text-slate-200">{pm.accountName}</span>
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                cleanNumber,
                                copyId,
                                `Nomor ${pm.provider} disalin`,
                                cleanNumber
                              )
                            }
                            className="shrink-0 inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:border-teal-500/40 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {copiedKey === copyId ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                Disalin
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Salin Nomor
                              </>
                            )}
                          </button>
                        </div>

                        {pm.note && (
                          <p className="text-xs text-slate-400 pt-2 border-t border-slate-800/80 leading-relaxed break-words">
                            {pm.note}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/cek-pesanan?code=${encodeURIComponent(createdOrder.orderCode)}`
                  )
                }
                className="flex-1 min-h-[42px] px-4 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
              >
                Cek Status Pesanan
              </button>
              <Link
                to="/"
                className="flex-1 inline-flex items-center justify-center min-h-[42px] px-4 rounded-lg border border-slate-700 text-center text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                Kembali ke Katalog
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </PublicLayout>
  );
}
