import {
  CalendarPlus,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { Modal } from '../../components/Modal';
import { ProductImage } from '../../components/ProductImage';
import { BatchStatusBadge } from '../../components/StatusBadge';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useOrderin } from '../../context/OrderinContext';
import {
  formatDateID,
  formatRupiah,
  PRODUCT_CATEGORIES,
} from '../../lib/format';
import { uploadProductImage } from '../../lib/storage';
import type { Product, ProductCategory } from '../../types';

export function AdminProductsPage() {
  const { currentAdmin } = useAdminAuth();
  const {
    products,
    batches,
    addProduct,
    updateProductPrice,
    createBatch,
    toggleBatchStatus,
  } = useOrderin();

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

  const [activeTab, setActiveTab] = useState<'batches' | 'products'>('batches');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  // Add Product Form State
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodCategory, setProdCategory] = useState<ProductCategory>('Makanan');
  const [prodUnit, setProdUnit] = useState('1 pcs');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImageFile, setProdImageFile] = useState<File | null>(null);
  const [prodImagePreview, setProdImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [prodError, setProdError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Create Batch Form State
  const [batchProductId, setBatchProductId] = useState('');
  const [batchName, setBatchName] = useState('');
  const [batchQuota, setBatchQuota] = useState('30');
  const [batchCloseAt, setBatchCloseAt] = useState('2027-01-10');
  const [batchReadyAt, setBatchReadyAt] = useState('2027-01-14');
  const [batchNotes, setBatchNotes] = useState('');
  const [batchError, setBatchError] = useState<string | null>(null);

  // Edit Price Modal State
  const [priceProduct, setPriceProduct] = useState<Product | null>(null);
  const [editPriceValue, setEditPriceValue] = useState('');
  const [editPriceError, setEditPriceError] = useState<string | null>(null);

  // Bersihkan object URL saat preview berubah / komponen dilepas
  useEffect(() => {
    return () => {
      if (prodImagePreview) {
        URL.revokeObjectURL(prodImagePreview);
      }
    };
  }, [prodImagePreview]);

  const resetProductForm = () => {
    setProdName('');
    setProdBrand('');
    setProdCategory('Makanan');
    setProdPrice('');
    setProdUnit('1 pcs');
    setProdDesc('');
    setProdImageFile(null);
    setProdImagePreview(null);
    setProdError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setProdError('File harus berupa gambar (JPG, PNG, atau WebP).');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProdError('Ukuran foto maksimal 2 MB.');
      e.target.value = '';
      return;
    }

    setProdError(null);
    setProdImageFile(file);
    setProdImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    setProdImageFile(null);
    setProdImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const openEditPriceModal = (product: Product) => {
    setPriceProduct(product);
    setEditPriceValue(String(product.price));
    setEditPriceError(null);
  };

  const handleSavePrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceProduct || !currentAdmin) return;
    const numeric = Number(editPriceValue);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setEditPriceError('Harga produk harus lebih dari Rp 0.');
      return;
    }
    const ok = updateProductPrice(priceProduct.id, ownerEmail, numeric);
    if (ok) {
      setPriceProduct(null);
      setEditPriceError(null);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAdmin || isUploadingImage) return;

    const numericPrice = Number(prodPrice);
    if (prodName.trim().length < 2) {
      setProdError('Nama produk minimal 2 karakter.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setProdError('Harga produk harus lebih dari Rp 0.');
      return;
    }

    setProdError(null);
    let uploadedImageUrl: string | undefined;

    if (prodImageFile) {
      setIsUploadingImage(true);
      const uploadResult = await uploadProductImage(prodImageFile, ownerEmail);
      setIsUploadingImage(false);

      if (!uploadResult.ok) {
        setProdError(`Gagal mengunggah foto: ${uploadResult.error}`);
        return;
      }
      uploadedImageUrl = uploadResult.url;
    }

    const created = addProduct(
      {
        name: prodName,
        brandName: prodBrand.trim() || currentAdmin.storeName,
        category: prodCategory,
        unitLabel: prodUnit || '1 pcs',
        price: numericPrice,
        description:
          prodDesc ||
          'Produk pre-order UMKM buatan segar sesuai kuota batch.',
        imageUrl: uploadedImageUrl,
      },
      { id: currentAdmin.id, email: ownerEmail, storeSlug: currentAdmin.storeSlug }
    );

    setBatchProductId(created.id);
    resetProductForm();
    setProductModalOpen(false);
    setActiveTab('products');
  };

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAdmin) return;
    const quotaNum = parseInt(batchQuota, 10);
    if (!batchProductId) {
      setBatchError('Pilih produk milik toko Anda terlebih dahulu.');
      return;
    }
    if (batchName.trim().length < 2) {
      setBatchError('Nama batch wajib diisi.');
      return;
    }
    if (!Number.isInteger(quotaNum) || quotaNum < 1) {
      setBatchError('Kuota minimal 1 unit.');
      return;
    }

    const result = createBatch(
      {
        productId: batchProductId,
        name: batchName,
        quotaTotal: quotaNum,
        closeAt: `${batchCloseAt}T23:59:00+07:00`,
        estimatedReadyAt: `${batchReadyAt}T10:00:00+07:00`,
        notes: batchNotes,
        status: 'BUKA',
      },
      { id: currentAdmin.id, email: ownerEmail, storeSlug: currentAdmin.storeSlug }
    );

    if (!result) return;

    setBatchName('');
    setBatchQuota('30');
    setBatchNotes('');
    setBatchError(null);
    setBatchModalOpen(false);
    setActiveTab('batches');
  };

  const openBatchModal = (preferredProductId?: string) => {
    const nextProdId = preferredProductId ?? myProducts[0]?.id ?? '';
    setBatchProductId(nextProdId);
    setBatchError(null);
    setBatchModalOpen(true);
  };

  return (
    <AdminLayout
      title="Produk & Batch Pre-Order"
      breadcrumb="Produk & Batch"
      action={
        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              resetProductForm();
              setProductModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Produk</span>
          </button>
          <button
            type="button"
            disabled={myProducts.length === 0}
            onClick={() => openBatchModal()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Buat Batch Baru</span>
          </button>
        </div>
      }
    >
      {/* Mobile Action Buttons Row */}
      <div className="grid grid-cols-2 gap-2.5 sm:hidden mb-4">
        <button
          type="button"
          onClick={() => {
            resetProductForm();
            setProductModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>Tambah Produk</span>
        </button>
        <button
          type="button"
          disabled={myProducts.length === 0}
          onClick={() => openBatchModal()}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
        >
          <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
          <span>Buat Batch</span>
        </button>
      </div>

      {/* View Switcher */}
      <div className="flex items-center justify-between gap-3 mb-4 sm:mb-6">
        <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex items-center gap-1 p-1 rounded-lg bg-[#0F172A] border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('batches')}
            className={`px-3 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'batches'
                ? 'bg-teal-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Batch PO ({myBatches.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-3 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'products'
                ? 'bg-teal-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Produk UMKM ({myProducts.length})
          </button>
        </div>
      </div>

      {/* Batches Section */}
      {activeTab === 'batches' ? (
        <section className="w-full rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden">
          {myBatches.length === 0 ? (
            <div className="py-12 sm:py-16 px-4 sm:px-6 text-center">
              <p className="text-sm font-medium text-slate-200">
                {myProducts.length === 0
                  ? 'Belum ada produk di toko Anda'
                  : 'Belum ada batch pre-order di toko Anda'}
              </p>
              <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto">
                {myProducts.length === 0
                  ? 'Tambahkan produk pertama terlebih dahulu, lalu buka batch PO agar muncul di katalog publik.'
                  : 'Buka batch PO pertama Anda agar pembeli dapat mulai memesan produk.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (myProducts.length === 0) {
                    resetProductForm();
                    setProductModalOpen(true);
                  } else {
                    openBatchModal();
                  }
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
              >
                {myProducts.length === 0 ? '+ Tambah Produk Pertama' : 'Buat Batch Baru'}
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Batch Card List */}
              <div className="block md:hidden p-3.5 sm:p-4 space-y-3">
                {myBatches.map((batch) => {
                  const product = myProducts.find((p) => p.id === batch.productId);
                  const filled = batch.quotaTotal - batch.quotaRemaining;
                  const fillPercent = Math.round(
                    (filled / Math.max(1, batch.quotaTotal)) * 100
                  );

                  return (
                    <article
                      key={batch.id}
                      className="rounded-lg bg-[#0B1120] border border-slate-800/90 p-3.5 space-y-3 overflow-hidden"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-12 h-10 rounded-md overflow-hidden shrink-0 bg-slate-900 border border-slate-800">
                          <ProductImage
                            src={product?.imageUrl ?? ''}
                            alt={product?.name ?? 'Produk'}
                            category={product?.category}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <p className="text-sm font-semibold text-slate-100 truncate">
                              {product?.name ?? 'Produk'}
                            </p>
                            <span className="shrink-0">
                              <BatchStatusBadge status={batch.status} />
                            </span>
                          </div>
                          <p className="text-xs text-teal-400 truncate mt-0.5">
                            {batch.name}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span className="truncate">{product?.category ?? '-'}</span>
                        <span className="whitespace-nowrap shrink-0">
                          Tutup {formatDateID(batch.closeAt)}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-mono tabular-nums text-slate-200">
                            Sisa {batch.quotaRemaining}/{batch.quotaTotal}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {fillPercent}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              batch.status === 'BUKA'
                                ? 'bg-teal-400'
                                : 'bg-slate-500'
                            }`}
                            style={{ width: `${fillPercent}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                        {batch.status !== 'SELESAI' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleBatchStatus(batch.id, ownerEmail)}
                              className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                                batch.status === 'BUKA'
                                  ? 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                              }`}
                            >
                              {batch.status === 'BUKA' ? 'Tutup Batch' : 'Buka Kembali'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toggleBatchStatus(batch.id, ownerEmail, 'SELESAI')
                              }
                              className="min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-medium border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Selesai
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              toggleBatchStatus(batch.id, ownerEmail, 'BUKA')
                            }
                            className="w-full min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium border border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            Buka Ulang
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop & Wide Tablet Batch Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                      <th className="py-3.5 px-5 whitespace-nowrap">Produk & Batch</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Kategori</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Sisa Kuota</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Tutup PO</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                      <th className="py-3.5 px-5 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {myBatches.map((batch) => {
                      const product = myProducts.find((p) => p.id === batch.productId);
                      const filled = batch.quotaTotal - batch.quotaRemaining;
                      const fillPercent = Math.round(
                        (filled / Math.max(1, batch.quotaTotal)) * 100
                      );

                      return (
                        <tr
                          key={batch.id}
                          className="hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-3.5">
                              <div className="w-12 h-9 rounded-md overflow-hidden shrink-0 bg-slate-900 border border-slate-800">
                                <ProductImage
                                  src={product?.imageUrl ?? ''}
                                  alt={product?.name ?? 'Produk'}
                                  category={product?.category}
                                  className="w-full h-full"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-100 whitespace-nowrap">
                                  {product?.name ?? 'Produk'}
                                </p>
                                <p className="text-xs text-teal-400 mt-0.5 whitespace-nowrap">
                                  {batch.name}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-xs text-slate-400 whitespace-nowrap">
                            {product?.category ?? '-'}
                          </td>
                          <td className="py-4 px-4 min-w-[150px]">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="font-mono tabular-nums text-slate-200">
                                {batch.quotaRemaining}/{batch.quotaTotal}
                              </span>
                              <span className="font-mono tabular-nums text-slate-500">
                                {fillPercent}%
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  batch.status === 'BUKA'
                                    ? 'bg-teal-400'
                                    : 'bg-slate-500'
                                }`}
                                style={{ width: `${fillPercent}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-4 px-4 text-xs text-slate-300 whitespace-nowrap">
                            {formatDateID(batch.closeAt)}
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            <BatchStatusBadge status={batch.status} />
                          </td>
                          <td className="py-4 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {batch.status !== 'SELESAI' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => toggleBatchStatus(batch.id, ownerEmail)}
                                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                                      batch.status === 'BUKA'
                                        ? 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                                        : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                    }`}
                                  >
                                    {batch.status === 'BUKA' ? 'Tutup Batch' : 'Buka Kembali'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleBatchStatus(batch.id, ownerEmail, 'SELESAI')
                                    }
                                    className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                                  >
                                    Selesai
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleBatchStatus(batch.id, ownerEmail, 'BUKA')
                                  }
                                  className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-700 text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                  Buka Ulang
                                </button>
                              )}
                            </div>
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
      ) : (
        /* Products Section */
        <section className="w-full rounded-xl bg-[#0F172A] border border-slate-800 overflow-hidden">
          {myProducts.length === 0 ? (
            <div className="py-12 sm:py-16 px-4 sm:px-6 text-center">
              <p className="text-sm font-medium text-slate-200">
                Belum ada produk di toko Anda
              </p>
              <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto">
                Tambahkan produk unggulan dari {currentAdmin?.storeName} untuk mulai membuka pre-order.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetProductForm();
                  setProductModalOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 transition-colors cursor-pointer"
              >
                + Tambah Produk Pertama
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Product Card List */}
              <div className="block md:hidden p-3.5 sm:p-4 space-y-3">
                {myProducts.map((product) => {
                  const batchCount = myBatches.filter(
                    (b) => b.productId === product.id
                  ).length;

                  return (
                    <article
                      key={product.id}
                      className="rounded-lg bg-[#0B1120] border border-slate-800/90 p-3.5 space-y-3 overflow-hidden"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-12 h-10 rounded-md overflow-hidden shrink-0 bg-slate-900 border border-slate-800">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            category={product.category}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-100 truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-slate-400 truncate mt-0.5">
                            {product.brandName} · {product.category}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 min-w-0">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="font-mono tabular-nums text-sm font-semibold text-emerald-400 truncate">
                              {formatRupiah(product.price)}
                            </p>
                            <button
                              type="button"
                              onClick={() => openEditPriceModal(product)}
                              aria-label={`Ubah harga ${product.name}`}
                              className="p-1 rounded text-slate-400 hover:text-teal-300 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {product.unitLabel} · {batchCount} batch
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openBatchModal(product.id)}
                          className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium border border-teal-500/35 bg-teal-500/10 text-teal-300 hover:bg-teal-500/20 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          + Buat Batch
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop & Wide Tablet Product Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                      <th className="py-3.5 px-5 whitespace-nowrap">Produk</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Kategori</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Satuan</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Harga</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Total Batch</th>
                      <th className="py-3.5 px-5 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {myProducts.map((product) => {
                      const batchCount = myBatches.filter(
                        (b) => b.productId === product.id
                      ).length;

                      return (
                        <tr
                          key={product.id}
                          className="hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-3.5">
                              <div className="w-12 h-9 rounded-md overflow-hidden shrink-0 bg-slate-900 border border-slate-800">
                                <ProductImage
                                  src={product.imageUrl}
                                  alt={product.name}
                                  category={product.category}
                                  className="w-full h-full"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-100 whitespace-nowrap">
                                  {product.name}
                                </p>
                                <p className="text-xs text-slate-400 mt-0.5 whitespace-nowrap">
                                  {product.brandName}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-xs text-slate-300 whitespace-nowrap">
                            {product.category}
                          </td>
                          <td className="py-4 px-4 text-xs text-slate-400 whitespace-nowrap">
                            {product.unitLabel}
                          </td>
                          <td className="py-4 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <span className="font-mono tabular-nums font-medium text-slate-100">
                                {formatRupiah(product.price)}
                              </span>
                              <button
                                type="button"
                                onClick={() => openEditPriceModal(product)}
                                title={`Ubah harga ${product.name}`}
                                aria-label={`Ubah harga ${product.name}`}
                                className="p-1 rounded text-slate-400 hover:text-teal-300 hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {batchCount}
                          </td>
                          <td className="py-4 px-5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openBatchModal(product.id)}
                              className="px-3 py-1.5 rounded-md text-xs font-medium border border-teal-500/35 bg-teal-500/10 text-teal-300 hover:bg-teal-500/20 transition-colors cursor-pointer"
                            >
                              + Buat Batch
                            </button>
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
      )}

      {/* Modal: Tambah Produk */}
      <Modal
        open={productModalOpen}
        onClose={() => {
          if (isUploadingImage) return;
          setProductModalOpen(false);
        }}
        title="Tambah Produk UMKM"
        description={`Produk otomatis terikat ke akun ${ownerEmail || currentAdmin?.email || ''}.`}
      >
        <form onSubmit={handleCreateProduct} className="space-y-4">
          {prodError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {prodError}
            </div>
          )}

          {/* Upload Foto Produk */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Foto Produk (Opsional)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              className="hidden"
            />
            {prodImagePreview ? (
              <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0B1120] border border-slate-700">
                <img
                  src={prodImagePreview}
                  alt="Preview foto produk"
                  className="w-16 h-16 rounded-md object-cover border border-slate-800 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-200 truncate">
                    {prodImageFile?.name}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {prodImageFile
                      ? `${(prodImageFile.size / 1024).toFixed(0)} KB`
                      : ''}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-medium text-teal-400 hover:text-teal-300 cursor-pointer"
                    >
                      Ganti Foto
                    </button>
                    <span className="text-slate-600">·</span>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex flex-col items-center justify-center gap-1.5 py-5 px-4 rounded-lg border border-dashed border-slate-700 bg-[#0B1120] hover:border-teal-500/60 hover:bg-slate-900/60 transition-colors cursor-pointer"
              >
                <ImagePlus className="w-5 h-5 text-teal-400" />
                <span className="text-xs font-medium text-slate-200">
                  Klik untuk unggah foto produk
                </span>
                <span className="text-[11px] text-slate-500">
                  JPG, PNG, atau WebP (maks. 2 MB)
                </span>
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Nama Produk *
            </label>
            <input
              type="text"
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder="Contoh: Kue Nastar Wisman Premium"
              className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Sub-Brand / Label
              </label>
              <input
                type="text"
                value={prodBrand}
                onChange={(e) => setProdBrand(e.target.value)}
                placeholder={currentAdmin?.storeName ?? 'Mitra UMKM'}
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Kategori
              </label>
              <select
                value={prodCategory}
                onChange={(e) =>
                  setProdCategory(e.target.value as ProductCategory)
                }
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Harga (Rupiah) *
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                placeholder="125000"
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 font-mono text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Satuan / Kemasan
              </label>
              <input
                type="text"
                value={prodUnit}
                onChange={(e) => setProdUnit(e.target.value)}
                placeholder="Toples 500g"
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Deskripsi Singkat
            </label>
            <textarea
              rows={3}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder="Ceritakan bahan utama, daya tahan, atau keunikan produk..."
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60 resize-y"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isUploadingImage}
              onClick={() => setProductModalOpen(false)}
              className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isUploadingImage}
              className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isUploadingImage && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isUploadingImage ? 'Mengunggah foto...' : 'Simpan Produk'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Buat Batch Baru */}
      <Modal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title="Buat Batch Pre-Order Baru"
        description="Batch baru otomatis berstatus BUKA dan tampil di halaman Katalog Publik."
      >
        <form onSubmit={handleCreateBatch} className="space-y-4">
          {batchError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {batchError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Pilih Produk Toko *
            </label>
            <select
              value={batchProductId}
              onChange={(e) => setBatchProductId(e.target.value)}
              className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
            >
              {myProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatRupiah(p.price)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nama Batch *
              </label>
              <input
                type="text"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="Contoh: Batch Januari #1"
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Total Kuota *
              </label>
              <input
                type="number"
                min={1}
                value={batchQuota}
                onChange={(e) => setBatchQuota(e.target.value)}
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 font-mono text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tanggal Tutup PO
              </label>
              <input
                type="date"
                value={batchCloseAt}
                onChange={(e) => setBatchCloseAt(e.target.value)}
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Estimasi Siap Kirim
              </label>
              <input
                type="date"
                value={batchReadyAt}
                onChange={(e) => setBatchReadyAt(e.target.value)}
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Catatan Batch (opsional)
            </label>
            <textarea
              rows={2}
              value={batchNotes}
              onChange={(e) => setBatchNotes(e.target.value)}
              placeholder="Contoh: Pengiriman serentak via kurir instan."
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-base sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60 resize-y"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBatchModalOpen(false)}
              className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 cursor-pointer"
            >
              Buka Batch Sekarang
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Ubah Harga Produk */}
      <Modal
        open={priceProduct !== null}
        onClose={() => {
          setPriceProduct(null);
          setEditPriceError(null);
        }}
        title="Ubah Harga Produk"
        description={
          priceProduct
            ? `Atur nominal harga satuan untuk ${priceProduct.name}. Pesanan baru otomatis memakai harga ini.`
            : undefined
        }
      >
        {priceProduct && (
          <form onSubmit={handleSavePrice} className="space-y-4">
            {editPriceError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {editPriceError}
              </div>
            )}
            <div>
              <label
                htmlFor="edit-product-price"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Harga Baru (Rupiah) *
              </label>
              <input
                id="edit-product-price"
                type="number"
                min={1000}
                step={500}
                value={editPriceValue}
                onChange={(e) => setEditPriceValue(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg bg-[#0B1120] border border-slate-700 font-mono text-base text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/60"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Harga saat ini: {formatRupiah(priceProduct.price)} · Pratinjau:{' '}
                <span className="text-teal-400 font-mono">
                  {Number(editPriceValue) > 0
                    ? formatRupiah(Number(editPriceValue))
                    : 'Rp 0'}
                </span>
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPriceProduct(null);
                  setEditPriceError(null);
                }}
                className="w-full sm:w-auto min-h-[42px] px-4 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="w-full sm:w-auto min-h-[42px] px-4 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300 cursor-pointer"
              >
                Simpan Harga
              </button>
            </div>
          </form>
        )}
      </Modal>
    </AdminLayout>
  );
}