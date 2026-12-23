import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ADMIN_ACCOUNTS_STORAGE_KEY,
  ADMIN_REGISTER_CODE,
  ADMIN_SESSION_STORAGE_KEY,
} from '../lib/config';
import { createUniqueStoreSlug } from '../lib/format';
import { INITIAL_ADMIN_USERS } from '../lib/mock-data';
import { supabase } from '../lib/supabase';
import type { AdminUser, StorePaymentMethod } from '../types';

export interface RegisterAdminInput {
  name: string;
  storeName: string;
  email: string;
  password: string;
  confirmPassword: string;
  accessCode: string;
}

interface AuthResult {
  ok: true;
  admin: AdminUser;
}

interface AuthError {
  ok: false;
  error: string;
}

interface AdminAuthContextValue {
  adminUsers: AdminUser[];
  currentAdmin: AdminUser | null;
  isReady: boolean;
  login: (email: string, password: string) => AuthResult | AuthError;
  register: (input: RegisterAdminInput) => AuthResult | AuthError;
  logout: () => void;
  getAdminById: (id: string) => AdminUser | undefined;
  getAdminByEmail: (email: string) => AdminUser | undefined;
  getAdminBySlug: (slug: string) => AdminUser | undefined;
  updateShippingSettings: (
    ownerEmail: string,
    input: {
      shippingFee: number;
      freeShippingMinQty: number;
      isFreeShippingActive: boolean;
      storeAddress?: string;
    }
  ) => boolean;
  updateStoreProfile: (
    ownerEmail: string,
    input: {
      storeAddress: string;
      storeCity?: string;
      storeMapsUrl?: string;
      pickupHours?: string;
    }
  ) => boolean;
  addPaymentMethod: (
    ownerId: string,
    input: Omit<StorePaymentMethod, 'id'>
  ) => StorePaymentMethod | null;
  updatePaymentMethod: (
    ownerId: string,
    methodId: string,
    input: Omit<StorePaymentMethod, 'id'>
  ) => boolean;
  deletePaymentMethod: (ownerId: string, methodId: string) => boolean;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

function inferPaymentType(label: string): StorePaymentMethod['type'] {
  const lower = label.toLowerCase();
  if (lower.includes('qris')) return 'QRIS' as StorePaymentMethod['type'];
  if (
    lower.includes('dana') ||
    lower.includes('gopay') ||
    lower.includes('ovo') ||
    lower.includes('shopee') ||
    lower.includes('linkaja')
  ) {
    return 'EWALLET' as StorePaymentMethod['type'];
  }
  return 'BANK' as StorePaymentMethod['type'];
}

function mapSupabasePaymentMethod(row: Record<string, any>): StorePaymentMethod {
  const label = String(row.label ?? '');
  return {
    id: String(row.id),
    type: inferPaymentType(label),
    provider: label,
    accountNumber: String(row.account_number ?? ''),
    accountName: String(row.account_name ?? ''),
  };
}

function mapSupabaseAdmin(
  row: Record<string, any>,
  paymentMethods: StorePaymentMethod[] = []
): AdminUser {
  return {
    id: String(row.id ?? row.owner_email ?? `admin-${Date.now()}`),
    name: String(row.full_name ?? row.name ?? 'Admin Toko'),
    storeName: String(row.store_name ?? row.storeName ?? 'Toko OrderinPO'),
    storeSlug: String(row.store_slug ?? row.storeSlug ?? 'toko'),
    email: String(row.owner_email ?? row.email ?? '').toLowerCase(),
    password: '',
    storeAddress: typeof row.store_address === 'string' ? row.store_address : '',
    storeCity: typeof row.store_city === 'string' ? row.store_city : undefined,
    storeMapsUrl: typeof row.store_maps_url === 'string' ? row.store_maps_url : undefined,
    pickupHours: typeof row.pickup_hours === 'string' ? row.pickup_hours : undefined,
    shippingFee:
      typeof row.shipping_fee === 'number' && Number.isFinite(row.shipping_fee)
        ? Math.round(row.shipping_fee)
        : 5000,
    freeShippingMinQty:
      typeof row.free_shipping_min_qty === 'number' && Number.isFinite(row.free_shipping_min_qty)
        ? Math.round(row.free_shipping_min_qty)
        : 5,
    isFreeShippingActive:
      typeof row.is_free_shipping_active === 'boolean' ? row.is_free_shipping_active : true,
    paymentMethods,
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

function loadStoredAccounts(): AdminUser[] {
  try {
    const raw = window.localStorage.getItem(ADMIN_ACCOUNTS_STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_USERS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return INITIAL_ADMIN_USERS;
    }
    const demoById = new Map(INITIAL_ADMIN_USERS.map((d) => [d.id, d]));
    const usedSlugs = new Set<string>();
    const valid: AdminUser[] = parsed
      .filter(
        (item): item is AdminUser =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as AdminUser).id === 'string' &&
          typeof (item as AdminUser).email === 'string' &&
          typeof (item as AdminUser).storeName === 'string'
      )
      .map((item) => {
        const demo = demoById.get(item.id);
        const paymentMethods = Array.isArray(item.paymentMethods)
          ? item.paymentMethods
          : demo
            ? demo.paymentMethods
            : [];
        const rawSlug =
          typeof item.storeSlug === 'string' && item.storeSlug.trim()
            ? item.storeSlug.trim()
            : demo?.storeSlug ?? item.storeName;
        const storeSlug = createUniqueStoreSlug(rawSlug, usedSlugs);
        usedSlugs.add(storeSlug.toLowerCase());
        return {
          ...item,
          storeSlug,
          storeAddress: typeof item.storeAddress === 'string' ? item.storeAddress : demo?.storeAddress ?? '',
          storeCity: typeof item.storeCity === 'string' ? item.storeCity : demo?.storeCity,
          storeMapsUrl: typeof item.storeMapsUrl === 'string' ? item.storeMapsUrl : demo?.storeMapsUrl,
          pickupHours: typeof item.pickupHours === 'string' ? item.pickupHours : demo?.pickupHours,
          shippingFee:
            typeof item.shippingFee === 'number' && Number.isFinite(item.shippingFee) && item.shippingFee >= 0
              ? Math.round(item.shippingFee)
              : demo?.shippingFee ?? 5000,
          freeShippingMinQty:
            typeof item.freeShippingMinQty === 'number' &&
            Number.isFinite(item.freeShippingMinQty) &&
            item.freeShippingMinQty >= 0
              ? Math.round(item.freeShippingMinQty)
              : demo?.freeShippingMinQty ?? 5,
          isFreeShippingActive:
            typeof item.isFreeShippingActive === 'boolean'
              ? item.isFreeShippingActive
              : demo?.isFreeShippingActive ?? true,
          paymentMethods,
        };
      });
    const existingIds = new Set(valid.map((a) => a.id));
    const merged = [...valid];
    for (const demo of INITIAL_ADMIN_USERS) {
      if (!existingIds.has(demo.id)) {
        const storeSlug = createUniqueStoreSlug(demo.storeSlug, usedSlugs);
        usedSlugs.add(storeSlug.toLowerCase());
        merged.push({ ...demo, storeSlug });
      }
    }
    return merged;
  } catch {
    return INITIAL_ADMIN_USERS;
  }
}

function loadStoredSessionId(): string | null {
  try {
    return window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>(() => loadStoredAccounts());
  const [sessionAdminId, setSessionAdminId] = useState<string | null>(() => loadStoredSessionId());
  const [supabaseAdmin, setSupabaseAdmin] = useState<AdminUser | null>(null);
  const [isReady, setIsReady] = useState(false);

  const resolveOwnerEmail = useCallback(
    async (ownerId: string): Promise<string | undefined> => {
      const fromState =
        (supabaseAdmin?.id === ownerId ? supabaseAdmin.email : undefined) ||
        adminUsers.find((u) => u.id === ownerId)?.email ||
        supabaseAdmin?.email;

      if (fromState?.trim()) {
        return fromState.trim().toLowerCase();
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const fromSession = sessionData.session?.user?.email;
      return fromSession ? fromSession.trim().toLowerCase() : undefined;
    },
    [supabaseAdmin, adminUsers]
  );

  // Sinkronkan sesi login aktif dari Supabase Auth + tabel admins + payment_methods
  useEffect(() => {
    let mounted = true;

    const syncSupabaseSession = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const email = sessionData.session?.user?.email?.trim().toLowerCase();

        if (!email) {
          if (mounted) {
            setSupabaseAdmin(null);
            setIsReady(true);
          }
          return;
        }

        const [{ data: profile, error }, { data: pmRows, error: pmError }] =
          await Promise.all([
            supabase
              .from('admins')
              .select('*')
              .ilike('owner_email', email)
              .maybeSingle(),
            supabase
              .from('payment_methods')
              .select('*')
              .ilike('owner_email', email)
              .eq('is_active', true)
              .order('created_at', { ascending: true }),
          ]);

        if (pmError) {
          console.error('Gagal memuat metode pembayaran:', pmError);
        }

        if (mounted && profile && !error) {
          const mappedPayments = Array.isArray(pmRows)
            ? pmRows.map(mapSupabasePaymentMethod)
            : [];
          const mapped = mapSupabaseAdmin(profile, mappedPayments);
          setSupabaseAdmin(mapped);
          setSessionAdminId(mapped.id);
          setAdminUsers((prev) => {
            const exists = prev.some((u) => u.email.toLowerCase() === mapped.email.toLowerCase());
            if (exists) {
              return prev.map((u) =>
                u.email.toLowerCase() === mapped.email.toLowerCase() ? { ...u, ...mapped } : u
              );
            }
            return [...prev, mapped];
          });
        } else if (mounted) {
          setSupabaseAdmin(null);
        }
      } catch (err) {
        console.error('Gagal sinkronisasi sesi Supabase:', err);
      } finally {
        if (mounted) setIsReady(true);
      }
    };

    syncSupabaseSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setSupabaseAdmin(null);
        setSessionAdminId(null);
      } else {
        syncSupabaseSession();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(ADMIN_ACCOUNTS_STORAGE_KEY, JSON.stringify(adminUsers));
    } catch {
      // Ignore storage quota errors
    }
  }, [adminUsers]);

  useEffect(() => {
    try {
      if (sessionAdminId) {
        window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, sessionAdminId);
      } else {
        window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [sessionAdminId]);

  const currentAdmin = useMemo(() => {
    if (supabaseAdmin) return supabaseAdmin;
    if (!sessionAdminId) return null;
    return adminUsers.find((u) => u.id === sessionAdminId) ?? null;
  }, [supabaseAdmin, adminUsers, sessionAdminId]);

  const getAdminById = useCallback(
    (id: string) => adminUsers.find((u) => u.id === id),
    [adminUsers]
  );

  const getAdminByEmail = useCallback(
    (email: string) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized) return undefined;
      return adminUsers.find((u) => u.email.trim().toLowerCase() === normalized);
    },
    [adminUsers]
  );

  const getAdminBySlug = useCallback(
    (slug: string) => {
      const normalized = slug.trim().toLowerCase();
      if (!normalized) return undefined;
      return adminUsers.find((u) => u.storeSlug.toLowerCase() === normalized);
    },
    [adminUsers]
  );

  const updateShippingSettings = useCallback(
    (
      ownerEmail: string,
      input: {
        shippingFee: number;
        freeShippingMinQty: number;
        isFreeShippingActive: boolean;
        storeAddress?: string;
      }
    ): boolean => {
      const cleanFee = Math.max(0, Math.round(input.shippingFee));
      const cleanMinQty = Math.max(0, Math.round(input.freeShippingMinQty));
      if (!Number.isFinite(cleanFee) || !Number.isFinite(cleanMinQty)) {
        return false;
      }

      const normalized = ownerEmail.trim().toLowerCase();

      setAdminUsers((prev) =>
        prev.map((admin) =>
          admin.email.trim().toLowerCase() === normalized
            ? {
                ...admin,
                shippingFee: cleanFee,
                freeShippingMinQty: cleanMinQty,
                isFreeShippingActive: Boolean(input.isFreeShippingActive),
                storeAddress:
                  typeof input.storeAddress === 'string'
                    ? input.storeAddress.trim()
                    : admin.storeAddress,
              }
            : admin
        )
      );

      setSupabaseAdmin((prev) =>
        prev && (!normalized || prev.email.trim().toLowerCase() === normalized)
          ? {
              ...prev,
              shippingFee: cleanFee,
              freeShippingMinQty: cleanMinQty,
              isFreeShippingActive: Boolean(input.isFreeShippingActive),
              storeAddress:
                typeof input.storeAddress === 'string'
                  ? input.storeAddress.trim()
                  : prev.storeAddress,
            }
          : prev
      );

      void (async () => {
        let targetEmail = normalized || supabaseAdmin?.email?.trim().toLowerCase();
        if (!targetEmail) {
          const { data: sessionData } = await supabase.auth.getSession();
          targetEmail = sessionData.session?.user?.email?.trim().toLowerCase();
        }
        if (!targetEmail) {
          console.error('Gagal simpan ongkir: email admin tidak ditemukan.');
          return;
        }

        const payload: Record<string, unknown> = {
          shipping_fee: cleanFee,
          free_shipping_min_qty: cleanMinQty,
          is_free_shipping_active: Boolean(input.isFreeShippingActive),
        };
        if (typeof input.storeAddress === 'string') {
          payload.store_address = input.storeAddress.trim();
        }

        const { data, error } = await supabase
          .from('admins')
          .update(payload)
          .ilike('owner_email', targetEmail)
          .select('*')
          .maybeSingle();

        if (error) {
          console.error('Gagal simpan pengaturan ongkir:', error);
          return;
        }
        if (!data) {
          console.warn(
            'Update ongkir tidak mengubah baris apa pun (cek RLS UPDATE admins atau owner_email):',
            targetEmail
          );
          return;
        }
        console.log('Berhasil simpan pengaturan ongkir:', data);
      })();

      return true;
    },
    [supabaseAdmin]
  );

  const updateStoreProfile = useCallback(
    (
      ownerEmail: string,
      input: {
        storeAddress: string;
        storeCity?: string;
        storeMapsUrl?: string;
        pickupHours?: string;
      }
    ): boolean => {
      const normalized = ownerEmail.trim().toLowerCase();
      const rawMapsUrl = input.storeMapsUrl?.trim() || '';
      const safeMapsUrl =
        rawMapsUrl && /^https?:\/\//i.test(rawMapsUrl) ? rawMapsUrl : undefined;

      setAdminUsers((prev) =>
        prev.map((admin) =>
          admin.email.trim().toLowerCase() === normalized
            ? {
                ...admin,
                storeAddress: input.storeAddress.trim(),
                storeCity: input.storeCity?.trim() || undefined,
                storeMapsUrl: safeMapsUrl,
                pickupHours: input.pickupHours?.trim() || undefined,
              }
            : admin
        )
      );

      setSupabaseAdmin((prev) =>
        prev && (!normalized || prev.email.trim().toLowerCase() === normalized)
          ? {
              ...prev,
              storeAddress: input.storeAddress.trim(),
              storeCity: input.storeCity?.trim() || undefined,
              storeMapsUrl: safeMapsUrl,
              pickupHours: input.pickupHours?.trim() || undefined,
            }
          : prev
      );

      void (async () => {
        let targetEmail = normalized || supabaseAdmin?.email?.trim().toLowerCase();
        if (!targetEmail) {
          const { data: sessionData } = await supabase.auth.getSession();
          targetEmail = sessionData.session?.user?.email?.trim().toLowerCase();
        }
        if (!targetEmail) {
          console.error('Gagal simpan profil toko: email admin tidak ditemukan.');
          return;
        }

        const { data, error } = await supabase
          .from('admins')
          .update({
            store_address: input.storeAddress.trim(),
            store_city: input.storeCity?.trim() || null,
            store_maps_url: safeMapsUrl ?? null,
            pickup_hours: input.pickupHours?.trim() || null,
          })
          .ilike('owner_email', targetEmail)
          .select('*')
          .maybeSingle();

        if (error) {
          console.error('Gagal simpan profil toko:', error);
          return;
        }
        if (!data) {
          console.warn(
            'Update profil toko tidak mengubah baris apa pun (cek RLS UPDATE admins atau owner_email):',
            targetEmail
          );
          return;
        }
        console.log('Berhasil simpan profil toko:', data);
      })();

      return true;
    },
    [supabaseAdmin]
  );

  const login = useCallback(
    (email: string, password: string): AuthResult | AuthError => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
      }

      const account = adminUsers.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!account || account.password !== password) {
        return { ok: false, error: 'Email atau kata sandi tidak sesuai.' };
      }

      setSessionAdminId(account.id);
      return { ok: true, admin: account };
    },
    [adminUsers]
  );

  const register = useCallback(
    (input: RegisterAdminInput): AuthResult | AuthError => {
      const name = input.name.trim();
      const storeName = input.storeName.trim();
      const email = input.email.trim().toLowerCase();
      const password = input.password;
      const confirmPassword = input.confirmPassword;
      const accessCode = input.accessCode.trim();

      if (name.length < 2) {
        return { ok: false, error: 'Nama lengkap minimal 2 karakter.' };
      }
      if (storeName.length < 2) {
        return { ok: false, error: 'Nama Toko / UMKM wajib diisi (minimal 2 karakter).' };
      }
      if (!email || !email.includes('@')) {
        return { ok: false, error: 'Masukkan alamat email yang valid.' };
      }
      if (password.length < 6) {
        return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
      }
      if (password !== confirmPassword) {
        return { ok: false, error: 'Konfirmasi kata sandi tidak cocok.' };
      }
      if (accessCode !== ADMIN_REGISTER_CODE) {
        return {
          ok: false,
          error: 'Kode Akses Admin tidak valid. Hubungi pengelola platform untuk mendapatkan kode.',
        };
      }
      const alreadyExists = adminUsers.some((u) => u.email.toLowerCase() === email);
      if (alreadyExists) {
        return {
          ok: false,
          error: 'Email tersebut sudah terdaftar. Silakan masuk melalui tab Masuk.',
        };
      }

      const storeSlug = createUniqueStoreSlug(
        storeName,
        adminUsers.map((u) => u.storeSlug)
      );

      const newAdmin: AdminUser = {
        id: `admin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        storeName,
        storeSlug,
        email,
        password,
        storeAddress: '',
        shippingFee: 5000,
        freeShippingMinQty: 5,
        isFreeShippingActive: true,
        paymentMethods: [],
        createdAt: new Date().toISOString(),
      };

      setAdminUsers((prev) => [...prev, newAdmin]);
      setSessionAdminId(newAdmin.id);
      return { ok: true, admin: newAdmin };
    },
    [adminUsers]
  );

  const logout = useCallback(() => {
    setSupabaseAdmin(null);
    setSessionAdminId(null);
    void supabase.auth.signOut();
  }, []);

  const addPaymentMethod = useCallback(
    (ownerId: string, input: Omit<StorePaymentMethod, 'id'>): StorePaymentMethod | null => {
      if (!ownerId) return null;
      const tempId = `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newMethod: StorePaymentMethod = {
        id: tempId,
        type: input.type,
        provider: input.provider.trim(),
        accountNumber: input.accountNumber.trim(),
        accountName: input.accountName.trim(),
        note: input.note?.trim() || undefined,
      };

      setAdminUsers((prev) =>
        prev.map((admin) =>
          admin.id === ownerId
            ? {
                ...admin,
                paymentMethods: [...(admin.paymentMethods ?? []), newMethod],
              }
            : admin
        )
      );

      setSupabaseAdmin((prev) =>
        prev && prev.id === ownerId
          ? {
              ...prev,
              paymentMethods: [...(prev.paymentMethods ?? []), newMethod],
            }
          : prev
      );

      void (async () => {
        const ownerEmail = await resolveOwnerEmail(ownerId);
        if (!ownerEmail) {
          console.error('Gagal simpan payment_method: ownerEmail tidak ditemukan.');
          return;
        }

        const { data, error } = await supabase
          .from('payment_methods')
          .insert({
            owner_email: ownerEmail,
            label: newMethod.provider,
            account_number: newMethod.accountNumber,
            account_name: newMethod.accountName,
            is_active: true,
          })
          .select('*')
          .single();

        if (error) {
          console.error('Gagal menyimpan metode pembayaran ke Supabase:', error);
          return;
        }

        console.log('Berhasil tersimpan ke Supabase payment_methods:', data);

        if (data) {
          const saved = mapSupabasePaymentMethod(data);
          setAdminUsers((prev) =>
            prev.map((admin) =>
              admin.id === ownerId
                ? {
                    ...admin,
                    paymentMethods: (admin.paymentMethods ?? []).map((pm) =>
                      pm.id === tempId ? { ...pm, ...saved } : pm
                    ),
                  }
                : admin
            )
          );
          setSupabaseAdmin((prev) =>
            prev && prev.id === ownerId
              ? {
                  ...prev,
                  paymentMethods: (prev.paymentMethods ?? []).map((pm) =>
                    pm.id === tempId ? { ...pm, ...saved } : pm
                  ),
                }
              : prev
          );
        }
      })();

      return newMethod;
    },
    [resolveOwnerEmail]
  );

  const updatePaymentMethod = useCallback(
    (
      ownerId: string,
      methodId: string,
      input: Omit<StorePaymentMethod, 'id'>
    ): boolean => {
      if (!ownerId || !methodId) return false;

      const updatedFields = {
        type: input.type,
        provider: input.provider.trim(),
        accountNumber: input.accountNumber.trim(),
        accountName: input.accountName.trim(),
        note: input.note?.trim() || undefined,
      };

      setAdminUsers((prev) =>
        prev.map((admin) =>
          admin.id === ownerId
            ? {
                ...admin,
                paymentMethods: (admin.paymentMethods ?? []).map((pm) =>
                  pm.id === methodId ? { ...pm, ...updatedFields } : pm
                ),
              }
            : admin
        )
      );

      setSupabaseAdmin((prev) =>
        prev && prev.id === ownerId
          ? {
              ...prev,
              paymentMethods: (prev.paymentMethods ?? []).map((pm) =>
                pm.id === methodId ? { ...pm, ...updatedFields } : pm
              ),
            }
          : prev
      );

      if (!methodId.startsWith('pm-')) {
        void (async () => {
          const ownerEmail = await resolveOwnerEmail(ownerId);
          if (!ownerEmail) {
            console.error('Gagal update payment_method: ownerEmail tidak ditemukan.');
            return;
          }

          const { data, error } = await supabase
            .from('payment_methods')
            .update({
              label: updatedFields.provider,
              account_number: updatedFields.accountNumber,
              account_name: updatedFields.accountName,
            })
            .eq('id', methodId)
            .ilike('owner_email', ownerEmail)
            .select('*')
            .maybeSingle();

          if (error) {
            console.error('Gagal memperbarui metode pembayaran:', error);
            return;
          }
          console.log('Berhasil memperbarui payment_methods di Supabase:', data);
        })();
      }

      return true;
    },
    [resolveOwnerEmail]
  );

  const deletePaymentMethod = useCallback(
    (ownerId: string, methodId: string): boolean => {
      if (!ownerId || !methodId) return false;

      setAdminUsers((prev) =>
        prev.map((admin) =>
          admin.id === ownerId
            ? {
                ...admin,
                paymentMethods: (admin.paymentMethods ?? []).filter(
                  (pm) => pm.id !== methodId
                ),
              }
            : admin
        )
      );

      setSupabaseAdmin((prev) =>
        prev && prev.id === ownerId
          ? {
              ...prev,
              paymentMethods: (prev.paymentMethods ?? []).filter(
                (pm) => pm.id !== methodId
              ),
            }
          : prev
      );

      if (!methodId.startsWith('pm-')) {
        void (async () => {
          const ownerEmail = await resolveOwnerEmail(ownerId);
          if (!ownerEmail) {
            console.error('Gagal hapus payment_method: ownerEmail tidak ditemukan.');
            return;
          }

          const { error } = await supabase
            .from('payment_methods')
            .delete()
            .eq('id', methodId)
            .ilike('owner_email', ownerEmail);

          if (error) {
            console.error('Gagal menghapus metode pembayaran:', error);
            return;
          }
          console.log('Berhasil menghapus payment_methods di Supabase:', methodId);
        })();
      }

      return true;
    },
    [resolveOwnerEmail]
  );

  const value = useMemo(
    () => ({
      adminUsers,
      currentAdmin,
      isReady,
      login,
      register,
      logout,
      getAdminById,
      getAdminByEmail,
      getAdminBySlug,
      updateShippingSettings,
      updateStoreProfile,
      addPaymentMethod,
      updatePaymentMethod,
      deletePaymentMethod,
    }),
    [
      adminUsers,
      currentAdmin,
      isReady,
      login,
      register,
      logout,
      getAdminById,
      getAdminByEmail,
      getAdminBySlug,
      updateShippingSettings,
      updateStoreProfile,
      addPaymentMethod,
      updatePaymentMethod,
      deletePaymentMethod,
    ]
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth harus digunakan di dalam AdminAuthProvider');
  }
  return ctx;
}