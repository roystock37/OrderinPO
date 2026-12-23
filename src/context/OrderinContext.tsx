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
import { supabase } from '../lib/supabase';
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

function toDbBatchStatus(status: BatchStatus): 'OPEN' | 'CLOSED' | 'DONE' {
  if (status === 'BUKA') return 'OPEN';
  if (status === 'SELESAI') return 'DONE';
  return 'CLOSED';
}

function fromDbBatchStatus(status: unknown): BatchStatus {
  const upper = String(status ?? '').toUpperCase();
  if (upper === 'OPEN' || upper === 'BUKA') return 'BUKA';
  if (upper === 'DONE' || upper === 'SELESAI') return 'SELESAI';
  return 'TUTUP';
}

function toDbOrderStatuses(status: OrderStatus): {
  payment_status: 'PENDING' | 'PAID' | 'CANCELLED';
  order_status: 'NEW' | 'PROCESS' | 'READY' | 'COMPLETED' | 'CANCELLED';
} {
  const upper = String(status).toUpperCase();
  if (upper === 'BATAL') {
    return { payment_status: 'CANCELLED', order_status: 'CANCELLED' };
  }
  if (upper === 'SELESAI') {
    return { payment_status: 'PAID', order_status: 'COMPLETED' };
  }
  if (upper.includes('SIAP') || upper === 'DIKIRIM') {
    return { payment_status: 'PAID', order_status: 'READY' };
  }
  if (upper === 'DIPROSES') {
    return { payment_status: 'PAID', order_status: 'PROCESS' };
  }
  if (upper === 'LUNAS') {
    return { payment_status: 'PAID', order_status: 'NEW' };
  }
  return { payment_status: 'PENDING', order_status: 'NEW' };
}

function fromDbOrderStatus(
  paymentStatus: unknown,
  orderStatus: unknown
): OrderStatus {
  const pay = String(paymentStatus ?? 'PENDING').toUpperCase();
  const ord = String(orderStatus ?? 'NEW').toUpperCase();

  if (pay === 'CANCELLED' || ord === 'CANCELLED') return 'BATAL';
  if (ord === 'COMPLETED') return 'SELESAI';
  if (ord === 'READY') return 'SIAP_DIAMBIL' as OrderStatus;
  if (ord === 'PROCESS') return 'DIPROSES' as OrderStatus;
  if (pay === 'PAID') return 'LUNAS';
  return 'MENUNGGU_BAYAR';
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

interface AdminMeta {
  id: string;
  storeName: string;
  storeSlug: string;
}

function mapSupabaseProduct(
  row: Record<string, any>,
  adminMap: Map<string, AdminMeta>
): Product {
  const ownerEmail = normalizeEmail(row.owner_email);
  const meta = adminMap.get(ownerEmail);
  const category = (typeof row.category === 'string' && row.category.trim()
    ? row.category.trim()
    : 'Makanan') as Product['category'];

  return {
    id: String(row.id),
    ownerId: meta?.id ?? ownerEmail,
    ownerEmail,
    storeSlug: meta?.storeSlug,
    slug: slugify(String(row.name ?? 'produk')) || `produk-${row.id}`,
    name: String(row.name ?? 'Produk PO'),
    brandName: meta?.storeName ?? 'Mitra UMKM',
    category,
    description: typeof row.description === 'string' ? row.description : '',
    unitLabel: '1 pcs',
    price: typeof row.price === 'number' && Number.isFinite(row.price) ? Math.round(row.price) : 0,
    imageUrl:
      typeof row.image_url === 'string' && row.image_url.trim()
        ? row.image_url.trim()
        : FALLBACK_IMAGES[category] ?? FALLBACK_IMAGES.Makanan,
    isActive: typeof row.is_active === 'boolean' ? row.is_active : true,
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

function mapSupabaseBatch(
  row: Record<string, any>,
  adminMap: Map<string, AdminMeta>
): Batch {
  const ownerEmail = normalizeEmail(row.owner_email);
  const meta = adminMap.get(ownerEmail);
  const quotaTotal =
    typeof row.quota === 'number' && Number.isFinite(row.quota) ? Math.max(1, Math.round(row.quota)) : 20;
  const orderedQty =
    typeof row.ordered_qty === 'number' && Number.isFinite(row.ordered_qty)
      ? Math.max(0, Math.round(row.ordered_qty))
      : 0;

  return {
    id: String(row.id),
    ownerId: meta?.id ?? ownerEmail,
    ownerEmail,
    storeSlug: meta?.storeSlug,
    productId: String(row.product_id),
    name: String(row.title ?? 'Batch PO'),
    quotaTotal,
    quotaRemaining: Math.max(0, quotaTotal - orderedQty),
    openAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    closeAt: typeof row.close_date === 'string' ? row.close_date : new Date().toISOString(),
    estimatedReadyAt: typeof row.estimate_ready === 'string' ? row.estimate_ready : '',
    status: fromDbBatchStatus(row.status),
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

function mapSupabaseOrder(
  row: Record<string, any>,
  adminMap: Map<string, AdminMeta>,
  batchMap: Map<string, Batch>
): Order {
  const ownerEmail = normalizeEmail(row.owner_email);
  const meta = adminMap.get(ownerEmail);
  const batchId = String(row.batch_id);
  const batch = batchMap.get(batchId);
  const deliveryMethod: Order['deliveryMethod'] =
    row.delivery_method === 'DELIVERY' ? 'DELIVERY' : 'PICKUP';
  const status = fromDbOrderStatus(row.payment_status, row.order_status);
  const createdAt =
    typeof row.created_at === 'string' ? row.created_at : new Date().toISOString();
  const orderId = String(row.id);
  const paymentMethodStr =
    typeof row.payment_method === 'string' ? row.payment_method.trim() : '';

  return {
    id: orderId,
    ownerId: meta?.id ?? ownerEmail,
    ownerEmail,
    orderCode: String(row.order_code ?? ''),
    batchId,
    productId: batch?.productId ?? '',
    customerName: String(row.customer_name ?? ''),
    customerPhone: String(row.customer_phone ?? ''),
    quantity: typeof row.qty === 'number' && Number.isFinite(row.qty) ? row.qty : 1,
    unitPrice:
      typeof row.unit_price === 'number' && Number.isFinite(row.unit_price)
        ? Math.round(row.unit_price)
        : 0,
    totalPrice:
      typeof row.total_price === 'number' && Number.isFinite(row.total_price)
        ? Math.round(row.total_price)
        : 0,
    deliveryMethod,
    shippingFee:
      typeof row.shipping_fee === 'number' && Number.isFinite(row.shipping_fee)
        ? Math.round(row.shipping_fee)
        : 0,
    freeShippingApplied: Boolean(row.is_free_shipping) || undefined,
    shippingAddress:
      deliveryMethod === 'DELIVERY' && typeof row.shipping_address === 'string' && row.shipping_address.trim()
        ? row.shipping_address.trim()
        : undefined,
    notes:
      typeof row.notes === 'string' && row.notes.trim() ? row.notes.trim() : undefined,
    status,
    payment:
      row.payment_status === 'PAID' && paymentMethodStr
        ? {
            method: (paymentMethodStr.toLowerCase().includes('qris')
              ? 'QRIS'
              : paymentMethodStr.toLowerCase().includes('dana') ||
                  paymentMethodStr.toLowerCase().includes('gopay') ||
                  paymentMethodStr.toLowerCase().includes('ovo')
                ? 'EWALLET'
                : 'BANK') as PaymentMethod,
            provider: paymentMethodStr,
            referenceCode: generatePaymentReference(String(row.order_code ?? orderId)),
            paidAt: createdAt,
          }
        : undefined,
    createdAt,
    updatedAt: createdAt,
    statusLogs: [
      {
        id: `log-${orderId}`,
        orderId,
        status,
        note: DEFAULT_STATUS_NOTES[status] ?? `Status pesanan: ${status}.`,
        changedBy: 'Sistem',
        createdAt,
      },
    ],
  };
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

  // Muat produk, batch & pesanan dari Supabase saat aplikasi dibuka
  useEffect(() => {
    let mounted = true;

    const loadFromSupabase = async () => {
      try {
        const [
          { data: adminRows },
          { data: productRows, error: prodError },
          { data: batchRows, error: batchError },
          { data: orderRows, error: orderError },
        ] = await Promise.all([
          supabase.from('admins').select('id, owner_email, store_name, store_slug'),
          supabase.from('products').select('*').order('created_at', { ascending: false }),
          supabase.from('batches').select('*').order('created_at', { ascending: false }),
          supabase.from('orders').select('*').order('created_at', { ascending: false }),
        ]);

        if (prodError) console.error('Gagal memuat produk dari Supabase:', prodError);
        if (batchError) console.error('Gagal memuat batch dari Supabase:', batchError);
        if (orderError) console.error('Gagal memuat pesanan dari Supabase:', orderError);

        if (!mounted) return;

        const adminMap = new Map<string, AdminMeta>();
        if (Array.isArray(adminRows)) {
          for (const row of adminRows) {
            const email = normalizeEmail(row.owner_email);
            if (email) {
              adminMap.set(email, {
                id: String(row.id ?? email),
                storeName: String(row.store_name ?? 'Mitra UMKM'),
                storeSlug: String(row.store_slug ?? ''),
              });
            }
          }
        }

        if (!prodError && Array.isArray(productRows)) {
          setProducts(productRows.map((row) => mapSupabaseProduct(row, adminMap)));
        }

        const batchMap = new Map<string, Batch>();
        if (!batchError && Array.isArray(batchRows)) {
          const mappedBatches = batchRows.map((row) => mapSupabaseBatch(row, adminMap));
          for (const b of mappedBatches) {
            batchMap.set(b.id, b);
          }
          setBatches(mappedBatches);
        }

        if (!orderError && Array.isArray(orderRows)) {
          setOrders(orderRows.map((row) => mapSupabaseOrder(row, adminMap, batchMap)));
        }
      } catch (err) {
        console.error('Gagal sinkronisasi data Supabase:', err);
      }
    };

    loadFromSupabase();

    return () => {
      mounted = false;
    };
  }, []);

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
      const tempOrderId = `ord-${Date.now()}`;
      const ownerEmail = normalizeEmail(batch.ownerEmail) || normalizeEmail(product.ownerEmail);

      const deliveryLabel =
        deliveryMethod === 'PICKUP'
          ? 'Ambil di Toko'
          : freeShippingApplied
            ? `Dikirim · Gratis Ongkir (Pembelian > ${freeShippingMinQty})`
            : `Dikirim (+${formatRupiah(shippingFee)})`;

      const newOrder: Order = {
        id: tempOrderId,
        ownerId: batch.ownerId,
        ownerEmail,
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
            orderId: tempOrderId,
            status: 'MENUNGGU_BAYAR',
            note: `Pesanan berhasil dibuat untuk ${batch.name} (${deliveryLabel}). Kuota sebanyak ${input.quantity} telah ditahan sementara.`,
            changedBy: 'Sistem',
            createdAt: nowIso,
          },
        ],
      };

      const nextRemaining = Math.max(0, batch.quotaRemaining - input.quantity);
      const nextOrderedQty = Math.min(batch.quotaTotal, batch.quotaTotal - nextRemaining);
      const nextBatchStatus: BatchStatus = nextRemaining === 0 ? 'TUTUP' : batch.status;

      setBatches((prev) =>
        prev.map((b) =>
          b.id === batch.id
            ? {
                ...b,
                quotaRemaining: nextRemaining,
                status: nextBatchStatus,
              }
            : b
        )
      );

      setOrders((prev) => [newOrder, ...prev]);

      // Simpan pesanan baru ke Supabase + perbarui ordered_qty di batches
      if (!batch.id.startsWith('batch-')) {
        void (async () => {
          const { data, error } = await supabase
            .from('orders')
            .insert({
              order_code: orderCode,
              owner_email: ownerEmail,
              batch_id: batch.id,
              product_name: product.name,
              customer_name: newOrder.customerName,
              customer_phone: newOrder.customerPhone,
              qty: input.quantity,
              unit_price: product.price,
              delivery_method: deliveryMethod,
              shipping_address: deliveryMethod === 'DELIVERY' ? shippingAddress : '',
              shipping_fee: shippingFee,
              is_free_shipping: Boolean(freeShippingApplied),
              subtotal,
              total_price: totalPrice,
              payment_method: '',
              payment_status: 'PENDING',
              order_status: 'NEW',
              notes: newOrder.notes ?? '',
            })
            .select('*')
            .single();

          if (error) {
            console.error('Gagal menyimpan pesanan ke Supabase:', error);
            notify({
              type: 'error',
              title: 'Gagal menyimpan pesanan ke database',
              description: error.message,
            });
            return;
          }

          console.log('Berhasil tersimpan ke Supabase orders:', data);

          if (data?.id) {
            const realId = String(data.id);
            setOrders((prev) =>
              prev.map((o) => (o.id === tempOrderId ? { ...o, id: realId } : o))
            );
          }

          // Update ordered_qty & status batch di Supabase
          const { error: batchErr } = await supabase
            .from('batches')
            .update({
              ordered_qty: nextOrderedQty,
              status: toDbBatchStatus(nextBatchStatus),
            })
            .eq('id', batch.id);

          if (batchErr) {
            console.error('Gagal memperbarui kuota batch di Supabase:', batchErr);
          }
        })();
      }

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
      let nextOrderedQty: number | null = null;

      if (isCancelling && batch) {
        logNote =
          customNote?.trim() ||
          `Pesanan dibatalkan. Sistem mengembalikan ${target.quantity} kuota ke ${batch.name}.`;
        const restored = Math.min(batch.quotaTotal, batch.quotaRemaining + target.quantity);
        nextOrderedQty = Math.max(0, batch.quotaTotal - restored);
        setBatches((prev) =>
          prev.map((b) =>
            b.id === target.batchId ? { ...b, quotaRemaining: restored } : b
          )
        );
      } else if (isReactivating && batch) {
        logNote =
          customNote?.trim() ||
          `Pesanan diaktifkan kembali ke status ${nextStatus}. Kuota ${target.quantity} dipotong ulang dari ${batch.name}.`;
        const remaining = Math.max(0, batch.quotaRemaining - target.quantity);
        nextOrderedQty = Math.min(batch.quotaTotal, batch.quotaTotal - remaining);
        setBatches((prev) =>
          prev.map((b) =>
            b.id === target.batchId ? { ...b, quotaRemaining: remaining } : b
          )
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

      // Update status pesanan di Supabase
      if (!orderId.startsWith('ord-')) {
        const dbStatuses = toDbOrderStatuses(nextStatus);
        void (async () => {
          const { error } = await supabase
            .from('orders')
            .update({
              payment_status: dbStatuses.payment_status,
              order_status: dbStatuses.order_status,
            })
            .eq('id', orderId)
            .ilike('owner_email', normalizedOwner);

          if (error) {
            console.error('Gagal memperbarui status pesanan di Supabase:', error);
          }

          if (nextOrderedQty !== null && batch && !batch.id.startsWith('batch-')) {
            const { error: batchErr } = await supabase
              .from('batches')
              .update({ ordered_qty: nextOrderedQty })
              .eq('id', batch.id);

            if (batchErr) {
              console.error('Gagal sinkron kuota batch di Supabase:', batchErr);
            }
          }
        })();
      }

      if (isCancelling) {
        notify({
          type: 'warning',
          title: `${target.orderCode} diubah ke BATAL`,
          description: `Kuota +${target.quantity} unit dikembalikan ke ${batch?.name ?? 'batch'}.`,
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

      // Update pembayaran di Supabase
      if (!orderId.startsWith('ord-')) {
        void supabase
          .from('orders')
          .update({
            payment_method: summary,
            payment_status: 'PAID',
          })
          .eq('id', orderId)
          .then(({ error }) => {
            if (error) console.error('Gagal menyimpan konfirmasi pembayaran di Supabase:', error);
          });
      }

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
      const tempId = `prod-${Date.now()}`;
      const ownerEmail = normalizeEmail(owner.email);
      const cleanPrice = Math.max(0, Math.round(input.price));
      const cleanImage = input.imageUrl?.trim() || FALLBACK_IMAGES[input.category] || '';

      const newProduct: Product = {
        id: tempId,
        ownerId: owner.id,
        ownerEmail,
        storeSlug: owner.storeSlug,
        slug: slugify(input.name) || `produk-${Date.now()}`,
        name: input.name.trim(),
        brandName: input.brandName.trim() || 'Mitra UMKM',
        category: input.category,
        description: input.description.trim(),
        unitLabel: input.unitLabel.trim() || '1 pcs',
        price: cleanPrice,
        imageUrl: cleanImage,
        isActive: true,
        createdAt: nowIso,
      };

      setProducts((prev) => [newProduct, ...prev]);

      void (async () => {
        let targetEmail = ownerEmail;
        if (!targetEmail) {
          const { data: sessionData } = await supabase.auth.getSession();
          targetEmail = normalizeEmail(sessionData.session?.user?.email);
        }
        if (!targetEmail) {
          console.error('Gagal simpan produk: email admin tidak ditemukan.');
          return;
        }

        const { data, error } = await supabase
          .from('products')
          .insert({
            owner_email: targetEmail,
            name: newProduct.name,
            description: newProduct.description,
            price: cleanPrice,
            image_url: cleanImage,
            category: newProduct.category,
            is_active: true,
          })
          .select('*')
          .single();

        if (error) {
          console.error('Gagal menyimpan produk ke Supabase:', error);
          notify({
            type: 'error',
            title: 'Gagal menyimpan produk ke database',
            description: error.message,
          });
          return;
        }

        console.log('Berhasil tersimpan ke Supabase products:', data);

        if (data?.id) {
          const realId = String(data.id);
          setProducts((prev) =>
            prev.map((p) => (p.id === tempId ? { ...p, id: realId } : p))
          );
          setBatches((prev) =>
            prev.map((b) => (b.productId === tempId ? { ...b, productId: realId } : b))
          );
        }
      })();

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

      if (!productId.startsWith('prod-')) {
        void supabase
          .from('products')
          .update({ price: cleanPrice })
          .eq('id', productId)
          .ilike('owner_email', normalizedOwner)
          .then(({ error }) => {
            if (error) console.error('Gagal update harga produk di Supabase:', error);
          });
      }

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
      const tempId = `batch-${Date.now()}`;
      const cleanQuota = Math.max(1, Math.round(input.quotaTotal));
      const cleanStatus: BatchStatus = input.status ?? 'BUKA';

      const newBatch: Batch = {
        id: tempId,
        ownerId: owner.id,
        ownerEmail: normalizedOwner,
        storeSlug: owner.storeSlug ?? product.storeSlug,
        productId: input.productId,
        name: input.name.trim(),
        quotaTotal: cleanQuota,
        quotaRemaining: cleanQuota,
        openAt: nowIso,
        closeAt: input.closeAt,
        estimatedReadyAt: input.estimatedReadyAt,
        status: cleanStatus,
        notes: input.notes?.trim() || undefined,
        createdAt: nowIso,
      };

      setBatches((prev) => [newBatch, ...prev]);

      if (!input.productId.startsWith('prod-')) {
        void (async () => {
          const { data, error } = await supabase
            .from('batches')
            .insert({
              owner_email: normalizedOwner,
              product_id: input.productId,
              title: newBatch.name,
              quota: cleanQuota,
              ordered_qty: 0,
              close_date: newBatch.closeAt,
              estimate_ready: newBatch.estimatedReadyAt || '',
              status: toDbBatchStatus(cleanStatus),
            })
            .select('*')
            .single();

          if (error) {
            console.error('Gagal menyimpan batch ke Supabase:', error);
            notify({
              type: 'error',
              title: 'Gagal menyimpan batch ke database',
              description: error.message,
            });
            return;
          }

          console.log('Berhasil tersimpan ke Supabase batches:', data);

          if (data?.id) {
            const realId = String(data.id);
            setBatches((prev) =>
              prev.map((b) => (b.id === tempId ? { ...b, id: realId } : b))
            );
          }
        })();
      } else {
        console.warn('Menunggu ID produk dari Supabase sebelum menyimpan batch.');
      }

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

      if (!batchId.startsWith('batch-')) {
        void supabase
          .from('batches')
          .update({ status: toDbBatchStatus(nextStatus) })
          .eq('id', batchId)
          .ilike('owner_email', normalizedOwner)
          .then(({ error }) => {
            if (error) console.error('Gagal update status batch di Supabase:', error);
          });
      }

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