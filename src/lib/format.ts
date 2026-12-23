import type { BatchStatus, OrderStatus, ProductCategory } from '../types';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Makanan',
  'Minuman',
  'Kue & Roti',
  'Merchandise',
];

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return rupiahFormatter.format(amount).replace(/\u00A0/g, ' ');
}

export function formatDateID(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeID(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return (
    new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date) + ' WIB'
  );
}

export function formatRelativeDays(isoDate: string): string {
  const target = new Date(isoDate).getTime();
  const now = new Date('2026-12-23T09:00:00+07:00').getTime();
  const diffDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Sudah ditutup';
  if (diffDays === 0) return 'Tutup hari ini';
  if (diffDays === 1) return 'Tutup besok';
  return `${diffDays} hari lagi`;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; shortDesc: string; className: string }
> = {
  MENUNGGU_BAYAR: {
    label: 'MENUNGGU_BAYAR',
    shortDesc: 'Menunggu pembayaran',
    className:
      'bg-amber-500/12 text-amber-300 border border-amber-500/30',
  },
  LUNAS: {
    label: 'LUNAS',
    shortDesc: 'Pembayaran terkonfirmasi',
    className:
      'bg-emerald-500/12 text-emerald-300 border border-emerald-500/30',
  },
  DIPRODUKSI: {
    label: 'DIPRODUKSI',
    shortDesc: 'Sedang diproduksi / disiapkan',
    className:
      'bg-sky-500/12 text-sky-300 border border-sky-500/30',
  },
  SELESAI: {
    label: 'SELESAI',
    shortDesc: 'Pesanan selesai & diterima',
    className:
      'bg-teal-500/12 text-teal-300 border border-teal-500/30',
  },
  BATAL: {
    label: 'BATAL',
    shortDesc: 'Pesanan dibatalkan',
    className:
      'bg-rose-500/12 text-rose-300 border border-rose-500/30',
  },
};

export const BATCH_STATUS_META: Record<
  BatchStatus,
  { label: string; className: string }
> = {
  BUKA: {
    label: 'BUKA',
    className:
      'bg-emerald-500/12 text-emerald-300 border border-emerald-500/30',
  },
  TUTUP: {
    label: 'TUTUP',
    className:
      'bg-amber-500/12 text-amber-300 border border-amber-500/30',
  },
  SELESAI: {
    label: 'SELESAI',
    className:
      'bg-slate-700/40 text-slate-300 border border-slate-600/50',
  },
};

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'MENUNGGU_BAYAR',
  'LUNAS',
  'DIPRODUKSI',
  'SELESAI',
  'BATAL',
];

export const DEFAULT_STATUS_NOTES: Record<OrderStatus, string> = {
  MENUNGGU_BAYAR:
    'Pesanan tercatat di sistem. Menunggu konfirmasi transfer pembayaran dari pembeli.',
  LUNAS:
    'Pembayaran telah diverifikasi oleh admin. Kuota pesanan resmi terkunci untuk produksi.',
  DIPRODUKSI:
    'Pesanan masuk antrean produksi dapur / workshop UMKM.',
  SELESAI:
    'Pesanan telah selesai dikemas dan diserahkan kepada pembeli / kurir.',
  BATAL:
    'Pesanan dibatalkan oleh admin. Kuota otomatis dikembalikan ke batch terkait.',
};

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return '62' + digits.slice(1);
  }
  return digits;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function createUniqueStoreSlug(
  storeName: string,
  existingSlugs: Iterable<string>
): string {
  const base = slugify(storeName) || 'toko';
  const used = new Set(Array.from(existingSlugs, (s) => s.toLowerCase()));
  if (!used.has(base)) {
    return base;
  }
  let counter = 2;
  while (used.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

