import { createHash } from 'node:crypto';
import { decodeJwt, jwtVerify } from 'jose';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

const claimsSchema = z
  .object({
    sub: z.string().uuid(),
    role: z.string().optional(),
    aud: z.union([z.string(), z.array(z.string())]).optional(),
    tenant_id: z.string().uuid().optional(),
    membership_id: z.string().uuid().optional(),
    roles: z.array(z.string()).optional(),
    permissions: z.array(z.string()).optional(),
    site_ids: z.array(z.string().uuid()).optional(),
    tenant_wide: z.boolean().optional(),
    employee_id: z.string().uuid().nullable().optional(),
    billing_status: z.string().nullable().optional(),
    read_only: z.boolean().optional(),
    platform_admin: z.boolean().optional(),
  })
  .passthrough();

export type AuthClaims = z.infer<typeof claimsSchema>;

export interface AuthContext {
  userId: string;
  claims: AuthClaims;
  token: string;
}

const jwtSecret = env.SUPABASE_JWT_SECRET
  ? new TextEncoder().encode(env.SUPABASE_JWT_SECRET)
  : null;

interface SupabaseAuthUser {
  id: string;
}

/**
 * La validación contra Supabase Auth es una llamada de red por request. La SPA
 * dispara varias peticiones con el mismo token y la API de Auth puede tardar o
 * limitar la tasa, así que se conserva el resultado durante 30 segundos.
 */
const AUTH_CACHE_TTL_MS = 30_000;
const AUTH_CACHE_MAX_ENTRIES = 1_000;
const authCache = new Map<
  string,
  { context: AuthContext; expiresAt: number }
>();

function tokenCacheKey(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function readCachedAuth(token: string): AuthContext | null {
  const key = tokenCacheKey(token);
  const entry = authCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    authCache.delete(key);
    return null;
  }
  return entry.context;
}

function cacheAuth(token: string, context: AuthContext): void {
  authCache.set(tokenCacheKey(token), {
    context,
    expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
  });
  if (authCache.size <= AUTH_CACHE_MAX_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of authCache) {
    if (entry.expiresAt <= now) authCache.delete(key);
  }
  while (authCache.size > AUTH_CACHE_MAX_ENTRIES) {
    const oldest = authCache.keys().next().value;
    if (!oldest) break;
    authCache.delete(oldest);
  }
}

/**
 * Valida el token contra Supabase Auth cuando no hay secreto JWT local.
 * Es el modo de arranque mientras se configura SUPABASE_JWT_SECRET; añade
 * una llamada de red por request, así que en producción conviene usar el
 * secreto local o claves asimétricas con JWKS.
 */
async function verifyWithAuthApi(token: string): Promise<AuthContext> {
  const cached = readCachedAuth(token);
  if (cached) return cached;

  if (!env.SUPABASE_ANON_KEY) {
    throw new AppError(
      'auth_not_configured',
      'La validación de sesiones no está configurada',
      500,
    );
  }

  let response: Response;
  try {
    const baseUrl = env.SUPABASE_URL.replace(/\/+$/, '');
    response = await fetch(`${baseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: env.SUPABASE_ANON_KEY,
      },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new AppError(
      'auth_unavailable',
      'No se pudo validar la sesión con Supabase Auth',
      503,
    );
  }

  if (!response.ok) {
    throw new AppError('unauthorized', 'Token inválido o expirado', 401);
  }

  let user: SupabaseAuthUser;
  try {
    user = (await response.json()) as SupabaseAuthUser;
  } catch {
    throw new AppError(
      'auth_unavailable',
      'Supabase Auth devolvió una respuesta inválida',
      503,
    );
  }

  if (!user.id) {
    throw new AppError('unauthorized', 'Token inválido o expirado', 401);
  }

  try {
    const claims = claimsSchema.parse(decodeJwt(token));
    if (claims.sub !== user.id) {
      throw new AppError(
        'unauthorized',
        'El token no corresponde al usuario autenticado',
        401,
      );
    }
    const context: AuthContext = { userId: claims.sub, claims, token };
    cacheAuth(token, context);
    return context;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('unauthorized', 'Token inválido o expirado', 401);
  }
}

export async function verifyAccessToken(token: string): Promise<AuthContext> {
  if (!jwtSecret) {
    return verifyWithAuthApi(token);
  }

  try {
    const { payload } = await jwtVerify(token, jwtSecret, {
      algorithms: ['HS256'],
      audience: 'authenticated',
    });

    const claims = claimsSchema.parse(payload);
    return { userId: claims.sub, claims, token };
  } catch {
    throw new AppError('unauthorized', 'Token inválido o expirado', 401);
  }
}
