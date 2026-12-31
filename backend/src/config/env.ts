import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

dotenv.config({ path: path.join(backendRoot, '.env.local') });
dotenv.config({ path: path.join(backendRoot, '.env') });

export interface ProductionConfigInput {
  SUPABASE_URL: string;
  APP_PUBLIC_URL: string;
  APP_BASE_DOMAIN: string;
  CORS_ORIGINS: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

function isPublicHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    if (url.hostname.includes('*')) return false;
    return !['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(
      url.hostname,
    );
  } catch {
    return false;
  }
}

export function productionConfigIssues(
  value: ProductionConfigInput,
): string[] {
  const issues: string[] = [];
  if (!isPublicHttpsUrl(value.SUPABASE_URL)) {
    issues.push('SUPABASE_URL debe ser una URL HTTPS pública en producción.');
  }
  if (!isPublicHttpsUrl(value.APP_PUBLIC_URL)) {
    issues.push(
      'APP_PUBLIC_URL debe ser una URL HTTPS pública en producción.',
    );
  }
  const origins = value.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (origins.length === 0) {
    issues.push('CORS_ORIGINS debe declarar al menos un origen HTTPS público.');
  } else if (origins.some((origin) => !isPublicHttpsUrl(origin))) {
    issues.push(
      'CORS_ORIGINS solo puede contener orígenes HTTPS públicos en producción (sin localhost ni HTTP).',
    );
  }
  if (!value.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    issues.push(
      'SUPABASE_SERVICE_ROLE_KEY es obligatoria en producción para gestionar cuentas y restablecimientos.',
    );
  }
  const baseDomain = value.APP_BASE_DOMAIN.trim();
  if (
    !baseDomain ||
    baseDomain.includes('://') ||
    /^(localhost|127\.0\.0\.1)$/i.test(baseDomain)
  ) {
    issues.push(
      'APP_BASE_DOMAIN debe ser un dominio público sin esquema en producción.',
    );
  }
  return issues;
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    // En producción suele ser 0.0.0.0 detrás de un proxy; en desarrollo se
    // recomienda 127.0.0.1 para no exponer el API a la red local.
    HOST: z.string().trim().default('0.0.0.0'),
    SUPABASE_URL: z.url(),
    // Opcional: si no está, la API valida el token contra Supabase Auth
    // usando SUPABASE_ANON_KEY. En producción se recomienda configurarlo.
    SUPABASE_JWT_SECRET: z.string().min(32).optional(),
    DATABASE_URL_APP_BACKEND: z.string().min(1),
    CORS_ORIGINS: z
      .string()
      .default(
        'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174',
      ),
    SUPABASE_ANON_KEY: z.string().optional(),
    // Límite global de peticiones por IP y minuto. 600 permite la navegación
    // normal de la SPA y varias personas detrás de una misma NAT; se eleva en
    // entornos controlados de prueba de carga.
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
    // Requerida para crear y actualizar usuarios en Supabase Auth (Auth admin
    // API) y restablecer contraseñas. NUNCA se expone al frontend.
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
    // Dominio base de producción (sin esquema). Las empresas viven en
    // subdominios: https://<slug>.<APP_BASE_DOMAIN>.
    APP_BASE_DOMAIN: z.string().trim().default('vamostio.com'),
    // URL base donde se sirve el frontend (la SPA). Los enlaces públicos y de
    // login se construyen contra esta URL, porque el frontend se sirve en el
    // dominio principal, no en los subdominios de empresa. En producción debe
    // ser https://<APP_BASE_DOMAIN>; en desarrollo apunta al servidor de Vite.
    APP_PUBLIC_URL: z
      .string()
      .trim()
      .url()
      .default(
        process.env.NODE_ENV === 'production'
          ? 'https://vamostio.com'
          : 'http://localhost:5173',
      ),
    // Canal de correo para alertas de cumplimiento: reservado para un proveedor
    // futuro. Por defecto las alertas son únicamente notificaciones internas.
    COMPLIANCE_EMAIL_ALERTS_ENABLED: z
      .string()
      .optional()
      .transform((value) => value === 'true'),
  })
  .superRefine((value, ctx) => {
    if (!value.SUPABASE_JWT_SECRET && !value.SUPABASE_ANON_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['SUPABASE_JWT_SECRET'],
        message:
          'Se requiere SUPABASE_JWT_SECRET o SUPABASE_ANON_KEY para validar sesiones',
      });
    }
    if (value.NODE_ENV === 'production') {
      for (const message of productionConfigIssues(value)) {
        ctx.addIssue({ code: 'custom', path: ['NODE_ENV'], message });
      }
    }
  });

export const env = envSchema.parse(process.env);

export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export type Env = z.infer<typeof envSchema>;
