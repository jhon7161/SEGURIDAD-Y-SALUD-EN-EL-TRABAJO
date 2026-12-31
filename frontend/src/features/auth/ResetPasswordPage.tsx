import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { LoadingScreen } from '../../components/LoadingScreen';
import { supabase } from '../../lib/supabase';
import { currentYear } from '../../lib/year';
import { AuthHero } from './AuthHero';
import { passwordUpdateErrorMessage } from './passwordRecovery';

type PageState = 'checking' | 'ready' | 'missing' | 'success';

export function ResetPasswordPage() {
  const [pageState, setPageState] = useState<PageState>('checking');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const completedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' && session) {
        setPageState('ready');
      } else if (event === 'SIGNED_OUT' && !completedRef.current) {
        setPageState('missing');
      }
    });

    void supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!active) return;
      if (sessionData.session) {
        setPageState('ready');
      } else {
        setPageState((current) => (current === 'ready' ? current : 'missing'));
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError(passwordUpdateErrorMessage(updateError));
        return;
      }
      setPassword('');
      setConfirmation('');
      completedRef.current = true;
      setPageState('success');
      await supabase.auth.signOut({ scope: 'local' });
    } catch (updateError) {
      setError(passwordUpdateErrorMessage(updateError));
    } finally {
      setSubmitting(false);
    }
  }

  if (pageState === 'checking') {
    return <LoadingScreen />;
  }

  return (
    <main className="auth-shell">
      <AuthHero />
      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">Recuperación de acceso</span>
          <h2>Restablece tu contraseña</h2>

          {pageState === 'missing' && (
            <>
              <p className="auth-subtitle">
                El enlace de recuperación es inválido o ya venció. Solicita uno
                nuevo para continuar.
              </p>
              <Alert tone="warning" title="Enlace no disponible">
                Por seguridad, los enlaces de recuperación solo pueden usarse
                una vez y tienen vigencia limitada.
              </Alert>
              <Link
                className="button button--primary button--block"
                to="/login?recuperar=1"
              >
                Solicitar un nuevo enlace
              </Link>
              <Link className="button button--ghost button--block" to="/login">
                Volver a iniciar sesión
              </Link>
            </>
          )}

          {pageState === 'success' && (
            <>
              <Alert tone="success" title="Contraseña actualizada">
                Ya puedes iniciar sesión con tu nueva contraseña.
              </Alert>
              <Link
                className="button button--primary button--block"
                to="/login"
              >
                Ir a iniciar sesión
              </Link>
            </>
          )}

          {pageState === 'ready' && (
            <>
              <p className="auth-subtitle">
                Define una contraseña nueva de al menos 8 caracteres para tu
                cuenta.
              </p>
              <form className="form" onSubmit={handleSubmit} noValidate>
                <label className="field">
                  <span className="label">Nueva contraseña</span>
                  <span className="input-with-action">
                    <input
                      className="input"
                      type={showPassword ? 'text' : 'password'}
                      name="new-password"
                      autoComplete="new-password"
                      placeholder="Mínimo 8 caracteres"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={submitting}
                      autoFocus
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
                <label className="field">
                  <span className="label">Confirmar contraseña</span>
                  <input
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    name="confirm-password"
                    autoComplete="new-password"
                    placeholder="Repite la contraseña"
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    disabled={submitting}
                  />
                </label>
                {error && <Alert tone="error">{error}</Alert>}
                <button
                  type="submit"
                  className="button button--primary button--block"
                  disabled={submitting}
                >
                  {submitting ? 'Guardando…' : 'Guardar contraseña'}
                </button>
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
