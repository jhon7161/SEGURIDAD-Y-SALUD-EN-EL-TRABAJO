import { currentYear as colombiaYear } from '../../lib/year';
import { useState, type FormEvent } from 'react';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { errorMessage } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { Alert } from '../../components/Alert';
import { LoadingScreen } from '../../components/LoadingScreen';
import { tenantApi, useGetPublicTenantLoginQuery } from '../api/tenantApi';
import { platformApi } from '../api/platformApi';
import { signIn, type AuthContext } from './authSlice';
import { AuthHero } from './AuthHero';
import {
  passwordRecoveryErrorMessage,
  passwordRecoveryRedirectTo,
} from './passwordRecovery';

function loginDestination(
  context: AuthContext,
  requestedPath: string | null,
): string {
  if (context.platform_admin) return '/plataforma';
  if ((context.roles ?? []).includes('auditor')) {
    return '/app/sst?seccion=auditoria';
  }
  if (
    requestedPath &&
    requestedPath.startsWith('/') &&
    !requestedPath.startsWith('//') &&
    !requestedPath.startsWith('/login') &&
    !requestedPath.startsWith('/plataforma')
  ) {
    return requestedPath;
  }
  return '/app';
}

const currentYear = colombiaYear;

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { slug } = useParams<{ slug: string }>();
  const validSlug = !!slug && /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(slug);
  const { currentData: company, isFetching, isError } = useGetPublicTenantLoginQuery(
    slug ?? '',
    { skip: !validSlug },
  );
  const [searchParams] = useSearchParams();
  const status = useAppSelector((state) => state.auth.status);
  const session = useAppSelector((state) => state.auth.session);
  const context = useAppSelector((state) => state.auth.context);

  const state = location.state as { from?: unknown } | null;
  const requestedPath: string | null = slug ? null :
    typeof state?.from === 'string'
      ? state.from
      : searchParams.get('from');
  const addingAccount = searchParams.get('agregar') === '1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [recovering, setRecovering] = useState(
    searchParams.get('recuperar') === '1',
  );
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySent, setRecoverySent] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoverySubmitting, setRecoverySubmitting] = useState(false);

  if (slug && isFetching && !company) return <LoadingScreen />;
  if (slug && (!validSlug || isError || company?.slug !== slug)) {
    return (
      <main className="app-shell public-company">
        <div className="panel empty-state">
          <h1>Acceso de empresa no disponible</h1>
          <p>Comprueba el enlace con el administrador o intenta de nuevo más tarde.</p>
          <Link className="button button--primary" to="/login">Ir al acceso general</Link>
        </div>
      </main>
    );
  }

  // La URL solo identifica el portal. La empresa activa la confirma la API
  // a partir de la membresía de la sesión.
  const wrongCompany = slug && session && context?.tenant_slug !== slug;
  if (session && status === 'authenticated' && !addingAccount && !wrongCompany && !submitting) {
    return (
      <Navigate
        to={
          context
            ? loginDestination(context, requestedPath)
            : '/app'
        }
        replace
      />
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Ingresa tu correo y tu contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await dispatch(
        signIn({ email: email.trim(), password }),
      ).unwrap();
      if (session?.user.id !== result.session.user.id ||
          context?.tenant_id !== result.context.tenant_id) {
        dispatch(tenantApi.util.resetApiState());
        dispatch(platformApi.util.resetApiState());
      }
      if (slug && result.context.tenant_slug !== slug) {
        setPassword('');
        return;
      }
      navigate(loginDestination(result.context, requestedPath), {
        replace: true,
      });
    } catch (signInError) {
      setError(
        typeof signInError === 'string'
          ? signInError
          : errorMessage(signInError),
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecoverySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRecoveryError(null);
    const target = recoveryEmail.trim();
    if (!target || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setRecoveryError('Ingresa un correo electrónico válido.');
      return;
    }
    setRecoverySubmitting(true);
    try {
      const { error: recoveryFailure } = await supabase.auth.resetPasswordForEmail(
        target,
        { redirectTo: passwordRecoveryRedirectTo() },
      );
      if (recoveryFailure) {
        setRecoveryError(passwordRecoveryErrorMessage(recoveryFailure));
        return;
      }
      setRecoverySent(true);
    } catch (recoveryFailure) {
      setRecoveryError(passwordRecoveryErrorMessage(recoveryFailure));
    } finally {
      setRecoverySubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <AuthHero />

      <section className="auth-panel">
        <div className="auth-card">
          {recovering ? (
            <>
              <span className="eyebrow">
                {company
                  ? `Recuperación · ${company.display_name}`
                  : 'Recuperación de acceso'}
              </span>
              <h2>Recupera tu contraseña</h2>
              <p className="auth-subtitle">
                Te enviaremos un enlace al correo registrado para que puedas
                definir una contraseña nueva.
              </p>
              {recoverySent ? (
                <>
                  <Alert tone="success" title="Revisa tu correo">
                    Si el correo está registrado, recibirás un enlace para
                    restablecer tu contraseña. Revisa también la carpeta de
                    spam.
                  </Alert>
                  <button
                    type="button"
                    className="button button--primary button--block"
                    onClick={() => {
                      setRecovering(false);
                      setRecoverySent(false);
                    }}
                  >
                    Volver a iniciar sesión
                  </button>
                </>
              ) : (
                <form
                  className="form"
                  onSubmit={handleRecoverySubmit}
                  noValidate
                >
                  <label className="field">
                    <span className="label">Correo electrónico</span>
                    <input
                      className="input"
                      type="email"
                      name="recovery-email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="nombre@empresa.com"
                      value={recoveryEmail}
                      onChange={(event) =>
                        setRecoveryEmail(event.target.value)
                      }
                      disabled={recoverySubmitting}
                      autoFocus
                    />
                  </label>
                  {recoveryError && (
                    <Alert tone="error">{recoveryError}</Alert>
                  )}
                  <button
                    type="submit"
                    className="button button--primary button--block"
                    disabled={recoverySubmitting}
                  >
                    {recoverySubmitting
                      ? 'Enviando…'
                      : 'Enviar enlace de recuperación'}
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--block"
                    onClick={() => {
                      setRecovering(false);
                      setRecoveryError(null);
                    }}
                  >
                    Volver a iniciar sesión
                  </button>
                </form>
              )}
            </>
          ) : (
            <>
              <span className="eyebrow">
                {company
                  ? `Acceso a ${company.display_name}`
                  : 'Acceso a OPTIMUS'}
              </span>
              <h2>Inicia sesión</h2>
              <p className="auth-subtitle">
                {addingAccount
                  ? 'Inicia sesión con otra cuenta. La cuenta actual quedará guardada en este navegador para poder cambiar entre ellas.'
                  : 'Ingresa con el correo asignado por tu administrador.'}
              </p>

              {wrongCompany && (
                <Alert tone="warning">
                  No se pudo confirmar que tu sesión corresponda a esta empresa.
                  Ingresa con la cuenta asignada o{' '}
                  <Link className="link-button" to="/">
                    vuelve a tu cuenta actual
                  </Link>
                  .
                </Alert>
              )}
              {addingAccount && !wrongCompany && (
                <Alert tone="info">
                  Estás agregando una cuenta. Para volver sin cambiar de cuenta,{' '}
                  <Link className="link-button" to="/">
                    continúa con la actual
                  </Link>
                  .
                </Alert>
              )}

              <form className="form" onSubmit={handleSubmit} noValidate>
                <label className="field">
                  <span className="label">Correo electrónico</span>
                  <input
                    className="input"
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="nombre@empresa.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={submitting}
                    autoFocus
                  />
                </label>

                <label className="field">
                  <span className="label">Contraseña</span>
                  <span className="input-with-action">
                    <input
                      className="input"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      placeholder="Tu contraseña"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      className="input-action"
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </span>
                </label>

                {error && <Alert tone="error">{error}</Alert>}

                <button
                  type="submit"
                  className="button button--primary button--block"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <span
                        className="spinner spinner--small"
                        aria-hidden="true"
                      />
                      Validando…
                    </>
                  ) : (
                    'Entrar'
                  )}
                </button>

                <div
                  className="row-actions"
                  style={{ justifyContent: 'flex-end' }}
                >
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      setRecovering(true);
                      setRecoveryEmail(email);
                      setRecoveryError(null);
                      setRecoverySent(false);
                    }}
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>

                <details className="login-help">
                  <summary>¿Necesitas ayuda para ingresar?</summary>
                  <p>
                    Si olvidaste tu contraseña, solicita el enlace de
                    recuperación o pide una contraseña temporal al
                    administrador de tu empresa.
                  </p>
                  <p>
                    Si administras la empresa, solicita el restablecimiento al
                    administrador de la plataforma.
                  </p>
                  <p>
                    Inicia sesión con la contraseña temporal y selecciona{' '}
                    <strong>Cambiar contraseña</strong> en el encabezado o en
                    el menú de tu cuenta.
                  </p>
                </details>
              </form>
            </>
          )}


        </div>

        <p className="auth-legal">
          © {currentYear} OPTIMUS · Acceso restringido a usuarios autorizados
        </p>
      </section>
    </main>
  );
}
