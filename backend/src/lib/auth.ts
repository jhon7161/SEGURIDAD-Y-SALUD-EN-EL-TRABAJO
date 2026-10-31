import type { FastifyRequest } from 'fastify';
import { AppError } from './errors.js';
import { verifyAccessToken } from './jwt.js';
import { isPlatformAdminUser } from '../modules/auth/context.js';

export async function authenticate(request: FastifyRequest): Promise<void> {
  const header = request.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    throw new AppError('unauthorized', 'Falta el token Bearer', 401);
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError('unauthorized', 'El token Bearer está vacío', 401);
  }

  request.auth = await verifyAccessToken(token);
}

export async function requirePlatformAdmin(
  request: FastifyRequest,
): Promise<void> {
  if (!request.auth) {
    throw new AppError('unauthorized', 'No autenticado', 401);
  }
  // Rechazo rápido por claim para no tocar la BD con tokens no-plataforma.
  if (!request.auth.claims.platform_admin) {
    throw new AppError(
      'forbidden',
      'Se requiere un superadministrador de plataforma',
      403,
    );
  }
  const allowed = await isPlatformAdminUser(request.server.db, {
    userId: request.auth.userId,
    requestId: request.id,
  });
  if (!allowed) {
    throw new AppError(
      'forbidden',
      'Se requiere un superadministrador de plataforma',
      403,
    );
  }
}

export function requireTenant(request: FastifyRequest): string {
  const tenantId = request.auth?.claims.tenant_id;
  if (!tenantId) {
    throw new AppError(
      'forbidden',
      'Se requiere un contexto de empresa',
      403,
    );
  }
  return tenantId;
}

export function requirePermission(
  request: FastifyRequest,
  permission: string,
): void {
  if (!request.auth?.claims.permissions?.includes(permission)) {
    throw new AppError(
      'forbidden',
      `No tiene el permiso requerido: ${permission}`,
      403,
    );
  }
}
