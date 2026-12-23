import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Layers,
  MapPin,
  Package,
  Search,
  Store,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { StoreProductCard } from '../components/StoreProductCard';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useOrderin } from '../context/OrderinContext';
import { PRODUCT_CATEGORIES } from '../lib/format';
import type { ProductCategory } from '../types';

export function StorefrontPage() {
  const { slug } = useParams<{ slug: string }>();
  const { getAdminBySlug } = useAdminAuth();
  const { products, batches } = useOrderin();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    ProductCategory | 'Semua'
  >('Semua');

  const store = slug ? getAdminBySlug(slug) : undefined;
  const storeEmail = (store?.email ?? '').trim().toLowerCase();

  const storeProducts = useMemo(
    () =>
      storeEmail
        ? products.filter(
            (p) => p.ownerEmail.trim().toLowerCase() === storeEmail
          )
        : [],
    [products, storeEmail]
  );

  const openStoreBatches = useMemo(
    () =>
      storeEmail
        ? batches.filter(
            (b) =>
              b.ownerEmail.trim().toLowerCase() === storeEmail &&
              b.status === 'BUKA'
          )
        : [],
    [batches, storeEmail]
  );

  const storeCategories = useMemo(() => {
    const present = new Set(storeProducts.map((p) => p.category));
    const ordered = PRODUCT_CATEGORIES.filter((cat) => present.has(cat));
    return ordered.length > 0 ? ordered : PRODUCT_CATEGORIES;
  }, [storeProducts]);

  const catalogItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return openStoreBatches
      .map((batch) => {
        const product = storeProducts.find((p) => p.id === batch.productId);
        return product ? { batch, product } : null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .filter(({ product, batch }) => {
        const matchCategory =
          selectedCategory === 'Semua' || product.category === selectedCategory;
        const matchQuery =
          !query ||
          product.name.toLowerCase().includes(query) ||
          product.brandName.toLowerCase().includes(query) ||
          product.category.toLowerCase().includes(query) ||
          batch.name.toLowerCase().includes(query);
        return matchCategory && matchQuery;
      })
      .sort(
        (a, b) =>
          new Date(a.batch.closeAt).getTime() -
          new Date(b.batch.closeAt).getTime()
      );
  }, [openStoreBatches, storeProducts, searchQuery, selectedCategory]);

  if (!store) {
    return (
      <PublicLayout>
        <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#0F172A] border border-slate-800 flex items-center justify-center text-slate-400">
            <Store className="w-7 h-7" strokeWidth={1.6} />
          </div>
          <h1 className="mt-5 text-2xl sm:text-3xl font-bold text-slate-50 tracking-tight">
            Toko tidak ditemukan
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-400 max-w-md mx-auto leading-relaxed">
            Alamat etalase <span className="font-mono text-teal-400">/toko/{slug}</span> belum terdaftar atau mungkin sudah berubah.
          </p>
          <Link
            to="/"
            className="mt-7 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-teal-400 text-slate-950 text-sm font-semibold hover:bg-teal-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Semua Toko
          </Link>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      {/* Store Profile Header */}
      <section className="border-b border-slate-800/80 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(20,184,166,0.14),transparent)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-teal-400 hover:text-teal-300 transition-colors mb-5"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            Kembali ke Semua Toko
          </Link>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="min-w-0 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400 mb-2">
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span>Etalase Resmi UMKM</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-50 break-words">
                {store.storeName}
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Dikelola oleh <span className="text-slate-200 font-medium">{store.name}</span>
                <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
                <span className="font-mono text-xs text-slate-500">/toko/{store.storeSlug}</span>
              </p>

              {/* Store Location Info */}
              <div className="mt-4 rounded-xl bg-[#0F172A]/90 border border-slate-800/90 p-3.5 sm:p-4 space-y-2 max-w-xl">
                <div className="flex items-start gap-2.5 text-xs sm:text-sm min-w-0">
                  <MapPin className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    {store.storeAddress?.trim() ? (
                      <p className="text-slate-200 leading-relaxed break-words">
                        {store.storeAddress}
                      </p>
                    ) : (
                      <p className="text-slate-400 italic">
                        Alamat toko belum dilengkapi.
                      </p>
                    )}
                    {store.pickupHours?.trim() && (
                      <p className="mt-1 text-xs text-slate-400 flex items-center gap-1.5 break-words">
                        <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{store.pickupHours}</span>
                      </p>
                    )}
                  </div>
                </div>

                {store.storeMapsUrl?.trim() &&
                  /^https?:\/\//i.test(store.storeMapsUrl.trim()) && (
                    <div className="pl-6">
                      <a
                        href={store.storeMapsUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-500/35 bg-teal-500/10 text-xs font-medium text-teal-300 hover:bg-teal-500/20 transition-colors"
                      >
                        Buka di Google Maps
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>
                  )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 shrink-0 w-full md:w-auto">
              <div className="rounded-xl bg-[#0F172A] border border-slate-800 px-4 py-3 min-w-[130px]">
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  Total Produk
                </p>
                <p className="mt-1 font-mono tabular-nums text-xl font-bold text-slate-50">
                  {storeProducts.length}
                </p>
              </div>
              <div className="rounded-xl bg-[#0F172A] border border-slate-800 px-4 py-3 min-w-[130px]">
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  Batch Aktif
                </p>
                <p className="mt-1 font-mono tabular-nums text-xl font-bold text-teal-400">
                  {openStoreBatches.length}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Store Products & Batches */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-12 overflow-x-hidden">
        {openStoreBatches.length === 0 ? (
          <div className="py-16 sm:py-20 text-center border border-dashed border-slate-800 rounded-xl bg-[#0F172A]/40 px-4">
            <Store className="w-8 h-8 text-slate-500 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-base font-semibold text-slate-200">
              Toko ini belum memiliki batch PO yang dibuka.
            </p>
            <p className="text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
              Cek kembali beberapa saat lagi atau jelajahi pre-order aktif dari UMKM lainnya.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Semua Toko
            </Link>
          </div>
        ) : (
          <>
            {/* Search & Category Filter */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 pb-6 sm:pb-8 border-b border-slate-800/80">
              <div className="relative w-full lg:max-w-sm">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Cari produk di ${store.storeName}...`}
                  aria-label={`Cari produk di ${store.storeName}`}
                  className="w-full h-11 sm:h-10 pl-10 pr-4 rounded-lg bg-[#0F172A] border border-slate-700/80 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/60 focus:border-teal-400 transition-colors"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 p-1 rounded-lg bg-[#0F172A] border border-slate-800">
                {(['Semua', ...storeCategories] as const).map((category) => {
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
            </div>

            {catalogItems.length === 0 ? (
              <div className="py-16 text-center border border-dashed border-slate-800 rounded-xl mt-6 bg-[#0F172A]/40 px-4">
                <p className="text-base font-medium text-slate-200">
                  Tidak ada produk yang cocok dengan pencarian Anda
                </p>
                <p className="text-sm text-slate-400 mt-1.5">
                  Coba ubah kata kunci atau pilih kategori Semua.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('Semua');
                  }}
                  className="mt-5 px-4 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 lg:gap-6 mt-6 sm:mt-8">
                {catalogItems.map(({ product, batch }) => (
                  <StoreProductCard
                    key={batch.id}
                    product={product}
                    batch={batch}
                    storeName={store.storeName}
                    storeSlug={store.storeSlug}
                    storeCity={store.storeCity}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </PublicLayout>
  );
}
