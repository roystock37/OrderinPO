import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ADMIN_ACCOUNTS_STORAGE_KEY,
  ADMIN_REGISTER_CODE,
  ADMIN_SESSION_STORAGE_KEY,
} from '../lib/config';
import { createUniqueStoreSlug } from '../lib/format';
import { INITIAL_ADMIN_USERS } from '../lib/mock-data';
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
        const shippingFee =
          typeof item.shippingFee === 'number' && Number.isFinite(item.shippingFee) && item.shippingFee >= 0
            ? Math.round(item.shippingFee)
            : demo?.shippingFee ?? 5000;
        const freeShippingMinQty =
          typeof item.freeShippingMinQty === 'number' &&
          Number.isFinite(item.freeShippingMinQty) &&
          item.freeShippingMinQty >= 0
            ? Math.round(item.freeShippingMinQty)
            : demo?.freeShippingMinQty ?? 5;
        const isFreeShippingActive =
          typeof item.isFreeShippingActive === 'boolean'
            ? item.isFreeShippingActive
            : demo?.isFreeShippingActive ?? true;
        return {
          ...item,
          storeSlug,
          storeAddress:
            typeof item.storeAddress === 'string'
              ? item.storeAddress
              : demo?.storeAddress ?? '',
          storeCity:
            typeof item.storeCity === 'string'
              ? item.storeCity
              : demo?.storeCity,
          storeMapsUrl:
            typeof item.storeMapsUrl === 'string'
              ? item.storeMapsUrl
              : demo?.storeMapsUrl,
          pickupHours:
            typeof item.pickupHours === 'string'
              ? item.pickupHours
              : demo?.pickupHours,
          shippingFee,
          freeShippingMinQty,
          isFreeShippingActive,
          paymentMethods,
        };
      });
    // Pastikan akun demo default tetap tersedia agar pengujian selalu mudah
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
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>(() =>
    loadStoredAccounts()
  );
  const [sessionAdminId, setSessionAdminId] = useState<string | null>(() =>
    loadStoredSessionId()
  );
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ADMIN_ACCOUNTS_STORAGE_KEY,
        JSON.stringify(adminUsers)
      );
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

  useEffect(() => {
    setIsReady(true);
  }, []);

  const currentAdmin = useMemo(() => {
    if (!sessionAdminId) return null;
    return adminUsers.find((u) => u.id === sessionAdminId) ?? null;
  }, [adminUsers, sessionAdminId]);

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
      const normalized = ownerEmail.trim().toLowerCase();
      if (!normalized) return false;
      const cleanFee = Math.max(0, Math.round(input.shippingFee));
      const cleanMinQty = Math.max(0, Math.round(input.freeShippingMinQty));
      if (!Number.isFinite(cleanFee) || !Number.isFinite(cleanMinQty)) {
        return false;
      }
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
      return true;
    },
    []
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
      if (!normalized) return false;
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
      return true;
    },
    []
  );

  const login = useCallback(
    (email: string, password: string): AuthResult | AuthError => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
      }

      const account = adminUsers.find(
        (u) => u.email.toLowerCase() === normalizedEmail
      );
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
      const alreadyExists = adminUsers.some(
        (u) => u.email.toLowerCase() === email
      );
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
    setSessionAdminId(null);
  }, []);

  const addPaymentMethod = useCallback(
    (
      ownerId: string,
      input: Omit<StorePaymentMethod, 'id'>
    ): StorePaymentMethod | null => {
      if (!ownerId) return null;
      const newMethod: StorePaymentMethod = {
        id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      return newMethod;
    },
    []
  );

  const updatePaymentMethod = useCallback(
    (
      ownerId: string,
      methodId: string,
      input: Omit<StorePaymentMethod, 'id'>
    ): boolean => {
      if (!ownerId || !methodId) return false;
      setAdminUsers((prev) =>
        prev.map((admin) =>
          admin.id === ownerId
            ? {
                ...admin,
                paymentMethods: (admin.paymentMethods ?? []).map((pm) =>
                  pm.id === methodId
                    ? {
                        ...pm,
                        type: input.type,
                        provider: input.provider.trim(),
                        accountNumber: input.accountNumber.trim(),
                        accountName: input.accountName.trim(),
                        note: input.note?.trim() || undefined,
                      }
                    : pm
                ),
              }
            : admin
        )
      );
      return true;
    },
    []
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
      return true;
    },
    []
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
