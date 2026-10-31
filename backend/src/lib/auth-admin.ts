import { AppError } from './errors.js';
import { getSupabaseAdmin } from './supabase.js';

export const MIN_PASSWORD_LENGTH = 8;

function adminClient() {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    throw new AppError(
      'auth_not_configured',
      'SUPABASE_SERVICE_ROLE_KEY no está configurada: no se pueden crear usuarios',
      500,
    );
  }
  return supabase;
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  const supabase = adminClient();
  const target = email.trim().toLowerCase();
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) {
      throw new AppError(
        'auth_unavailable',
        'No se pudo consultar los usuarios de autenticación',
        502,
      );
    }
    const found = data.users.find(
      (user) => user.email?.toLowerCase() === target,
    );
    if (found) return found.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

export interface AuthUserResult {
  userId: string;
  created: boolean;
}

/**
 * Crea el usuario de Auth con correo confirmado y la contraseña indicada.
 * Si el correo ya existe y `allowExisting` es true (solo superadmin), actualiza
 * su contraseña. En otro caso rechaza, para que una empresa nunca cambie la
 * contraseña de una cuenta ajena.
 */
export async function upsertAuthUser(
  input: {
    email: string;
    password: string;
    fullName: string;
  },
  options: { allowExisting?: boolean } = {},
): Promise<AuthUserResult> {
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      'bad_request',
      `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
      400,
    );
  }

  const supabase = adminClient();
  const email = input.email.trim().toLowerCase();

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.fullName },
  });

  if (!error && data.user) {
    return { userId: data.user.id, created: true };
  }

  const existingId = await findUserIdByEmail(email);
  if (!existingId) {
    throw new AppError(
      'bad_request',
      `No se pudo crear el usuario: ${error?.message ?? 'respuesta vacía'}`,
      400,
    );
  }

  if (!options.allowExisting) {
    throw new AppError(
      'conflict',
      'Ya existe una cuenta con ese correo. Si es el mismo usuario, pide que inicie sesión con su contraseña.',
      409,
    );
  }

  await setAuthUserPassword(existingId, input.password);
  // Mantener el nombre actualizado sin tocar otros metadatos.
  await adminClient().auth.admin.updateUserById(existingId, {
    user_metadata: { full_name: input.fullName },
  });
  return { userId: existingId, created: false };
}

export async function setAuthUserPassword(
  userId: string,
  password: string,
): Promise<void> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      'bad_request',
      `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
      400,
    );
  }
  const { error } = await adminClient().auth.admin.updateUserById(userId, {
    password,
    email_confirm: true,
  });
  if (error) {
    throw new AppError(
      'bad_request',
      `No se pudo actualizar la contraseña: ${error.message}`,
      400,
    );
  }
}

export async function deleteAuthUser(userId: string): Promise<void> {
  const { error } = await adminClient().auth.admin.deleteUser(userId);
  if (error) {
    // No interrumpimos el flujo principal, pero dejamos traza para limpieza manual.
    console.error(`[auth-admin] No se pudo borrar un usuario de Auth: ${error.message}`);
  }
}
