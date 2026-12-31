import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Session, User } from '@supabase/supabase-js';
import { ApiError, apiFetch } from '../../lib/api';
import { supabase } from '../../lib/supabase';

export interface AuthContext {
  user_id: string;
  tenant_id: string | null;
  tenant_slug: string | null;
  membership_id: string | null;
  roles: string[];
  permissions: string[];
  site_ids: string[];
  tenant_wide: boolean;
  employee_id: string | null;
  can_review_requests: boolean;
  enabled_features: string[];
  billing_status: string | null;
  read_only: boolean;
  platform_admin: boolean;
}

interface AuthPayload {
  session: Session;
  context: AuthContext;
}

interface SignInInput {
  email: string;
  password: string;
}

interface AuthState {
  status: 'idle' | 'loading' | 'authenticated' | 'anonymous';
  session: Session | null;
  context: AuthContext | null;
  accounts: StoredAccount[];
  error: string | null;
}

const initialState: AuthState = {
  status: 'idle',
  session: null,
  context: null,
  accounts: [],
  error: null,
};

/** Cuenta guardada para poder tener varias sesiones en el mismo navegador. */
export interface StoredAccount {
  userId: string;
  email: string;
  fullName: string;
  session: Session;
  context: AuthContext;
}

const ACCOUNTS_STORAGE_KEY = 'vamostio-accounts-v1';

function loadStoredAccounts(): StoredAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredAccount =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as StoredAccount).userId === 'string' &&
        typeof (item as StoredAccount).email === 'string' &&
        typeof (item as StoredAccount).session === 'object' &&
        typeof (item as StoredAccount).context === 'object',
    );
  } catch {
    return [];
  }
}

function persistAccounts(accounts: StoredAccount[]): void {
  try {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Almacenamiento lleno o bloqueado; se omite sin romper la sesión.
  }
}

function accountFrom(
  session: Session,
  context: AuthContext,
): StoredAccount {
  return {
    userId: session.user.id,
    email: session.user.email ?? '',
    fullName:
      typeof session.user.user_metadata?.full_name === 'string'
        ? session.user.user_metadata.full_name
        : '',
    session,
    context,
  };
}

function upsertAccount(
  accounts: StoredAccount[],
  session: Session,
  context: AuthContext,
): StoredAccount[] {
  const next = accountFrom(session, context);
  return [next, ...accounts.filter((account) => account.userId !== next.userId)];
}

function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'El correo todavía no está confirmado.';
  }
  if (normalized.includes('too many requests')) {
    return 'Demasiados intentos. Espera unos minutos y vuelve a intentar.';
  }
  if (normalized.includes('user not found')) {
    return 'No existe una cuenta con ese correo.';
  }

  return message;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Contexto de respaldo a partir de los claims del JWT.
 *
 * Se usa solo si /v1/auth/context falla por un problema transitorio (red,
 * CORS, 5xx). Así una caída momentánea de la API no cierra la sesión del
 * usuario. La sesión solo se cierra si el token es realmente inválido (401).
 */
function contextFromToken(token: string): AuthContext {
  const payload = decodeJwtPayload(token);
  return {
    user_id: asNullableString(payload?.sub) ?? '',
    tenant_id: asNullableString(payload?.tenant_id),
    tenant_slug: null,
    membership_id: asNullableString(payload?.membership_id),
    roles: asStringArray(payload?.roles),
    permissions: asStringArray(payload?.permissions),
    site_ids: asStringArray(payload?.site_ids),
    tenant_wide: Boolean(payload?.tenant_wide),
    employee_id: asNullableString(payload?.employee_id),
    can_review_requests: false,
    enabled_features: asStringArray(payload?.enabled_features),
    billing_status: asNullableString(payload?.billing_status),
    read_only: Boolean(payload?.read_only),
    platform_admin: Boolean(payload?.platform_admin),
  };
}

async function fetchContext(session: Session): Promise<AuthPayload> {
  const context = await apiFetch<AuthContext>(
    '/v1/auth/context',
    session.access_token,
  );
  return { session, context };
}

async function fetchContextWithRetry(session: Session): Promise<AuthPayload> {
  try {
    return await fetchContext(session);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      throw error;
    }

    // El token pudo vencer justo mientras se refrescaba la sesión. Se
    // reintenta una vez con el token renovado.
    const refreshed = await supabase.auth.refreshSession();
    if (refreshed.error || !refreshed.data.session) {
      throw error;
    }
    return fetchContext(refreshed.data.session);
  }
}

async function resolveAuthPayload(
  session: Session,
): Promise<AuthPayload | null> {
  try {
    return await fetchContextWithRetry(session);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    // Error transitorio: la sesión sigue siendo válida. Se usa el contexto
    // de los claims para no expulsar al usuario de la aplicación.
    return { session, context: contextFromToken(session.access_token) };
  }
}

export const loadSession = createAsyncThunk<
  AuthPayload | null,
  void,
  { rejectValue: string }
>('auth/loadSession', async (_, { rejectWithValue }) => {
  const { data, error } = await supabase.auth.getSession();

  if (error) return rejectWithValue(error.message);
  if (!data.session) return null;

  return resolveAuthPayload(data.session);
});

export const signIn = createAsyncThunk<
  AuthPayload,
  SignInInput,
  { rejectValue: string }
>('auth/signIn', async (input, { rejectWithValue }) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });

  if (error || !data.session) {
    return rejectWithValue(
      translateAuthError(error?.message ?? 'No se pudo iniciar sesión.'),
    );
  }

  const resolved = await resolveAuthPayload(data.session);
  if (!resolved) {
    return rejectWithValue(
      'La sesión no es válida para la API. Intenta iniciar sesión de nuevo.',
    );
  }
  return resolved;
});

export const signUp = createAsyncThunk<
  AuthPayload,
  SignInInput,
  { rejectValue: string }
>('auth/signUp', async (input, { rejectWithValue }) => {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
  });

  if (error) {
    return rejectWithValue(
      translateAuthError(error.message ?? 'No se pudo crear la cuenta.'),
    );
  }

  // Sin sesión inmediata: Supabase pidió confirmación por correo.
  if (!data.session) {
    return rejectWithValue(
      'Revisa tu correo para confirmar la cuenta antes de continuar.',
    );
  }

  const resolved = await resolveAuthPayload(data.session);
  if (!resolved) {
    return rejectWithValue(
      'La cuenta se creó, pero la API no pudo validar la sesión. Intenta iniciar sesión.',
    );
  }
  return resolved;
});

export const signOut = createAsyncThunk('auth/signOut', async () => {
  await supabase.auth.signOut();
});

export const switchAccount = createAsyncThunk<
  AuthPayload,
  string,
  { state: { auth: AuthState }; rejectValue: string }
>('auth/switchAccount', async (userId, { getState, rejectWithValue }) => {
  const account = getState().auth.accounts.find(
    (item) => item.userId === userId,
  );
  if (!account) {
    return rejectWithValue(
      'La cuenta ya no está disponible. Inicia sesión de nuevo.',
    );
  }

  const { error } = await supabase.auth.setSession({
    access_token: account.session.access_token,
    refresh_token: account.session.refresh_token,
  });
  if (error) {
    return rejectWithValue(
      'No se pudo cambiar a esa cuenta. Inicia sesión de nuevo.',
    );
  }

  const resolved = await resolveAuthPayload(account.session);
  if (!resolved) {
    return rejectWithValue(
      'La sesión de esa cuenta expiró. Inicia sesión de nuevo.',
    );
  }
  return resolved;
});

export const signOutCurrent = createAsyncThunk<
  void,
  void,
  { state: { auth: AuthState } }
>('auth/signOutCurrent', async (_, { getState }) => {
  const { auth } = getState();
  const activeId = auth.session?.user.id;
  const remaining = auth.accounts.filter(
    (account) => account.userId !== activeId,
  );
  persistAccounts(remaining);

  if (remaining.length > 0) {
    const next = remaining[0]!;
    await supabase.auth.setSession({
      access_token: next.session.access_token,
      refresh_token: next.session.refresh_token,
    });
  } else {
    await supabase.auth.signOut();
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearSession(state) {
      state.status = 'anonymous';
      state.session = null;
      state.context = null;
      state.accounts = [];
      state.error = null;
      persistAccounts([]);
    },
    clearError(state) {
      state.error = null;
    },
    updateSessionUser(state, action: PayloadAction<User>) {
      if (!state.session || state.session.user.id !== action.payload.id) return;
      state.session.user = action.payload;
      if (state.context) {
        state.accounts = upsertAccount(state.accounts, state.session, state.context);
        persistAccounts(state.accounts);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadSession.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadSession.fulfilled, (state, action) => {
        if (!action.payload) {
          state.status = 'anonymous';
          state.session = null;
          state.context = null;
          return;
        }

        state.status = 'authenticated';
        state.session = action.payload.session;
        state.context = action.payload.context;
        state.accounts = upsertAccount(
          loadStoredAccounts(),
          action.payload.session,
          action.payload.context,
        );
        persistAccounts(state.accounts);
      })
      .addCase(loadSession.rejected, (state, action) => {
        state.status = 'anonymous';
        state.session = null;
        state.context = null;
        state.error = action.payload ?? 'No se pudo cargar la sesión.';
      })
      .addCase(signIn.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(signIn.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.session = action.payload.session;
        state.context = action.payload.context;
        state.error = null;
        state.accounts = upsertAccount(
          state.accounts,
          action.payload.session,
          action.payload.context,
        );
        persistAccounts(state.accounts);
      })
      .addCase(signIn.rejected, (state, action) => {
        state.status = 'anonymous';
        state.session = null;
        state.context = null;
        state.error = action.payload ?? 'No se pudo iniciar sesión.';
      })
      .addCase(signUp.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(signUp.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.session = action.payload.session;
        state.context = action.payload.context;
        state.error = null;
        state.accounts = upsertAccount(
          state.accounts,
          action.payload.session,
          action.payload.context,
        );
        persistAccounts(state.accounts);
      })
      .addCase(signUp.rejected, (state, action) => {
        state.status = 'anonymous';
        state.session = null;
        state.context = null;
        state.error = action.payload ?? 'No se pudo crear la cuenta.';
      })
      .addCase(signOut.fulfilled, (state) => {
        state.status = 'anonymous';
        state.session = null;
        state.context = null;
        state.accounts = [];
        state.error = null;
        persistAccounts([]);
      })
      .addCase(switchAccount.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.session = action.payload.session;
        state.context = action.payload.context;
        state.error = null;
        state.accounts = upsertAccount(
          state.accounts,
          action.payload.session,
          action.payload.context,
        );
        persistAccounts(state.accounts);
      })
      .addCase(switchAccount.rejected, (state, action) => {
        state.error = action.payload ?? 'No se pudo cambiar de cuenta.';
      })
      .addCase(signOutCurrent.fulfilled, (state) => {
        const remaining = loadStoredAccounts();
        if (remaining.length > 0) {
          const next = remaining[0]!;
          state.status = 'authenticated';
          state.session = next.session;
          state.context = next.context;
          state.accounts = remaining;
          state.error = null;
        } else {
          state.status = 'anonymous';
          state.session = null;
          state.context = null;
          state.accounts = [];
          state.error = null;
        }
      });
  },
});

export const { clearSession, clearError, updateSessionUser } = authSlice.actions;
export default authSlice.reducer;
