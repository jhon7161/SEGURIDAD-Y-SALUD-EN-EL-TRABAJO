import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { signOut } from '../features/auth/authSlice';
import { AppHeader } from './AppHeader';

export function NoTenantPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await dispatch(signOut()).unwrap();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="app-shell">
      <AppHeader surface="tenant" />
      <main className="app-main app-main--narrow">
        <section className="panel empty-state">
          <span className="empty-icon" aria-hidden="true">
            ◎
          </span>
          <h1>Tu cuenta no tiene una empresa activa</h1>
          <p>
            La sesión funciona, pero aún no tienes una membresía activa en
            ninguna empresa. Si esperabas acceso, pide a tu administrador que te
            cree la cuenta o te asigne a una empresa.
          </p>

          <button
            type="button"
            className="button button--ghost"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
          >
            {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
          </button>
        </section>
      </main>
    </div>
  );
}
