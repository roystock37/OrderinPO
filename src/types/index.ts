/**
 * Skema tipe TypeScript OrderinPO
 * Dirancang agar mudah dipetakan langsung ke model Prisma & Supabase PostgreSQL.
 */

export type ProductCategory =
  | 'Makanan'
  | 'Minuman'
  | 'Kue & Roti'
  | 'Merchandise';

export type BatchStatus = 'BUKA' | 'TUTUP' | 'SELESAI';

export type OrderStatus =
  | 'MENUNGGU_BAYAR'
  | 'LUNAS'
  | 'DIPRODUKSI'
  | 'SELESAI'
  | 'BATAL';

export type PaymentMethod = 'QRIS' | 'TRANSFER_BANK' | 'EWALLET';

export type StorePaymentMethodType = 'BANK' | 'EWALLET';

export type DeliveryMethod = 'PICKUP' | 'DELIVERY';

export interface StorePaymentMethod {
  id: string;
  type: StorePaymentMethodType;
  provider: string; // contoh: "BCA", "BRI", "Mandiri", "DANA", "OVO", "GoPay", "ShopeePay"
  accountNumber: string; // nomor rekening atau nomor HP dompet digital
  accountName: string; // nama pemilik rekening/akun
  note?: string; // opsional, mis. "Kirim bukti transfer ke WhatsApp setelah bayar"
}

export interface PaymentInfo {
  method: PaymentMethod;
  provider: string; // contoh: "QRIS", "BCA", "Mandiri", "GoPay"
  referenceCode?: string;
  paidAt?: string; // ISO 8601
}

export interface AdminUser {
  id: string;
  name: string;
  storeName: string; // Nama Toko / UMKM (tenant)
  storeSlug: string; // Slug URL unik etalase publik (/toko/:slug)
  email: string;
  password: string; // Hanya untuk simulasi frontend/localStorage; gunakan hash di backend
  storeAddress: string; // Alamat lengkap etalase/toko fisik UMKM
  storeCity?: string; // Kota/kecamatan ringkas untuk ditampilkan di kartu produk
  storeMapsUrl?: string; // Tautan Google Maps petunjuk arah (opsional)
  pickupHours?: string; // Jam pengambilan / operasional toko (opsional)
  shippingFee: number; // Tarif ongkir default toko saat memilih DELIVERY
  freeShippingMinQty: number; // Batas minimum qty agar gratis ongkir (qty > angka ini)
  isFreeShippingActive: boolean; // Toggle promo gratis ongkir
  paymentMethods: StorePaymentMethod[]; // Daftar rekening bank & dompet digital milik toko
  createdAt: string; // ISO 8601
}

export interface Product {
  id: string;
  ownerId: string; // Relasi tenant -> AdminUser.id
  ownerEmail: string; // Email pemilik toko (lowercase) untuk isolasi data ketat
  storeSlug?: string; // Relasi cepat ke etalase toko (/toko/:slug)
  slug: string;
  name: string;
  brandName: string;
  category: ProductCategory;
  description: string;
  unitLabel: string;
  price: number; // dalam Rupiah (integer)
  imageUrl: string;
  isActive: boolean;
  createdAt: string; // ISO 8601
}

export interface Batch {
  id: string;
  ownerId: string; // Relasi tenant -> AdminUser.id
  ownerEmail: string; // Email pemilik toko (lowercase) untuk isolasi data ketat
  storeSlug?: string; // Relasi cepat ke etalase toko (/toko/:slug)
  productId: string;
  name: string; // contoh: "Batch Desember #2"
  quotaTotal: number;
  quotaRemaining: number;
  openAt: string; // ISO 8601
  closeAt: string; // ISO 8601
  estimatedReadyAt: string; // ISO 8601
  status: BatchStatus;
  notes?: string;
  createdAt: string; // ISO 8601
}

export interface StatusLog {
  id: string;
  orderId: string;
  status: OrderStatus;
  note: string;
  changedBy: string; // contoh: "Sistem", "Admin"
  createdAt: string; // ISO 8601
}

export interface Order {
  id: string;
  ownerId: string; // Relasi tenant -> AdminUser.id
  ownerEmail: string; // Email pemilik toko (lowercase) untuk isolasi data ketat
  orderCode: string; // contoh: "PO-2026-001"
  batchId: string;
  productId: string;
  customerName: string;
  customerPhone: string; // format WhatsApp
  quantity: number;
  unitPrice: number; // snapshot harga saat checkout
  totalPrice: number; // subtotal produk + shippingFee
  deliveryMethod: DeliveryMethod;
  shippingFee: number; // 0 untuk PICKUP atau jika memenuhi syarat gratis ongkir
  freeShippingApplied?: boolean; // true jika promo gratis ongkir otomatis aktif
  freeShippingMinQtySnapshot?: number; // snapshot batas min qty saat checkout
  shippingAddress?: string; // wajib diisi jika memilih DELIVERY
  notes?: string;
  status: OrderStatus;
  payment?: PaymentInfo;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  statusLogs: StatusLog[];
}

export interface StoreShippingSettings {
  shippingFee: number;
  freeShippingMinQty: number;
  isFreeShippingActive: boolean;
}

export interface CreateOrderInput {
  batchId: string;
  customerName: string;
  customerPhone: string;
  quantity: number;
  deliveryMethod: DeliveryMethod;
  shippingAddress?: string;
  shippingSettings?: StoreShippingSettings;
  notes?: string;
}

export interface CreateProductInput {
  name: string;
  brandName: string;
  category: ProductCategory;
  description: string;
  unitLabel: string;
  price: number;
  imageUrl?: string;
}

export interface CreateBatchInput {
  productId: string;
  name: string;
  quotaTotal: number;
  closeAt: string;
  estimatedReadyAt: string;
  notes?: string;
  status?: BatchStatus;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}
