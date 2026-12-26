import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  signOut,
  signOutCurrent,
  switchAccount,
} from '../features/auth/authSlice';
import { platformApi } from '../features/api/platformApi';
import { tenantApi, useGetMyPhotoQuery } from '../features/api/tenantApi';
import { Brand } from './Brand';
import { PrimeClaim } from './PrimeClaim';

interface AppHeaderProps {
  surface: 'platform' | 'tenant';
  tools?: ReactNode;
  modules?: ReactNode;
  companyName?: string;
}

export function AppHeader({
  surface,
  tools,
  companyName,
  modules,
}: AppHeaderProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const session = useAppSelector((state) => state.auth.session);
  const context = useAppSelector((state) => state.auth.context);
  const accounts = useAppSelector((state) => state.auth.accounts);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const { data: myPhoto } = useGetMyPhotoQuery(undefined, {
    skip: surface !== 'tenant' || !context?.employee_id,
  });

  const email = session?.user.email ?? '';
  const activeUserId = session?.user.id ?? null;
  const initial = email.slice(0, 1).toUpperCase() || 'V';
  const avatarUrl = myPhoto?.photo_url ?? null;
  const surfaceLabel = surface === 'platform' ? 'Plataforma' : 'Empresa';
  const returnTo = `${location.pathname}${location.search}`;

  async function handleSignOutAll() {
    setBusy('all');
    try {
      await dispatch(signOut()).unwrap();
      navigate('/login', { replace: true });
    } finally {
      setBusy(null);
      setMenuOpen(false);
    }
  }

  async function handleSignOutCurrent() {
    setBusy('current');
    setSwitchError(null);
    const hasOtherAccounts = accounts.some(
      (account) => account.userId !== activeUserId,
    );
    try {
      await dispatch(signOutCurrent()).unwrap();
      dispatch(platformApi.util.resetApiState());
      dispatch(tenantApi.util.resetApiState());
      if (hasOtherAccounts) {
        navigate('/', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    } catch (switchFailure) {
      setSwitchError(
        switchFailure instanceof Error
          ? switchFailure.message
          : 'No se pudo cerrar la sesión.',
      );
    } finally {
      setBusy(null);
      setMenuOpen(false);
    }
  }

  async function handleSwitch(userId: string) {
    setBusy(userId);
    setSwitchError(null);
    try {
      const result = await dispatch(switchAccount(userId)).unwrap();
      dispatch(platformApi.util.resetApiState());
      dispatch(tenantApi.util.resetApiState());
      setMenuOpen(false);
      navigate(result.context.platform_admin ? '/plataforma' : '/app', {
        replace: true,
      });
    } catch (switchFailure) {
      setSwitchError(
        switchFailure instanceof Error
          ? switchFailure.message
          : 'No se pudo cambiar de cuenta.',
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="app-header-brand">
          <Brand compact />
          <span className="header-divider" aria-hidden="true" />
          <span className="header-surface" title={companyName}>
            {companyName || surfaceLabel}
          </span>
          <PrimeClaim compact />
        </div>

        {modules}
        <div className="app-header-user">
          {tools}
          {switchError && (
            <span className="header-error" role="alert">
              {switchError}
            </span>
          )}
          <Link
            className="header-link"
            to="/cambiar-contrasena"
            state={{ from: returnTo }}
          >
            Cambiar contraseña
          </Link>
          <button
            type="button"
            className="header-link"
            disabled={busy !== null}
            onClick={() => void handleSignOutCurrent()}
          >
            {busy === 'current' ? 'Cerrando…' : 'Cerrar sesión'}
          </button>

          <div className="account-menu">
            <button
              type="button"
              className="account-menu-toggle"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-label={`Opciones de cuenta ${initial} ${email || 'Sin sesión'}`}
              aria-haspopup="menu"
            >
              <span className="avatar" aria-hidden="true">
                <span className="avatar-initial">{initial}</span>
                {avatarUrl && failedAvatar !== avatarUrl && (
                  <img
                    src={avatarUrl}
                    alt=""
                    onError={() => setFailedAvatar(avatarUrl)}
                  />
                )}
              </span>
              <span className="header-email" title={email}>
                {email || 'Sin sesión'}
              </span>
              <span className="account-menu-caret" aria-hidden="true">
                ▾
              </span>
            </button>

            {menuOpen && (
              <div className="account-menu-list" role="menu">
                <div className="account-menu-title">
                  Cuentas en este navegador
                </div>
                {accounts.map((account) => (
                  <button
                    key={account.userId}
                    type="button"
                    role="menuitem"
                    className={`account-item${
                      account.userId === activeUserId
                        ? ' account-item--active'
                        : ''
                    }`}
                    disabled={busy !== null}
                    onClick={() => void handleSwitch(account.userId)}
                  >
                    <span className="account-item-avatar" aria-hidden="true">
                      {(account.email || 'V').slice(0, 1).toUpperCase()}
                    </span>
                    <span className="account-item-info">
                      <span className="account-item-email">
                        {account.email}
                      </span>
                      <span className="account-item-meta">
                        {account.fullName || 'Sin nombre'}
                      </span>
                    </span>
                    {account.userId === activeUserId ? (
                      <span className="badge badge--active">Actual</span>
                    ) : (
                      <span className="account-item-switch">
                        {busy === account.userId ? 'Cambiando…' : 'Cambiar'}
                      </span>
                    )}
                  </button>
                ))}

                <div className="account-menu-actions">
                  <Link
                    className="account-menu-button account-password-link"
                    role="menuitem"
                    to="/cambiar-contrasena"
                    state={{ from: returnTo }}
                    onClick={() => setMenuOpen(false)}
                  >
                    Cambiar contraseña
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    className="account-menu-button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/login?agregar=1');
                    }}
                  >
                    Agregar otra cuenta
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="account-menu-button"
                    disabled={busy !== null}
                    onClick={() => void handleSignOutCurrent()}
                  >
                    {busy === 'current'
                      ? 'Cerrando…'
                      : 'Cerrar sesión de esta cuenta'}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="account-menu-button account-menu-button--danger"
                    disabled={busy !== null}
                    onClick={() => void handleSignOutAll()}
                  >
                    {busy === 'all' ? 'Cerrando…' : 'Cerrar todas las sesiones'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
