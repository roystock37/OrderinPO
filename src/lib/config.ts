/**
 * Konfigurasi keamanan sementara untuk tahap frontend / mock.
 *
 * CATATAN INTEGRASI BACKEND (Supabase + Prisma / AWS EC2):
 * Validasi kode akses pendaftaran admin ini WAJIB dipindahkan ke sisi server
 * (API Route / Server Action) dengan membaca variabel environment `.env`
 * (`ADMIN_REGISTER_CODE`) agar tidak terekspos ke bundle client.
 */
export const ADMIN_REGISTER_CODE = 'POADMIN2026';

export const ADMIN_ACCOUNTS_STORAGE_KEY = 'orderinpo_admin_accounts_v1';
export const ADMIN_SESSION_STORAGE_KEY = 'orderinpo_admin_session_v1';
export const PRODUCTS_STORAGE_KEY = 'orderinpo_products_v2';
export const BATCHES_STORAGE_KEY = 'orderinpo_batches_v2';
export const ORDERS_STORAGE_KEY = 'orderinpo_orders_v2';

export const DELIVERY_FEE_AMOUNT = 5000;


