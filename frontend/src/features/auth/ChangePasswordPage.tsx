import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { AppHeader } from '../../components/AppHeader';
import { errorMessage } from '../../lib/api';
import { supabase } from '../../lib/supabase';

export function ChangePasswordPage() {
  const context = useAppSelector((state) => state.auth.context);
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { from?: unknown } | null;
  const currentPath = `${location.pathname}${location.search}`;
  const returnTo =
    typeof state?.from === 'string' &&
    state.from.startsWith('/') &&
    !state.from.startsWith('//') &&
    state.from !== currentPath
      ? state.from
      : null;
  const returnLabel = returnTo?.startsWith('/invitacion/')
    ? 'Volver a la invitación'
    : 'Volver';

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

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
        setError(errorMessage(updateError));
        return;
      }

      setPassword('');
      setConfirmation('');
      setSuccess(true);
    } catch (updateError) {
      setError(errorMessage(updateError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-shell">
      <AppHeader surface={context?.platform_admin ? 'platform' : 'tenant'} />
      <main className="app-main app-main--narrow">
        <div className="page-heading">
          <span className="eyebrow">Seguridad de la cuenta</span>
          <h1>Cambiar contraseña</h1>
          <p>
            Define una contraseña definitiva. Si estabas usando una contraseña
            temporal, podrás eliminar el archivo local después de este paso.
          </p>
        </div>

        <section className="panel panel--form">
          <form className="form" onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span className="label">Nueva contraseña</span>
              <span className="input-with-action">
                <input
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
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

            <label className="field">
              <span className="label">Confirmar contraseña</span>
              <input
                className="input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Repite la contraseña"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                disabled={submitting}
              />
            </label>

            {error && (
              <p className="alert alert--error" role="alert">
                {error}
              </p>
            )}

            {success && (
              <div className="form-actions">
                <p className="alert alert--success" role="status">
                  Contraseña actualizada. Ya puedes usar tu contraseña
                  definitiva.
                </p>
                {returnTo && (
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => navigate(returnTo)}
                  >
                    {returnLabel}
                  </button>
                )}
              </div>
            )}

            <div className="form-actions">
              <button
                type="submit"
                className="button button--primary"
                disabled={submitting}
              >
                {submitting ? 'Guardando…' : 'Guardar contraseña'}
              </button>
              {returnTo ? (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => navigate(returnTo)}
                >
                  {returnLabel}
                </button>
              ) : (
                <Link className="button button--ghost" to="/">
                  Volver al panel
                </Link>
              )}
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
