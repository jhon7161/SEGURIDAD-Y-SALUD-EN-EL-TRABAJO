import { useState, type FormEvent } from 'react';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { errorMessage } from '../../lib/api';
import { Brand } from '../../components/Brand';
import { PrimeClaim } from '../../components/PrimeClaim';
import { Alert } from '../../components/Alert';
import { signIn, type AuthContext } from './authSlice';

function loginDestination(
  context: AuthContext,
  requestedPath: string | null,
): string {
  if (context.platform_admin) return '/plataforma';
  if ((context.roles ?? []).includes('auditor')) {
    return '/app/sst/cumplimiento/auditoria';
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

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const status = useAppSelector((state) => state.auth.status);
  const session = useAppSelector((state) => state.auth.session);
  const context = useAppSelector((state) => state.auth.context);

  const state = location.state as { from?: unknown } | null;
  const requestedPath: string | null =
    typeof state?.from === 'string'
      ? state.from
      : searchParams.get('from');
  const addingAccount = searchParams.get('agregar') === '1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (session && status === 'authenticated' && !addingAccount) {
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

  return (
    <main className="auth-shell">
      <section className="auth-hero">
        <div className="auth-brand-lockup">
          <Brand />
          <PrimeClaim />
        </div>

        <div className="auth-hero-copy">
          <span className="eyebrow">Gestión integral</span>
          <h1>Todo tu talento humano, la seguridad y la nómina en un solo lugar.</h1>
          <p>
            Gestiona personas, cumplimiento SST, dotación y nómina con
            trazabilidad y aislamiento estricto por empresa.
          </p>

          <ul className="auth-points">
            <li>
              <span className="point-check" aria-hidden="true">
                ✓
              </span>
              Multiempresa con datos separados por empresa y sede.
            </li>
            <li>
              <span className="point-check" aria-hidden="true">
                ✓
              </span>
              Perfiles, EMO, EPP, comités y estabilidad laboral.
            </li>
            <li>
              <span className="point-check" aria-hidden="true">
                ✓
              </span>
              Roles, permisos y auditoría desde el primer día.
            </li>
          </ul>
        </div>

        <p className="auth-hero-foot">
          OPTIMUS · Plataforma integral de gestión humana
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">Acceso privado</span>
          <h2>Inicia sesión</h2>
          <p className="auth-subtitle">
            {addingAccount
              ? 'Inicia sesión con otra cuenta. La cuenta actual quedará guardada en este navegador para poder cambiar entre ellas.'
              : 'Usa la cuenta de plataforma o la cuenta de tu empresa.'}
          </p>

          {addingAccount && (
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
                  <span className="spinner spinner--small" aria-hidden="true" />
                  Validando…
                </>
              ) : (
                'Entrar'
              )}
            </button>

            <p className="form-note">
              Si olvidaste tu contraseña, pide a tu administrador que la
              restablezca. No se envían enlaces de recuperación por correo.
            </p>
          </form>

          <p className="auth-note">
            Acceso de plataforma: la cuenta se crea directamente y no requiere
            invitación por correo. Si eres administrador o colaborador de una
            empresa, usa el enlace de activación que recibiste. Si tienes una
            contraseña temporal, cámbiala al ingresar.
          </p>
        </div>

        <p className="auth-legal">
          © 2026 OPTIMUS · Acceso restringido a usuarios autorizados
        </p>
      </section>
    </main>
  );
}
