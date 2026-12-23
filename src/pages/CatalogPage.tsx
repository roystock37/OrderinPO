import { ArrowRight, Search, SlidersHorizontal, Store } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { StoreProductCard } from '../components/StoreProductCard';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useOrderin } from '../context/OrderinContext';
import { PRODUCT_CATEGORIES } from '../lib/format';
import type { ProductCategory } from '../types';

export function CatalogPage() {
  const { products, batches } = useOrderin();
  const { adminUsers, getAdminById } = useAdminAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    ProductCategory | 'Semua'
  >('Semua');
  const [selectedStoreSlug, setSelectedStoreSlug] = useState<string>('SEMUA');
  const [showClosedBatches, setShowClosedBatches] = useState(false);

  const selectedStore = useMemo(
    () =>
      selectedStoreSlug === 'SEMUA'
        ? undefined
        : adminUsers.find((u) => u.storeSlug === selectedStoreSlug),
    [adminUsers, selectedStoreSlug]
  );

  const catalogItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filterEmail = (selectedStore?.email ?? '').trim().toLowerCase();

    return batches
      .filter((batch) =>
        showClosedBatches ? true : batch.status === 'BUKA'
      )
      .map((batch) => {
        const product = products.find((p) => p.id === batch.productId);
        return product ? { batch, product } : null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .filter(({ product, batch }) => {
        const owner = getAdminById(product.ownerId);
        const matchStore =
          !filterEmail ||
          product.ownerEmail.trim().toLowerCase() === filterEmail;
        const matchCategory =
          selectedCategory === 'Semua' || product.category === selectedCategory;
        const storeName = owner?.storeName ?? product.brandName;
        const matchQuery =
          !query ||
          product.name.toLowerCase().includes(query) ||
          product.brandName.toLowerCase().includes(query) ||
          storeName.toLowerCase().includes(query) ||
          product.category.toLowerCase().includes(query) ||
          batch.name.toLowerCase().includes(query);
        return matchStore && matchCategory && matchQuery;
      })
      .sort((a, b) => {
        const statusRank = { BUKA: 0, TUTUP: 1, SELESAI: 2 };
        const diff = statusRank[a.batch.status] - statusRank[b.batch.status];
        if (diff !== 0) return diff;
        return new Date(a.batch.closeAt).getTime() - new Date(b.batch.closeAt).getTime();
      });
  }, [
    batches,
    products,
    searchQuery,
    selectedCategory,
    selectedStore,
    showClosedBatches,
    getAdminById,
  ]);

  const activeBatchCount = batches.filter((b) => b.status === 'BUKA').length;

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="border-b border-slate-800/80 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(20,184,166,0.14),transparent)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-teal-400 tracking-wide mb-3">
              OrderinPO · Pre-Order UMKM Terkurasi
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-50 leading-[1.12] [text-wrap:balance]">
              Pesan produk lokal pilihan sebelum kuota batch ditutup
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed max-w-2xl">
              Diproduksi segar sesuai pesanan setiap batch agar kualitas terjaga. Pilih produk, pesan kuota Anda, dan pantau progresnya dengan kode pesanan.
            </p>

            {/* Search Input */}
            <div className="mt-8 flex flex-col sm:flex-row gap-3 max-w-xl">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari rendang, kopi aren, kue, atau nama batch..."
                  aria-label="Cari produk pre-order"
                  className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#0F172A] border border-slate-700/80 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400 transition-colors"
                />
              </div>
              <Link
                to="/cek-pesanan"
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg border border-slate-700 bg-slate-900/70 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Lacak Kode PO
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Section */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 overflow-x-hidden">
        {/* Filter Toolbar */}
        <div className="flex flex-col gap-3 sm:gap-4 pb-6 sm:pb-8 border-b border-slate-800/80">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 p-1 rounded-lg bg-[#0F172A] border border-slate-800">
              {(['Semua', ...PRODUCT_CATEGORIES] as const).map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-teal-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              {/* Store Filter Dropdown */}
              <div className="relative w-full sm:w-56">
                <Store
                  className="w-4 h-4 text-teal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  aria-label="Pilih Toko / UMKM"
                  value={selectedStoreSlug}
                  onChange={(e) => setSelectedStoreSlug(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0F172A] border border-slate-700/80 text-sm sm:text-xs font-medium text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400 transition-colors cursor-pointer"
                >
                  <option value="SEMUA">Semua Toko / UMKM</option>
                  {adminUsers.map((store) => (
                    <option key={store.id} value={store.storeSlug}>
                      {store.storeName}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowClosedBatches((prev) => !prev)}
                className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 h-10 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showClosedBatches
                    ? 'border-teal-500/40 bg-teal-500/10 text-teal-300'
                    : 'border-slate-700/80 bg-[#0F172A] text-slate-300 hover:border-slate-600 hover:text-slate-100'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showClosedBatches ? 'Tutup Arsip' : 'Batch Tutup'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="tabular-nums truncate">
              {catalogItems.length} batch ditampilkan
              <span className="hidden sm:inline">
                {!showClosedBatches && ` · ${activeBatchCount} PO sedang buka`}
              </span>
            </span>

            {selectedStore && (
              <Link
                to={`/toko/${selectedStore.storeSlug}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap"
              >
                Kunjungi etalase {selectedStore.storeName}
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            )}
          </div>
        </div>

        {/* Product Grid */}
        {catalogItems.length === 0 ? (
          <div className="py-16 sm:py-20 text-center border border-dashed border-slate-800 rounded-xl mt-6 sm:mt-8 bg-[#0F172A]/40 px-4">
            <p className="text-base font-medium text-slate-200">
              {selectedStore && !searchQuery && selectedCategory === 'Semua'
                ? 'Toko ini belum memiliki batch PO yang dibuka.'
                : 'Tidak ada produk yang cocok dengan pencarian Anda'}
            </p>
            <p className="text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
              Coba ganti kata kunci pencarian, kategori, atau pilih Semua Toko untuk melihat batch pre-order yang sedang dibuka.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('Semua');
                setSelectedStoreSlug('SEMUA');
              }}
              className="mt-5 px-4 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 lg:gap-6 mt-6 sm:mt-8">
            {catalogItems.map(({ product, batch }) => {
              const owner = getAdminById(product.ownerId);
              const storeName = owner?.storeName ?? product.brandName;
              const storeSlug = owner?.storeSlug ?? product.storeSlug;
              const storeCity = owner?.storeCity;

              return (
                <StoreProductCard
                  key={batch.id}
                  product={product}
                  batch={batch}
                  storeName={storeName}
                  storeSlug={storeSlug}
                  storeCity={storeCity}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Simple 3-Step Flow Section */}
      <section
        id="cara-pesan"
        className="border-t border-slate-800/80 bg-[#080D1A]/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
          <div className="max-w-xl mb-10">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
              Cara kerja pemesanan pre-order
            </h2>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Setiap batch memiliki batas waktu dan kuota produksi agar pesanan Anda selalu dibuat segar.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
            <div>
              <p className="font-mono text-xs text-teal-400 mb-2">01</p>
              <h3 className="text-base font-semibold text-slate-100">
                Pilih produk & isi form PO
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Tentukan jumlah pesanan pada batch aktif. Kuota batch otomatis dikunci sementara saat formulir dikirim.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs text-teal-400 mb-2">02</p>
              <h3 className="text-base font-semibold text-slate-100">
                Simpan kode pesanan unik
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Setelah checkout selesai, Anda menerima kode seperti PO-2026-007 untuk konfirmasi pembayaran bersama admin.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs text-teal-400 mb-2">03</p>
              <h3 className="text-base font-semibold text-slate-100">
                Pantau status produksi
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Masukkan kode pesanan di halaman Cek Pesanan untuk melihat riwayat dari verifikasi lunas hingga selesai dikirim.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
