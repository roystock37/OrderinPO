import type { PaymentMethod } from '../types';

export interface BankOption {
  id: string;
  name: string;
  accountNumber: string;
  accountHolder: string;
  instruction: string;
}

export interface EWalletOption {
  id: string;
  name: string;
  accountNumber: string;
  accountHolder: string;
  instruction: string;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  QRIS: 'QRIS',
  TRANSFER_BANK: 'Transfer Bank',
  EWALLET: 'E-Wallet',
};

export const BANK_OPTIONS: BankOption[] = [
  {
    id: 'BCA',
    name: 'BCA',
    accountNumber: '8420 9182 4410',
    accountHolder: 'PT OrderinPO Nusantara',
    instruction: 'Transfer melalui m-BCA, KlikBCA, atau ATM BCA sesuai nominal tepat.',
  },
  {
    id: 'Mandiri',
    name: 'Mandiri',
    accountNumber: '1240 0098 7123 4',
    accountHolder: 'PT OrderinPO Nusantara',
    instruction: 'Pilih menu Transfer ke sesama Mandiri via Livin’ by Mandiri atau ATM.',
  },
  {
    id: 'BRI',
    name: 'BRI',
    accountNumber: '0341 0100 8821 509',
    accountHolder: 'PT OrderinPO Nusantara',
    instruction: 'Transfer melalui BRImo atau ATM BRI dengan mencantumkan kode PO di berita.',
  },
  {
    id: 'BNI',
    name: 'BNI',
    accountNumber: '0889 1122 3344',
    accountHolder: 'PT OrderinPO Nusantara',
    instruction: 'Transfer melalui BNI Mobile Banking atau wondr by BNI sesuai total tagihan.',
  },
];

export const EWALLET_OPTIONS: EWalletOption[] = [
  {
    id: 'GoPay',
    name: 'GoPay',
    accountNumber: '0812 8800 2026',
    accountHolder: 'OrderinPO UMKM',
    instruction: 'Buka aplikasi Gojek/GoPay, pilih Bayar atau Transfer ke nomor tujuan di atas.',
  },
  {
    id: 'OVO',
    name: 'OVO',
    accountNumber: '0812 8800 2026',
    accountHolder: 'OrderinPO UMKM',
    instruction: 'Buka aplikasi OVO, pilih Transfer ke Sesama OVO sesuai nominal tagihan.',
  },
  {
    id: 'DANA',
    name: 'DANA',
    accountNumber: '0812 8800 2026',
    accountHolder: 'OrderinPO UMKM',
    instruction: 'Buka aplikasi DANA, pilih Kirim ke Teman lalu masukkan nomor di atas.',
  },
  {
    id: 'ShopeePay',
    name: 'ShopeePay',
    accountNumber: '0812 8800 2026',
    accountHolder: 'OrderinPO UMKM',
    instruction: 'Buka ShopeePay, pilih Transfer ke Kontak dengan nomor yang tertera.',
  },
];

export const QRIS_MERCHANT = {
  name: 'ORDERINPO UMKM',
  nmid: 'ID102026123456789',
  city: 'JAKARTA SELATAN',
};

export function formatPaymentSummary(method: PaymentMethod, provider: string): string {
  if (method === 'QRIS') return 'QRIS (Semua E-Wallet & Mobile Banking)';
  if (method === 'TRANSFER_BANK') return `Transfer Bank ${provider}`;
  return `E-Wallet ${provider}`;
}

export function generatePaymentReference(orderCode: string): string {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const compact = orderCode.replace(/[^A-Z0-9]/g, '');
  return `PAY-${compact}-${suffix}`;
}
