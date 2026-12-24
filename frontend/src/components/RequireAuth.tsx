import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../app/hooks';
import type { AuthContext } from '../features/auth/authSlice';
import { AccessDenied } from './AccessDenied';
import { LoadingScreen } from './LoadingScreen';
import { NoTenantPage } from './NoTenantPage';

export function RequireAuth() {
  const status = useAppSelector((state) => state.auth.status);
  const session = useAppSelector((state) => state.auth.session);
  const location = useLocation();

  if (status === 'idle' || status === 'loading') {
    return <LoadingScreen />;
  }

  if (!session || status !== 'authenticated') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <Outlet />;
}

export function RequirePlatformAdmin() {
  const context = useAppSelector((state) => state.auth.context);

  if (!context?.platform_admin) {
    return <Navigate to="/app" replace />;
  }

  return <Outlet />;
}

export function RequireTenantAccess() {
  const context = useAppSelector((state) => state.auth.context);

  if (context?.platform_admin) {
    return <Navigate to="/plataforma" replace />;
  }

  if (!context?.tenant_id) {
    return <NoTenantPage />;
  }

  return <Outlet />;
}

interface RequirePermissionProps {
  /** Permiso o permisos que debe tener el usuario. */
  permission?: string | string[];
  /** any: basta uno. all: se requieren todos. */
  mode?: 'any' | 'all';
  /**
   * Condición adicional que concede acceso sin un permiso explícito, para
   * casos como el revisor directo de novedades.
   */
  extra?: (context: AuthContext) => boolean;
}

/**
 * Defensa en profundidad del frontend: evita que una URL directa abra una
 * sección para la que el rol no tiene permiso y muestra un 403 claro.
 *
 * No sustituye al backend. La autoridad real sigue siendo la API, que valida
 * el permiso con `tenantDbGuard` y aplica RLS sobre cada fila.
 */
export function RequirePermission({
  permission,
  mode = 'any',
  extra,
}: RequirePermissionProps) {
  const context = useAppSelector((state) => state.auth.context);

  if (!context) {
    return <LoadingScreen />;
  }

  const required = permission
    ? Array.isArray(permission)
      ? permission
      : [permission]
    : [];

  const hasPermission =
    required.length === 0 ||
    (mode === 'all'
      ? required.every((code) => context.permissions.includes(code))
      : required.some((code) => context.permissions.includes(code)));

  if (!hasPermission && !extra?.(context)) {
    return (
      <AccessDenied
        permission={required.length === 1 ? required[0] : undefined}
      />
    );
  }

  return <Outlet />;
}

export function HomeRedirect() {
  const status = useAppSelector((state) => state.auth.status);
  const session = useAppSelector((state) => state.auth.session);
  const context = useAppSelector((state) => state.auth.context);

  if (status === 'idle' || status === 'loading') {
    return <LoadingScreen />;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return (
    <Navigate to={context?.platform_admin ? '/plataforma' : '/app'} replace />
  );
}
