import { supabase } from './supabase';

const BUCKET_NAME = 'product-images';
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export async function uploadProductImage(
  file: File,
  ownerEmail: string
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!file.type.startsWith('image/')) {
    return { ok: false, error: 'File harus berupa gambar (JPG, PNG, atau WebP).' };
  }
  if (file.size > MAX_SIZE_BYTES) {
    return { ok: false, error: 'Ukuran gambar maksimal 2 MB.' };
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeOwner = ownerEmail.trim().toLowerCase().replace(/[^a-z0-9]/g, '-');
  const filePath = `${safeOwner}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    return { ok: false, error: uploadError.message };
  }

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);
  return { ok: true, url: data.publicUrl };
}