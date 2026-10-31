import { useState, type FormEvent } from 'react';
import { Modal } from '../../components/Modal';
import { queryErrorMessage } from '../../lib/api';
import { generatePassword } from '../../lib/password';
import {
  useCreateTenantAdminMutation,
  useGetTenantAdminsQuery,
  useSetAdminPasswordMutation,
} from '../api/platformApi';

interface TenantAdminDialogProps {
  open: boolean;
  tenantId: string | null;
  tenantName: string;
  onClose: () => void;
}

interface Feedback {
  tone: 'success' | 'error';
  text: string;
}

const MIN_PASSWORD_LENGTH = 8;

const emptyNewAdmin = { email: '', full_name: '', password: '' };

export function TenantAdminDialog({
  open,
  tenantId,
  tenantName,
  onClose,
}: TenantAdminDialogProps) {
  const { data, isFetching } = useGetTenantAdminsQuery(tenantId ?? '', {
    skip: !open || !tenantId,
  });
  const [createAdmin, { isLoading: creating }] = useCreateTenantAdminMutation();
  const [setPassword, { isLoading: changing }] = useSetAdminPasswordMutation();

  const [newAdmin, setNewAdmin] = useState(emptyNewAdmin);
  const [resetEmail, setResetEmail] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const admins = data?.items ?? [];

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenantId) return;
    if (newAdmin.password.length < MIN_PASSWORD_LENGTH) {
      setFeedback({
        tone: 'error',
        text: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
      });
      return;
    }
    try {
      const result = await createAdmin({ tenantId, ...newAdmin }).unwrap();
      setFeedback({
        tone: 'success',
        text: `Administrador creado: ${result.email}.`,
      });
      setNewAdmin(emptyNewAdmin);
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: queryErrorMessage(error, 'No se pudo crear el administrador.'),
      });
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenantId || !resetEmail) return;
    if (resetPassword.length < MIN_PASSWORD_LENGTH) {
      setFeedback({
        tone: 'error',
        text: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
      });
      return;
    }
    try {
      const result = await setPassword({
        tenantId,
        email: resetEmail,
        password: resetPassword,
      }).unwrap();
      setFeedback({ tone: 'success', text: result.message });
      setResetPassword('');
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: queryErrorMessage(error, 'No se pudo cambiar la contraseña.'),
      });
    }
  }

  return (
    <Modal
      open={open}
      title="Administradores de la empresa"
      eyebrow={tenantName}
      wide
      onClose={onClose}
    >
      {feedback && (
        <p
          className={`alert ${feedback.tone === 'success' ? 'alert--success' : 'alert--error'}`}
          role="status"
        >
          {feedback.text}
        </p>
      )}

      <section className="form-section">
        <div className="form-section-heading">
          <h3>Administradores actuales</h3>
          <p>Estas cuentas pueden gestionar colaboradores y usuarios de la empresa.</p>
        </div>
        {isFetching ? (
          <div className="table-loading">Cargando administradores…</div>
        ) : admins.length === 0 ? (
          <p className="table-secondary">Esta empresa aún no tiene administradores.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Correo</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((admin) => (
                  <tr key={admin.user_id}>
                    <td>{admin.full_name}</td>
                    <td>{admin.email}</td>
                    <td>{admin.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <form className="form-section" onSubmit={handleResetPassword}>
        <div className="form-section-heading">
          <h3>Cambiar contraseña de un administrador</h3>
        </div>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Administrador</span>
            <select
              className="input"
              value={resetEmail}
              onChange={(event) => setResetEmail(event.target.value)}
              required
            >
              <option value="">Selecciona…</option>
              {admins.map((admin) => (
                <option key={admin.user_id} value={admin.email}>
                  {admin.email}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nueva contraseña</span>
            <span className="form-inline-actions">
              <input
                className="input"
                type="text"
                autoComplete="new-password"
                value={resetPassword}
                onChange={(event) => setResetPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setResetPassword(generatePassword())}
              >
                Generar
              </button>
            </span>
          </label>
        </div>
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={changing || !resetEmail}
          >
            {changing ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>

      <form className="form-section" onSubmit={handleCreate}>
        <div className="form-section-heading">
          <h3>Agregar administrador</h3>
          <p>Crea otra cuenta de administrador con la contraseña que definas.</p>
        </div>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Nombre completo</span>
            <input
              className="input"
              value={newAdmin.full_name}
              onChange={(event) =>
                setNewAdmin({ ...newAdmin, full_name: event.target.value })
              }
              required
            />
          </label>
          <label className="field">
            <span>Correo</span>
            <input
              className="input"
              type="email"
              value={newAdmin.email}
              onChange={(event) =>
                setNewAdmin({ ...newAdmin, email: event.target.value })
              }
              required
            />
          </label>
          <label className="field">
            <span>Contraseña inicial</span>
            <span className="form-inline-actions">
              <input
                className="input"
                type="text"
                autoComplete="new-password"
                value={newAdmin.password}
                onChange={(event) =>
                  setNewAdmin({ ...newAdmin, password: event.target.value })
                }
                required
              />
              <button
                type="button"
                className="button button--ghost"
                onClick={() =>
                  setNewAdmin({ ...newAdmin, password: generatePassword() })
                }
              >
                Generar
              </button>
            </span>
          </label>
        </div>
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={creating}
          >
            {creating ? 'Creando…' : 'Crear administrador'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
