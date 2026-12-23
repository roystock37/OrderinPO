import { supabase } from './supabase';

// Helper membuat slug toko dari nama toko
export function generateStoreSlug(storeName: string): string {
  return storeName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

// ==========================================
// AUTENTIKASI ADMIN (Supabase Auth)
// ==========================================
export async function registerAdmin(params: {
  email: string;
  password: string;
  fullName: string;
  storeName: string;
  registerCode: string;
}) {
  const validCode = import.meta.env.VITE_ADMIN_REGISTER_CODE;
  if (validCode && params.registerCode.trim() !== validCode) {
    throw new Error('Kode akses admin tidak valid.');
  }

  // 1. Daftarkan akun ke Supabase Auth
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: params.email.trim().toLowerCase(),
    password: params.password,
  });

  if (authError) throw authError;

  // 2. Simpan profil toko ke tabel public.admins
  const ownerEmail = params.email.trim().toLowerCase();
  const storeSlug = `${generateStoreSlug(params.storeName)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;

  const { error: profileError } = await supabase.from('admins').insert({
    owner_email: ownerEmail,
    full_name: params.fullName.trim(),
    store_name: params.storeName.trim(),
    store_slug: storeSlug,
    shipping_fee: 5000,
    free_shipping_min_qty: 5,
    is_free_shipping_active: true,
  });

  if (profileError) throw profileError;

  return authData;
}

export async function loginAdmin(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function logoutAdmin() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getCurrentAdminProfile() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return null;

  const { data, error } = await supabase
    .from('admins')
    .select('*')
    .eq('owner_email', user.email)
    .single();

  if (error) return null;
  return data;
}

// ==========================================
// UPDATE PENGATURAN TOKO (Ongkir & Alamat)
// ==========================================
export async function updateStoreSettings(
  ownerEmail: string,
  payload: {
    store_address?: string;
    store_city?: string;
    store_maps_url?: string;
    pickup_hours?: string;
    shipping_fee?: number;
    free_shipping_min_qty?: number;
    is_free_shipping_active?: boolean;
  }
) {
  const { data, error } = await supabase
    .from('admins')
    .update(payload)
    .eq('owner_email', ownerEmail)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ==========================================
// CONTOH CRUD PRODUK
// ==========================================
export async function getProducts(ownerEmail?: string) {
  let query = supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });

  if (ownerEmail) {
    query = query.eq('owner_email', ownerEmail);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function createProduct(product: {
  owner_email: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  category: string;
}) {
  const { data, error } = await supabase
    .from('products')
    .insert(product)
    .select()
    .single();

  if (error) throw error;
  return data;
}