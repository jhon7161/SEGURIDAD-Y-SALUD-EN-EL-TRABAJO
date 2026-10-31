import { AppError } from './errors.js';

/**
 * Evita que un registro de una empresa apunte a un archivo de otra empresa
 * o a una carpeta arbitraria del storage.
 */
export function assertTenantStoragePath(
  tenantId: string,
  path: string | null | undefined,
  expectedPrefix?: string,
): void {
  if (!path) return;
  const expected = expectedPrefix ?? `${tenantId}/`;
  if (!path.startsWith(expected)) {
    throw new AppError(
      'bad_request',
      'La ruta del archivo no corresponde a la empresa o al registro',
      400,
    );
  }
}
