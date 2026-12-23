import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  BATCHES_STORAGE_KEY,
  DELIVERY_FEE_AMOUNT,
  ORDERS_STORAGE_KEY,
  PRODUCTS_STORAGE_KEY,
} from '../lib/config';
import {
  DEFAULT_STATUS_NOTES,
  formatRupiah,
  slugify,
} from '../lib/format';
import {
  INITIAL_BATCHES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
} from '../lib/mock-data';
import {
  formatPaymentSummary,
  generatePaymentReference,
} from '../lib/payment';
import type {
  Batch,
  BatchStatus,
  CreateBatchInput,
  CreateOrderInput,
  CreateProductInput,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ToastMessage,
} from '../types';

export interface OwnerIdentity {
  id: string;
  email: string;
  storeSlug?: string;
}

interface OrderinContextValue {
  products: Product[];
  batches: Batch[];
  orders: Order[];
  toasts: ToastMessage[];
  createOrder: (input: CreateOrderInput) => { ok: true; order: Order } | { ok: false; error: string };
  updateOrderStatus: (
    orderId: string,
    ownerEmail: string,
    nextStatus: OrderStatus,
    customNote?: string
  ) => void;
  confirmPayment: (orderId: string, input: { method: PaymentMethod; provider: string }) => void;
  addProduct: (input: CreateProductInput, owner: OwnerIdentity) => Product;
  updateProductPrice: (productId: string, ownerEmail: string, nextPrice: number) => boolean;
  createBatch: (input: CreateBatchInput, owner: OwnerIdentity) => Batch | null;
  toggleBatchStatus: (
    batchId: string,
    ownerEmail: string,
    targetStatus?: BatchStatus
  ) => void;
  dismissToast: (id: string) => void;
  notify: (toast: Omit<ToastMessage, 'id'>) => void;
  getProductById: (id: string) => Product | undefined;
  getBatchById: (id: string) => Batch | undefined;
  getOrderByCode: (code: string) => Order | undefined;
}

const OrderinContext = createContext<OrderinContextValue | null>(null);

const FALLBACK_IMAGES: Record<string, string> = {
  Makanan: '/src/assets/images/product_rendang_minang_1798016085686.jpg',
  Minuman: '/src/assets/images/product_kopi_aren_1798016083635.jpg',
  'Kue & Roti': '/src/assets/images/product_lapis_legit_1798016086921.jpg',
  Merchandise: '/src/assets/images/product_totebag_tenun_1798016088349.jpg',
};

const DEMO_OWNER_EMAIL_BY_ID: Record<string, string> = {
  'admin-1': 'rendang@orderinpo.id',
  'admin-2': 'kopi@orderinpo.id',
};

function normalizeEmail(email: string | undefined | null): string {
  return (email ?? '').trim().toLowerCase();
}

function resolveBackfilledEmail(item: { ownerEmail?: string; ownerId?: string }): string {
  const existing = normalizeEmail(item.ownerEmail);
  if (existing) return existing;
  if (item.ownerId && DEMO_OWNER_EMAIL_BY_ID[item.ownerId]) {
    return DEMO_OWNER_EMAIL_BY_ID[item.ownerId];
  }
  return '';
}

function loadStoredArray<T extends { ownerEmail?: string; ownerId?: string }>(
  key: string,
  fallback: T[]
): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    return parsed.map((item) => ({
      ...item,
      ownerEmail: resolveBackfilledEmail(item),
    })) as T[];
  } catch {
    return fallback;
  }
}

export function OrderinProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(() =>
    loadStoredArray<Product>(PRODUCTS_STORAGE_KEY, INITIAL_PRODUCTS)
  );
  const [batches, setBatches] = useState<Batch[]>(() =>
    loadStoredArray<Batch>(BATCHES_STORAGE_KEY, INITIAL_BATCHES)
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    loadStoredArray<Order>(ORDERS_STORAGE_KEY, INITIAL_ORDERS).map((order) => {
      const deliveryMethod =
        order.deliveryMethod === 'DELIVERY' ? 'DELIVERY' : 'PICKUP';
      const shippingFee =
        typeof order.shippingFee === 'number'
          ? order.shippingFee
          : deliveryMethod === 'DELIVERY'
            ? DELIVERY_FEE_AMOUNT
            : 0;
      return {
        ...order,
        deliveryMethod,
        shippingFee,
      };
    })
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
    } catch {
      // Abaikan jika penyimpanan lokal tidak tersedia / penuh
    }
  }, [products]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BATCHES_STORAGE_KEY, JSON.stringify(batches));
    } catch {
      // Abaikan jika penyimpanan lokal tidak tersedia / penuh
    }
  }, [batches]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Abaikan jika penyimpanan lokal tidak tersedia / penuh
    }
  }, [orders]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  const getProductById = useCallback(
    (id: string) => products.find((p) => p.id === id),
    [products]
  );

  const getBatchById = useCallback(
    (id: string) => batches.find((b) => b.id === id),
    [batches]
  );

  const getOrderByCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      return orders.find((o) => o.orderCode.toUpperCase() === normalized);
    },
    [orders]
  );

  const createOrder = useCallback(
    (
      input: CreateOrderInput
    ): { ok: true; order: Order } | { ok: false; error: string } => {
      const batch = batches.find((b) => b.id === input.batchId);
      if (!batch) {
        return { ok: false, error: 'Batch PO tidak ditemukan.' };
      }
      if (batch.status !== 'BUKA') {
        return { ok: false, error: 'Batch PO ini sudah ditutup.' };
      }
      const product = products.find((p) => p.id === batch.productId);
      if (!product) {
        return { ok: false, error: 'Produk tidak ditemukan.' };
      }
      if (input.quantity < 1) {
        return { ok: false, error: 'Jumlah pesanan minimal 1.' };
      }
      if (input.quantity > batch.quotaRemaining) {
        return {
          ok: false,
          error: `Sisa kuota hanya ${batch.quotaRemaining}. Kurangi jumlah pesanan.`,
        };
      }
      const deliveryMethod =
        input.deliveryMethod === 'DELIVERY' ? 'DELIVERY' : 'PICKUP';
      const shippingAddress = input.shippingAddress?.trim() || '';
      if (deliveryMethod === 'DELIVERY' && shippingAddress.length < 5) {
        return {
          ok: false,
          error: 'Alamat lengkap pengiriman wajib diisi minimal 5 karakter.',
        };
      }
      const storeShippingFee = Math.max(
        0,
        Math.round(input.shippingSettings?.shippingFee ?? DELIVERY_FEE_AMOUNT)
      );
      const freeShippingMinQty = Math.max(
        0,
        Math.round(input.shippingSettings?.freeShippingMinQty ?? 5)
      );
      const isFreeShippingActive =
        input.shippingSettings?.isFreeShippingActive ?? true;
      const freeShippingApplied =
        deliveryMethod === 'DELIVERY' &&
        isFreeShippingActive &&
        input.quantity > freeShippingMinQty;
      const shippingFee =
        deliveryMethod === 'PICKUP'
          ? 0
          : freeShippingApplied
            ? 0
            : storeShippingFee;
      const subtotal = product.price * input.quantity;
      const totalPrice = subtotal + shippingFee;

      const maxNum = orders.reduce((max, order) => {
        const match = order.orderCode.match(/(\d+)$/);
        const num = match ? parseInt(match[1], 10) : 0;
        return Math.max(max, num);
      }, 0);
      const nextNum = String(maxNum + 1).padStart(3, '0');
      const orderCode = `PO-2026-${nextNum}`;
      const nowIso = new Date().toISOString();
      const orderId = `ord-${Date.now()}`;

      const deliveryLabel =
        deliveryMethod === 'PICKUP'
          ? 'Ambil di Toko'
          : freeShippingApplied
            ? `Dikirim · Gratis Ongkir (Pembelian > ${freeShippingMinQty})`
            : `Dikirim (+${formatRupiah(shippingFee)})`;

      const newOrder: Order = {
        id: orderId,
        ownerId: batch.ownerId, // Otomatis mengikuti toko pemilik batch
        ownerEmail: normalizeEmail(batch.ownerEmail) || normalizeEmail(product.ownerEmail),
        orderCode,
        batchId: batch.id,
        productId: product.id,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        quantity: input.quantity,
        unitPrice: product.price,
        totalPrice,
        deliveryMethod,
        shippingFee,
        freeShippingApplied: freeShippingApplied || undefined,
        freeShippingMinQtySnapshot: freeShippingApplied
          ? freeShippingMinQty
          : undefined,
        shippingAddress: deliveryMethod === 'DELIVERY' ? shippingAddress : undefined,
        notes: input.notes?.trim() || undefined,
        status: 'MENUNGGU_BAYAR',
        createdAt: nowIso,
        updatedAt: nowIso,
        statusLogs: [
          {
            id: `log-${Date.now()}`,
            orderId,
            status: 'MENUNGGU_BAYAR',
            note: `Pesanan berhasil dibuat untuk ${batch.name} (${deliveryLabel}). Kuota sebanyak ${input.quantity} telah ditahan sementara.`,
            changedBy: 'Sistem',
            createdAt: nowIso,
          },
        ],
      };

      setBatches((prev) =>
        prev.map((b) => {
          if (b.id !== batch.id) return b;
          const remaining = Math.max(0, b.quotaRemaining - input.quantity);
          return {
            ...b,
            quotaRemaining: remaining,
            status: remaining === 0 ? 'TUTUP' : b.status,
          };
        })
      );

      setOrders((prev) => [newOrder, ...prev]);

      notify({
        type: 'success',
        title: `Pesanan ${orderCode} berhasil dibuat`,
        description: `Kuota ${batch.name} berkurang ${input.quantity} unit.`,
      });

      return { ok: true, order: newOrder };
    },
    [batches, orders, products, notify]
  );

  const updateOrderStatus = useCallback(
    (
      orderId: string,
      ownerEmail: string,
      nextStatus: OrderStatus,
      customNote?: string
    ) => {
      const normalizedOwner = normalizeEmail(ownerEmail);
      const target = orders.find((o) => o.id === orderId);
      if (!target || target.status === nextStatus) return;
      if (!normalizedOwner || normalizeEmail(target.ownerEmail) !== normalizedOwner) {
        notify({
          type: 'error',
          title: 'Akses ditolak',
          description: 'Anda hanya dapat mengubah status pesanan milik akun toko Anda sendiri.',
        });
        return;
      }

      const batch = batches.find((b) => b.id === target.batchId);
      const nowIso = new Date().toISOString();
      const prevStatus = target.status;

      // Simulasi pengembalian kuota saat berubah menjadi BATAL
      const isCancelling = nextStatus === 'BATAL' && prevStatus !== 'BATAL';
      const isReactivating = prevStatus === 'BATAL' && nextStatus !== 'BATAL';

      if (isReactivating && batch && batch.quotaRemaining < target.quantity) {
        notify({
          type: 'error',
          title: 'Kuota batch tidak mencukupi',
          description: `Tidak dapat mengaktifkan kembali ${target.orderCode} karena sisa kuota tinggal ${batch.quotaRemaining}.`,
        });
        return;
      }

      let logNote = customNote?.trim() || DEFAULT_STATUS_NOTES[nextStatus];
      if (isCancelling && batch) {
        logNote =
          customNote?.trim() ||
          `Pesanan dibatalkan. Simulasi sistem mengembalikan ${target.quantity} kuota ke ${batch.name}.`;
        setBatches((prev) =>
          prev.map((b) => {
            if (b.id !== target.batchId) return b;
            const restored = Math.min(b.quotaTotal, b.quotaRemaining + target.quantity);
            return { ...b, quotaRemaining: restored };
          })
        );
      } else if (isReactivating && batch) {
        logNote =
          customNote?.trim() ||
          `Pesanan diaktifkan kembali ke status ${nextStatus}. Kuota ${target.quantity} dipotong ulang dari ${batch.name}.`;
        setBatches((prev) =>
          prev.map((b) => {
            if (b.id !== target.batchId) return b;
            return { ...b, quotaRemaining: Math.max(0, b.quotaRemaining - target.quantity) };
          })
        );
      }

      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          return {
            ...order,
            status: nextStatus,
            updatedAt: nowIso,
            statusLogs: [
              ...order.statusLogs,
              {
                id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                orderId: order.id,
                status: nextStatus,
                note: logNote,
                changedBy: 'Admin',
                createdAt: nowIso,
              },
            ],
          };
        })
      );

      if (isCancelling) {
        notify({
          type: 'warning',
          title: `${target.orderCode} diubah ke BATAL`,
          description: `Simulasi kuota: +${target.quantity} unit dikembalikan ke ${batch?.name ?? 'batch'}.`,
        });
      } else {
        notify({
          type: 'success',
          title: `Status ${target.orderCode} diperbarui`,
          description: `${prevStatus} → ${nextStatus}`,
        });
      }
    },
    [batches, orders, notify]
  );

  const confirmPayment = useCallback(
    (orderId: string, input: { method: PaymentMethod; provider: string }) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      if (target.status !== 'MENUNGGU_BAYAR') return;

      const nowIso = new Date().toISOString();
      const referenceCode = generatePaymentReference(target.orderCode);
      const summary = formatPaymentSummary(input.method, input.provider);

      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          return {
            ...order,
            status: 'LUNAS',
            updatedAt: nowIso,
            payment: {
              method: input.method,
              provider: input.provider,
              referenceCode,
              paidAt: nowIso,
            },
            statusLogs: [
              ...order.statusLogs,
              {
                id: `log-pay-${Date.now()}`,
                orderId: order.id,
                status: 'LUNAS',
                note: `Pembayaran nontunai melalui ${summary} sebesar ${formatRupiah(order.totalPrice)} terverifikasi (Ref: ${referenceCode}).`,
                changedBy: 'Pembayaran Nontunai',
                createdAt: nowIso,
              },
            ],
          };
        })
      );

      notify({
        type: 'success',
        title: `Pembayaran ${target.orderCode} berhasil`,
        description: `${summary} · Status diperbarui ke LUNAS.`,
      });
    },
    [orders, notify]
  );

  const addProduct = useCallback(
    (input: CreateProductInput, owner: OwnerIdentity): Product => {
      const nowIso = new Date().toISOString();
      const ownerEmail = normalizeEmail(owner.email);
      const newProduct: Product = {
        id: `prod-${Date.now()}`,
        ownerId: owner.id,
        ownerEmail,
        storeSlug: owner.storeSlug,
        slug: slugify(input.name) || `produk-${Date.now()}`,
        name: input.name.trim(),
        brandName: input.brandName.trim() || 'Mitra UMKM',
        category: input.category,
        description: input.description.trim(),
        unitLabel: input.unitLabel.trim() || '1 pcs',
        price: Math.max(0, Math.round(input.price)),
        imageUrl: input.imageUrl?.trim() || FALLBACK_IMAGES[input.category],
        isActive: true,
        createdAt: nowIso,
      };
      setProducts((prev) => [newProduct, ...prev]);
      notify({
        type: 'success',
        title: 'Produk baru ditambahkan',
        description: `${newProduct.name} siap dibuatkan batch PO.`,
      });
      return newProduct;
    },
    [notify]
  );

  const updateProductPrice = useCallback(
    (productId: string, ownerEmail: string, nextPrice: number): boolean => {
      const normalizedOwner = normalizeEmail(ownerEmail);
      const target = products.find((p) => p.id === productId);
      if (
        !target ||
        !normalizedOwner ||
        normalizeEmail(target.ownerEmail) !== normalizedOwner
      ) {
        notify({
          type: 'error',
          title: 'Akses ditolak',
          description: 'Anda hanya dapat mengubah harga produk milik akun toko Anda sendiri.',
        });
        return false;
      }
      const cleanPrice = Math.round(nextPrice);
      if (!Number.isFinite(cleanPrice) || cleanPrice <= 0) {
        notify({
          type: 'error',
          title: 'Harga tidak valid',
          description: 'Harga produk harus lebih dari Rp 0.',
        });
        return false;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, price: cleanPrice } : p))
      );
      notify({
        type: 'success',
        title: `Harga ${target.name} diperbarui`,
        description: `Harga terbaru: ${formatRupiah(cleanPrice)}.`,
      });
      return true;
    },
    [products, notify]
  );

  const createBatch = useCallback(
    (input: CreateBatchInput, owner: OwnerIdentity): Batch | null => {
      const normalizedOwner = normalizeEmail(owner.email);
      const product = products.find((p) => p.id === input.productId);
      if (
        !product ||
        !normalizedOwner ||
        normalizeEmail(product.ownerEmail) !== normalizedOwner
      ) {
        notify({
          type: 'error',
          title: 'Akses ditolak',
          description: 'Batch hanya dapat dibuat untuk produk milik akun toko Anda sendiri.',
        });
        return null;
      }

      const nowIso = new Date().toISOString();
      const newBatch: Batch = {
        id: `batch-${Date.now()}`,
        ownerId: owner.id,
        ownerEmail: normalizedOwner,
        storeSlug: owner.storeSlug ?? product.storeSlug,
        productId: input.productId,
        name: input.name.trim(),
        quotaTotal: Math.max(1, Math.round(input.quotaTotal)),
        quotaRemaining: Math.max(1, Math.round(input.quotaTotal)),
        openAt: nowIso,
        closeAt: input.closeAt,
        estimatedReadyAt: input.estimatedReadyAt,
        status: input.status ?? 'BUKA',
        notes: input.notes?.trim() || undefined,
        createdAt: nowIso,
      };
      setBatches((prev) => [newBatch, ...prev]);
      notify({
        type: 'success',
        title: `Batch ${newBatch.name} dibuat`,
        description: `${product.name} — kuota ${newBatch.quotaTotal} unit.`,
      });
      return newBatch;
    },
    [products, notify]
  );

  const toggleBatchStatus = useCallback(
    (batchId: string, ownerEmail: string, targetStatus?: BatchStatus) => {
      const normalizedOwner = normalizeEmail(ownerEmail);
      const current = batches.find((b) => b.id === batchId);
      if (!current) return;
      if (
        !normalizedOwner ||
        normalizeEmail(current.ownerEmail) !== normalizedOwner
      ) {
        notify({
          type: 'error',
          title: 'Akses ditolak',
          description: 'Anda hanya dapat mengubah batch milik akun toko Anda sendiri.',
        });
        return;
      }

      const nextStatus: BatchStatus =
        targetStatus ?? (current.status === 'BUKA' ? 'TUTUP' : 'BUKA');

      setBatches((prev) =>
        prev.map((b) => (b.id === batchId ? { ...b, status: nextStatus } : b))
      );

      notify({
        type: nextStatus === 'BUKA' ? 'success' : 'info',
        title: `${current.name} diubah ke ${nextStatus}`,
        description:
          nextStatus === 'BUKA'
            ? 'Produk kini kembali tampil sebagai PO aktif di katalog.'
            : nextStatus === 'TUTUP'
              ? 'Pemesanan baru untuk batch ini ditutup sementara.'
              : 'Batch ditandai selesai diproduksi dan dikirim.',
      });
    },
    [batches, notify]
  );

  const value = useMemo(
    () => ({
      products,
      batches,
      orders,
      toasts,
      createOrder,
      updateOrderStatus,
      confirmPayment,
      addProduct,
      updateProductPrice,
      createBatch,
      toggleBatchStatus,
      dismissToast,
      notify,
      getProductById,
      getBatchById,
      getOrderByCode,
    }),
    [
      products,
      batches,
      orders,
      toasts,
      createOrder,
      updateOrderStatus,
      confirmPayment,
      addProduct,
      updateProductPrice,
      createBatch,
      toggleBatchStatus,
      dismissToast,
      notify,
      getProductById,
      getBatchById,
      getOrderByCode,
    ]
  );

  return (
    <OrderinContext.Provider value={value}>{children}</OrderinContext.Provider>
  );
}

export function useOrderin(): OrderinContextValue {
  const ctx = useContext(OrderinContext);
  if (!ctx) {
    throw new Error('useOrderin harus digunakan di dalam OrderinProvider');
  }
  return ctx;
}
