import {
  Building2,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { Modal } from '../../components/Modal';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useOrderin } from '../../context/OrderinContext';
import { formatRupiah } from '../../lib/format';
import type { StorePaymentMethod, StorePaymentMethodType } from '../../types';

const BANK_SUGGESTIONS = ['BCA', 'BRI', 'Mandiri', 'BNI', 'BSI', 'CIMB Niaga'];
const EWALLET_SUGGESTIONS = ['DANA', 'OVO', 'GoPay', 'ShopeePay', 'LinkAja'];

export function AdminSettingsPage() {
  const {
    currentAdmin,
    updateStoreProfile,
    updateShippingSettings,
    addPaymentMethod,
    updatePaymentMethod,
    deletePaymentMethod,
  } = useAdminAuth();
  const { notify } = useOrderin();

  const paymentMethods = currentAdmin?.paymentMethods ?? [];
  const ownerId = currentAdmin?.id ?? '';
  const ownerEmail = (currentAdmin?.email ?? '').trim().toLowerCase();

  // Store profile & address form state
  const [storeAddressInput, setStoreAddressInput] = useState(
    currentAdmin?.storeAddress ?? ''
  );
  const [storeCityInput, setStoreCityInput] = useState(
    currentAdmin?.storeCity ?? ''
  );
  const [pickupHoursInput, setPickupHoursInput] = useState(
    currentAdmin?.pickupHours ?? ''
  );
  const [storeMapsUrlInput, setStoreMapsUrlInput] = useState(
    currentAdmin?.storeMapsUrl ?? ''
  );
  const [profileError, setProfileError] = useState<string | null>(null);

  // Shipping settings form state
  const [shippingFeeInput, setShippingFeeInput] = useState(
    String(currentAdmin?.shippingFee ?? 5000)
  );
  const [freeShippingActive, setFreeShippingActive] = useState(
    currentAdmin?.isFreeShippingActive ?? true
  );
  const [freeShippingMinQtyInput, setFreeShippingMinQtyInput] = useState(
    String(currentAdmin?.freeShippingMinQty ?? 5)
  );
  const [shippingError, setShippingError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentAdmin) return;
    setStoreAddressInput(currentAdmin.storeAddress ?? '');
    setStoreCityInput(currentAdmin.storeCity ?? '');
    setPickupHoursInput(currentAdmin.pickupHours ?? '');
    setStoreMapsUrlInput(currentAdmin.storeMapsUrl ?? '');
    setProfileError(null);
    setShippingFeeInput(String(currentAdmin.shippingFee ?? 5000));
    setFreeShippingActive(currentAdmin.isFreeShippingActive ?? true);
    setFreeShippingMinQtyInput(String(currentAdmin.freeShippingMinQty ?? 5));
    setShippingError(null);
  }, [currentAdmin]);

  const handleSaveStoreProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerEmail) return;
    const trimmedMaps = storeMapsUrlInput.trim();
    if (trimmedMaps && !/^https?:\/\//i.test(trimmedMaps)) {
      setProfileError(
        'Link Google Maps harus diawali dengan https:// atau http://'
      );
      return;
    }

    const ok = updateStoreProfile(ownerEmail, {
      storeAddress: storeAddressInput,
      storeCity: storeCityInput,
      pickupHours: pickupHoursInput,
      storeMapsUrl: trimmedMaps,
    });

    if (ok) {
      setProfileError(null);
      notify({
        type: 'success',
        title: 'Alamat toko berhasil disimpan!',
        description: `Lokasi etalase ${currentAdmin?.storeName ?? ''} langsung diperbarui di halaman toko & checkout.`,
      });
    }
  };

  const handleSaveShipping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerEmail) return;
    const fee = Number(shippingFeeInput);
    const minQty = parseInt(freeShippingMinQtyInput, 10);

    if (!Number.isFinite(fee) || fee < 0) {
      setShippingError('Biaya ongkir harus berupa angka 0 atau lebih.');
      return;
    }
    if (!Number.isInteger(minQty) || minQty < 0) {
      setShippingError('Minimal qty gratis ongkir harus berupa bilangan bulat 0 atau lebih.');
      return;
    }

    const ok = updateShippingSettings(ownerEmail, {
      shippingFee: fee,
      freeShippingMinQty: minQty,
      isFreeShippingActive: freeShippingActive,
    });

    if (ok) {
      setShippingError(null);
      notify({
        type: 'success',
        title: 'Pengaturan ongkir disimpan',
        description: freeShippingActive
          ? `Ongkir ${formatRupiah(Math.round(fee))}, gratis ongkir untuk pembelian > ${minQty} item.`
          : `Ongkir tetap ${formatRupiah(Math.round(fee))} (promo gratis ongkir nonaktif).`,
      });
    }
  };

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<StorePaymentMethod | null>(
    null
  );
  const [deletingMethod, setDeletingMethod] =
    useState<StorePaymentMethod | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form fields
  const [type, setType] = useState<StorePaymentMethodType>('BANK');
  const [provider, setProvider] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const openAddModal = (defaultType: StorePaymentMethodType = 'BANK') => {
    setEditingMethod(null);
    setType(defaultType);
    setProvider('');
    setAccountNumber('');
    setAccountName(currentAdmin?.name ?? '');
    setNote('');
    setFormError(null);
    setFormModalOpen(true);
  };

  const openEditModal = (item: StorePaymentMethod) => {
    setEditingMethod(item);
    setType(item.type);
    setProvider(item.provider);
    setAccountNumber(item.accountNumber);
    setAccountName(item.accountName);
    setNote(item.note ?? '');
    setFormError(null);
    setFormModalOpen(true);
  };

  const handleCopy = async (item: StorePaymentMethod) => {
    const clean = item.accountNumber.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = clean;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(item.id);
    notify({
      type: 'info',
      title: `Nomor ${item.provider} disalin`,
      description: clean,
    });
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerId) return;

    const cleanProvider = provider.trim();
    const cleanNumber = accountNumber.trim();
    const cleanName = accountName.trim();

    if (cleanProvider.length < 2) {
      setFormError(
        type === 'BANK'
          ? 'Nama bank wajib diisi (mis. BCA, BRI, Mandiri).'
          : 'Nama dompet digital wajib diisi (mis. DANA, OVO, GoPay).'
      );
      return;
    }
    if (cleanNumber.replace(/\s+/g, '').length < 5) {
      setFormError(
        type === 'BANK'
          ? 'Masukkan nomor rekening yang valid.'
          : 'Masukkan nomor HP dompet digital yang valid.'
      );
      return;
    }
    if (cleanName.length < 2) {
      setFormError('Nama pemilik rekening / akun wajib diisi.');
      return;
    }

    const payload = {
      type,
      provider: cleanProvider,
      accountNumber: cleanNumber,
      accountName: cleanName,
      note: note.trim() || undefined,
    };

    if (editingMethod) {
      updatePaymentMethod(ownerId, editingMethod.id, payload);
      notify({
        type: 'success',
        title: `Metode ${cleanProvider} diperbarui`,
        description: `Perubahan langsung berlaku untuk pesanan baru ${currentAdmin?.storeName}.`,
      });
    } else {
      addPaymentMethod(ownerId, payload);
      notify({
        type: 'success',
        title: `Metode ${cleanProvider} ditambahkan`,
        description: 'Pembeli akan melihat tujuan pembayaran ini saat checkout.',
      });
    }

    setFormModalOpen(false);
    setEditingMethod(null);
    setFormError(null);
  };

  const confirmDelete = () => {
    if (!deletingMethod || !ownerId) return;
    deletePaymentMethod(ownerId, deletingMethod.id);
    notify({
      type: 'warning',
      title: `Metode ${deletingMethod.provider} dihapus`,
      description: 'Metode tersebut tidak lagi ditampilkan ke pembeli.',
    });
    setDeletingMethod(null);
  };

  const bankMethods = paymentMethods.filter((m) => m.type === 'BANK');
  const ewalletMethods = paymentMethods.filter((m) => m.type === 'EWALLET');
  const suggestions = type === 'BANK' ? BANK_SUGGESTIONS : EWALLET_SUGGESTIONS;

  const renderMethodCard = (item: StorePaymentMethod) => {
    const isBank = item.type === 'BANK';
    const Icon = isBank ? Building2 : Wallet;
    const isCopied = copiedId === item.id;

    return (
      <article
        key={item.id}
        className="min-w-0 rounded-xl bg-[#0B1120] border border-slate-800/90 p-4 flex flex-col gap-3 overflow-hidden"
      >
        <div className="flex items-start justify-between gap-2.5 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                isBank
                  ? 'bg-teal-500/10 border-teal-500/25 text-teal-400'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-100 truncate">
                {item.provider}
              </p>
              <p className="text-[11px] text-slate-400">
                {isBank ? 'Transfer Bank' : 'Dompet Digital'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCopy(item)}
            className="shrink-0 inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg border border-slate-700/80 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:border-teal-500/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Disalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                Salin
              </>
            )}
          </button>
        </div>

        <div className="min-w-0 pt-2 border-t border-slate-800/80 space-y-1">
          <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-slate-50 tracking-wide break-all">
            {item.accountNumber}
          </p>
          <p className="text-xs text-slate-300 break-words">
            a.n. <span className="font-medium text-slate-100">{item.accountName}</span>
          </p>
          {item.note && (
            <p className="text-xs text-slate-400 leading-relaxed pt-1 break-words">
              {item.note}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => openEditModal(item)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-lg border border-slate-700 bg-slate-900/70 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-teal-300 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeletingMethod(item)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-lg border border-rose-500/30 bg-rose-500/8 text-xs font-medium text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            Hapus
          </button>
        </div>
      </article>
    );
  };

  return (
    <AdminLayout
      title="Pengaturan Pembayaran"
      breadcrumb="Pembayaran"
      action={
        <button
          type="button"
          onClick={() => openAddModal('BANK')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Rekening / E-Wallet
        </button>
      }
    >
      {/* Store Scope Summary */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800 p-4 sm:p-5 mb-5 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-semibold text-slate-100">
            Tujuan Pembayaran {currentAdmin?.storeName}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
            Seluruh rekening bank dan dompet digital di bawah ini ditampilkan otomatis kepada pembeli setelah berhasil membuat pesanan produk toko Anda. Nominal harga produk dapat diatur di halaman{' '}
            <Link
              to="/admin/products"
              className="text-teal-400 hover:text-teal-300 underline-offset-2 hover:underline font-medium"
            >
              Produk & Batch
            </Link>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAddModal('BANK')}
          className="w-full sm:hidden inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          Tambah Metode Pembayaran
        </button>
      </section>

      {/* Store Profile & Address Settings */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden mb-6">
        <div className="p-4 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="w-4 h-4 text-teal-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
              Profil & Alamat Etalase Toko
            </h2>
          </div>
          {currentAdmin?.storeSlug && (
            <a
              href={`/toko/${currentAdmin.storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap"
            >
              Lihat Etalase
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          )}
        </div>

        <form onSubmit={handleSaveStoreProfile} className="p-4 sm:p-6 space-y-4">
          {profileError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
              {profileError}
            </div>
          )}

          <div>
            <label
              htmlFor="profile-store-address"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Alamat Lengkap Toko / Etalase
            </label>
            <textarea
              id="profile-store-address"
              rows={3}
              value={storeAddressInput}
              onChange={(e) => setStoreAddressInput(e.target.value)}
              placeholder="Contoh: Jl. Kemang Raya No. 42, Mampang Prapatan, Jakarta Selatan"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 resize-y"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              Otomatis tampil di halaman etalase toko Anda dan saat pembeli memilih Ambil di Toko.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-store-city"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Kota / Kecamatan (opsional)
              </label>
              <input
                id="profile-store-city"
                type="text"
                value={storeCityInput}
                onChange={(e) => setStoreCityInput(e.target.value)}
                placeholder="Contoh: Jakarta Selatan"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>

            <div>
              <label
                htmlFor="profile-pickup-hours"
                className="text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                Jam Pengambilan / Operasional (opsional)
              </label>
              <input
                id="profile-pickup-hours"
                type="text"
                value={pickupHoursInput}
                onChange={(e) => setPickupHoursInput(e.target.value)}
                placeholder="Contoh: Senin–Sabtu, 09.00–17.00 WIB"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-store-maps-url"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Link Google Maps (opsional)
            </label>
            <input
              id="profile-store-maps-url"
              type="url"
              value={storeMapsUrlInput}
              onChange={(e) => setStoreMapsUrlInput(e.target.value)}
              placeholder="Contoh: https://maps.google.com/?q=..."
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-800/80">
            <p className="text-[11px] text-slate-500 font-mono truncate">
              Tersimpan khusus untuk akun {ownerEmail}
            </p>
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors cursor-pointer shrink-0"
            >
              <Save className="w-4 h-4 shrink-0" />
              Simpan Alamat Toko
            </button>
          </div>
        </form>
      </section>

      {/* Shipping & Free Shipping Settings */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden mb-6">
        <div className="p-4 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Truck className="w-4 h-4 text-teal-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
              Pengaturan Pengiriman & Ongkir
            </h2>
          </div>
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${
              freeShippingActive
                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            {freeShippingActive
              ? `Gratis > ${Math.max(0, parseInt(freeShippingMinQtyInput, 10) || 0)} pcs`
              : 'Gratis ongkir nonaktif'}
          </span>
        </div>

        <form onSubmit={handleSaveShipping} className="p-4 sm:p-6 space-y-4">
          {shippingError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
              {shippingError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="store-shipping-fee"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Biaya Ongkir (Rp) — Dikirim ke Alamat
              </label>
              <input
                id="store-shipping-fee"
                type="number"
                min={0}
                step={500}
                value={shippingFeeInput}
                onChange={(e) => setShippingFeeInput(e.target.value)}
                placeholder="5000"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 font-mono text-base text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Pratinjau tarif:{' '}
                <span className="font-mono text-teal-400">
                  {formatRupiah(Math.max(0, Math.round(Number(shippingFeeInput) || 0)))}
                </span>
              </p>
            </div>

            <div>
              <label
                htmlFor="store-free-shipping-min-qty"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Minimal Qty Gratis Ongkir
              </label>
              <input
                id="store-free-shipping-min-qty"
                type="number"
                min={0}
                step={1}
                disabled={!freeShippingActive}
                value={freeShippingMinQtyInput}
                onChange={(e) => setFreeShippingMinQtyInput(e.target.value)}
                placeholder="5"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 font-mono text-base text-slate-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
              <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                Gratis ongkir jika pembelian lebih dari angka ini, contoh: &gt; 5 artinya mulai 6 pcs.
              </p>
            </div>
          </div>

          {/* Free Shipping Toggle */}
          <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-3.5 sm:p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-100">
                Aktifkan Gratis Ongkir
              </p>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Otomatis ubah ongkir menjadi Rp0 ketika jumlah pesanan melebihi batas minimal.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={freeShippingActive}
              aria-label="Aktifkan Gratis Ongkir"
              onClick={() => setFreeShippingActive((prev) => !prev)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                freeShippingActive
                  ? 'bg-emerald-500 border-emerald-400'
                  : 'bg-slate-800 border-slate-600'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  freeShippingActive ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-800/80">
            <p className="text-[11px] text-slate-500 font-mono truncate">
              Tersimpan khusus untuk akun {ownerEmail}
            </p>
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors cursor-pointer shrink-0"
            >
              <Save className="w-4 h-4 shrink-0" />
              Simpan Pengaturan Ongkir
            </button>
          </div>
        </form>
      </section>

      {paymentMethods.length === 0 ? (
        <section className="rounded-xl bg-[#0F172A] border border-slate-800 p-8 sm:p-12 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/25 text-teal-400 mb-4">
            <Wallet className="w-6 h-6" strokeWidth={1.7} />
          </div>
          <h3 className="text-base font-semibold text-slate-100">
            Belum ada rekening bank atau dompet digital
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 mt-2 max-w-md mx-auto leading-relaxed">
            Sebelum ditambahkan, pembeli akan melihat pesan:{' '}
            <span className="text-slate-200 italic">
              &ldquo;Instruksi pembayaran akan diinformasikan langsung oleh admin toko.&rdquo;
            </span>
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => openAddModal('BANK')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
            >
              <Building2 className="w-4 h-4 shrink-0" />
              Tambah Rekening Bank
            </button>
            <button
              type="button"
              onClick={() => openAddModal('EWALLET')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-lg border border-slate-700 bg-slate-900 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Wallet className="w-4 h-4 shrink-0" />
              Tambah Dompet Digital
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Bank Accounts Section */}
          <section className="rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden">
            <div className="p-4 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 text-teal-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                  Rekening Bank ({bankMethods.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openAddModal('BANK')}
                className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap cursor-pointer min-h-[36px] px-2"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Bank
              </button>
            </div>
            <div className="p-4 sm:p-6">
              {bankMethods.length === 0 ? (
                <p className="text-xs sm:text-sm text-slate-400 text-center py-4">
                  Belum ada rekening bank yang ditambahkan.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                  {bankMethods.map(renderMethodCard)}
                </div>
              )}
            </div>
          </section>

          {/* E-Wallets Section */}
          <section className="rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden">
            <div className="p-4 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                  Dompet Digital ({ewalletMethods.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openAddModal('EWALLET')}
                className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors whitespace-nowrap cursor-pointer min-h-[36px] px-2"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah E-Wallet
              </button>
            </div>
            <div className="p-4 sm:p-6">
              {ewalletMethods.length === 0 ? (
                <p className="text-xs sm:text-sm text-slate-400 text-center py-4">
                  Belum ada dompet digital yang ditambahkan.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                  {ewalletMethods.map(renderMethodCard)}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Modal: Add / Edit Payment Method */}
      <Modal
        open={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingMethod(null);
        }}
        title={
          editingMethod
            ? `Edit ${editingMethod.provider}`
            : 'Tambah Metode Pembayaran'
        }
        description={`Tersimpan khusus untuk toko ${currentAdmin?.storeName ?? ''}.`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
              {formError}
            </div>
          )}

          {/* Type Toggle */}
          <div>
            <span className="block text-xs font-medium text-slate-300 mb-1.5">
              Jenis Metode Pembayaran *
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#0B1120] border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setType('BANK');
                  setFormError(null);
                }}
                className={`min-h-[42px] px-3 rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  type === 'BANK'
                    ? 'bg-teal-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                Bank
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('EWALLET');
                  setFormError(null);
                }}
                className={`min-h-[42px] px-3 rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  type === 'EWALLET'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Wallet className="w-4 h-4 shrink-0" />
                Dompet Digital
              </button>
            </div>
          </div>

          {/* Provider Input + Quick Chips */}
          <div>
            <label
              htmlFor="pm-provider"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              {type === 'BANK' ? 'Nama Bank *' : 'Nama Dompet Digital *'}
            </label>
            <input
              id="pm-provider"
              type="text"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder={type === 'BANK' ? 'Contoh: BCA' : 'Contoh: DANA'}
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {suggestions.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setProvider(name)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    provider.trim().toLowerCase() === name.toLowerCase()
                      ? 'border-teal-500/50 bg-teal-500/15 text-teal-300'
                      : 'border-slate-700/80 bg-slate-900/60 text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          {/* Account Number */}
          <div>
            <label
              htmlFor="pm-number"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              {type === 'BANK' ? 'Nomor Rekening *' : 'Nomor HP / Akun *'}
            </label>
            <input
              id="pm-number"
              type="text"
              inputMode="numeric"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={
                type === 'BANK' ? 'Contoh: 7420 5189 2201' : 'Contoh: 0812 3456 7890'
              }
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 font-mono text-base text-slate-100 placeholder:font-sans placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
            />
          </div>

          {/* Account Name */}
          <div>
            <label
              htmlFor="pm-holder"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Nama Pemilik Rekening / Akun *
            </label>
            <input
              id="pm-holder"
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Contoh: Rina Sari / Dapur Nusantara"
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
            />
          </div>

          {/* Optional Note */}
          <div>
            <label
              htmlFor="pm-note"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Catatan Pembayaran (opsional)
            </label>
            <textarea
              id="pm-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Kirim bukti transfer ke WhatsApp setelah bayar"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 resize-y"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setFormModalOpen(false);
                setEditingMethod(null);
              }}
              className="w-full sm:w-auto min-h-[42px] px-4 rounded-lg border border-slate-700 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[42px] px-5 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 cursor-pointer"
            >
              {editingMethod ? 'Simpan Perubahan' : 'Simpan Metode'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Delete Confirmation */}
      <Modal
        open={deletingMethod !== null}
        onClose={() => setDeletingMethod(null)}
        title="Hapus Metode Pembayaran"
        description="Metode ini tidak akan lagi muncul saat pembeli menyelesaikan pesanan."
      >
        {deletingMethod && (
          <div className="space-y-4">
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-100">
              Yakin ingin menghapus{' '}
              <strong>{deletingMethod.provider}</strong> (
              <span className="font-mono">{deletingMethod.accountNumber}</span>{' '}
              a.n. {deletingMethod.accountName})?
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingMethod(null)}
                className="w-full sm:w-auto min-h-[42px] px-4 rounded-lg border border-slate-700 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="w-full sm:w-auto min-h-[42px] px-5 rounded-lg bg-rose-500 text-white text-sm font-semibold hover:bg-rose-400 cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
