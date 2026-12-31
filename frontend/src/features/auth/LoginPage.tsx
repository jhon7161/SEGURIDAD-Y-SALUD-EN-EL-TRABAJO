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
import { Brand } from '../../components/Brand';
import { PrimeClaim } from '../../components/PrimeClaim';
import { Alert } from '../../components/Alert';
import { LoadingScreen } from '../../components/LoadingScreen';
import { tenantApi, useGetPublicTenantLoginQuery } from '../api/tenantApi';
import { platformApi } from '../api/platformApi';
import { signIn, type AuthContext } from './authSlice';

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

  return (
    <main className="auth-shell">
      <section className="auth-hero">
        <div className="auth-brand-lockup">
          <Brand />
          <PrimeClaim />
        </div>

        <div className="auth-hero-copy">
          <span className="eyebrow">Gestión humana · SG-SST · Nómina</span>
          <h1>Un lugar para<br /><em>cuidar a tu equipo.</em></h1>
          <p>Gestiona la prevención, consulta evidencias y acompaña a las personas de tu empresa.</p>
        </div>
        <svg className="auth-landscape" viewBox="0 0 800 380" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="sun" x2="0" y2="1"><stop stopColor="#ffda90"/><stop offset="1" stopColor="#ff976b"/></linearGradient>
            <linearGradient id="hill" x2="1" y2=".4"><stop stopColor="#16a79c"/><stop offset="1" stopColor="#066180"/></linearGradient>
          </defs>
          <g fill="none" stroke="#b5f9eb" opacity=".24">
            {[110,135,165,202].map(r => <circle key={r} cx="572" cy="189" r={r}/>)}
          </g>
          <circle cx="572" cy="189" r="83" fill="url(#sun)"/>
          <path fill="#328b99" d="M0 158 124 99 218 162 254 146 416 223 501 190 552 208 764 97 800 109V380H0Z"/>
          <path fill="url(#hill)" d="M0 194Q150 143 313 220T604 218L800 127V380H0Z"/>
          <path fill="#094664" d="M0 246Q133 161 354 260T800 200V380H0Z"/>
          <path fill="#082e49" d="M0 272Q111 349 413 288T800 266V380H0Z"/>
          <path fill="#70e3cc" d="M537 212C350 243 611 254 444 274S204 313 311 380H436C225 310 442 303 513 281S427 242 537 212Z"/>
          <path stroke="#d2fff1" strokeWidth="3" fill="none" d="M292 106l14 7 14-10m30-21 9 6 10-8m-110 64 9 4 9-7"/>
        </svg>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">{company ? `Acceso a ${company.display_name}` : 'Acceso a OPTIMUS'}</span>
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
              <Link className="link-button" to="/">vuelve a tu cuenta actual</Link>.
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
                  className="input-action" aria-pressed={showPassword}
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

            <details className="login-help">
              <summary>¿Necesitas ayuda para ingresar?</summary>
              <p>Si olvidaste tu contraseña, solicita una contraseña temporal al administrador de tu empresa.</p>
              <p>Si administras la empresa, solicita el restablecimiento al administrador de la plataforma.</p>
              <p>Inicia sesión con la contraseña temporal y selecciona <strong>Cambiar contraseña</strong> en el encabezado o en el menú de tu cuenta.</p>
            </details>
          </form>


        </div>

        <p className="auth-legal">
          © {currentYear} OPTIMUS · Acceso restringido a usuarios autorizados
        </p>
      </section>
    </main>
  );
}
