import { supabase } from '../../lib/supabase';
import type { SignedUploadUrl } from '../api/tenantApi';

export type AllowedMime =
  | 'application/pdf'
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp';

export function allowedMime(file: File): AllowedMime | null {
  switch (file.type) {
    case 'application/pdf':
    case 'image/png':
    case 'image/jpeg':
    case 'image/webp':
      return file.type;
    default:
      return null;
  }
}

export async function uploadFileToSignedUrl(
  upload: SignedUploadUrl,
  file: File,
): Promise<void> {
  const { error } = await supabase.storage
    .from(upload.bucket)
    .uploadToSignedUrl(upload.path, upload.token, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw new Error(error.message);
  }
}
