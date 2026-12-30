import { AppError } from '../../../lib/errors.js';
import { getSupabaseAdmin } from '../../../lib/supabase.js';

function unavailable() {
  return new AppError('internal_error', 'No se pudo consultar el almacenamiento. Intenta de nuevo.', 503);
}

export async function checkEvidenceObject(tenant: string, path: string) {
  const prefix = tenant + '/standards/';
  if (!path?.startsWith(prefix) || !/^[\w.-]+\.pdf$/i.test(path.slice(prefix.length))) {
    throw new AppError('bad_request', 'La ruta no corresponde a un PDF de estándares de esta empresa.', 400);
  }
  const client = getSupabaseAdmin();
  if (!client) throw unavailable();
  const { data, error } = await client.storage.from('sst-evidence').info(path)
    .catch(() => { throw unavailable(); });
  if (error) {
    if (error.statusCode === 'NoSuchKey' || error.statusCode === '404' ||
        (error.status === 404 && error.statusCode !== 'NoSuchBucket')) {
      throw new AppError('not_found', 'El archivo no se encontró en el almacenamiento.', 404);
    }
    throw unavailable();
  }
  if (!data || typeof data.size !== 'number' || !Number.isSafeInteger(data.size)) throw unavailable();
  if (data.size <= 0 || data.contentType?.split(';')[0]?.trim().toLowerCase() !== 'application/pdf') {
    throw new AppError('bad_request', 'El archivo está vacío o no está registrado como PDF.', 422);
  }
  return { bytes: data.size };
}
