import { useState, type FormEvent } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import { generatePassword } from '../../lib/password';
import {
  useCreateTenantAdminMutation,
  useCreateTenantAuditorMutation,
  useGetTenantAdminsQuery,
  useGetTenantAuditorsQuery,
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
  const { data: auditorsData, isFetching: auditorsFetching } =
    useGetTenantAuditorsQuery(tenantId ?? '', {
      skip: !open || !tenantId,
    });
  const [createAdmin, { isLoading: creating }] = useCreateTenantAdminMutation();
  const [createAuditor, { isLoading: creatingAuditor }] =
    useCreateTenantAuditorMutation();
  const [setPassword, { isLoading: changing }] = useSetAdminPasswordMutation();

  const [newAdmin, setNewAdmin] = useState(emptyNewAdmin);
  const [newAuditor, setNewAuditor] = useState(emptyNewAdmin);
  const [resetEmail, setResetEmail] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const admins = data?.items ?? [];
  const auditors = auditorsData?.items ?? [];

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

  async function handleCreateAuditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenantId) return;
    if (newAuditor.password.length < MIN_PASSWORD_LENGTH) {
      setFeedback({
        tone: 'error',
        text: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
      });
      return;
    }
    try {
      const result = await createAuditor({ tenantId, ...newAuditor }).unwrap();
      setFeedback({
        tone: 'success',
        text: `Auditor del Ministerio creado: ${result.email}.`,
      });
      setNewAuditor(emptyNewAdmin);
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: queryErrorMessage(error, 'No se pudo crear el auditor.'),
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
    <FullScreenView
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

      <section className="form-section">
        <div className="form-section-heading">
          <h3>Auditores del Ministerio del Trabajo</h3>
          <p>
            Estas cuentas solo pueden consultar la evidencia SST y registrar
            evaluaciones y recomendaciones. No pueden modificar colaboradores,
            nómina, turnos ni la operación de la empresa.
          </p>
        </div>
        {auditorsFetching ? (
          <div className="table-loading">Cargando auditores…</div>
        ) : auditors.length === 0 ? (
          <p className="table-secondary">
            Esta empresa aún no tiene auditores del Ministerio asignados.
          </p>
        ) : (
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Correo</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {auditors.map((auditor) => (
                  <tr key={auditor.user_id}>
                    <td>{auditor.full_name}</td>
                    <td>{auditor.email}</td>
                    <td>{auditor.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <form className="form-section" onSubmit={handleCreateAuditor}>
          <div className="form-section-heading">
            <h4>Agregar auditor</h4>
            <p>
              Crea la cuenta con la contraseña que entregarás al funcionario del
              Ministerio.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Nombre completo</span>
              <input
                className="input"
                value={newAuditor.full_name}
                onChange={(event) =>
                  setNewAuditor({
                    ...newAuditor,
                    full_name: event.target.value,
                  })
                }
                required
              />
            </label>
            <label className="field">
              <span>Correo</span>
              <input
                className="input"
                type="email"
                value={newAuditor.email}
                onChange={(event) =>
                  setNewAuditor({ ...newAuditor, email: event.target.value })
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
                  value={newAuditor.password}
                  onChange={(event) =>
                    setNewAuditor({
                      ...newAuditor,
                      password: event.target.value,
                    })
                  }
                  required
                />
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() =>
                    setNewAuditor({
                      ...newAuditor,
                      password: generatePassword(),
                    })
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
              disabled={creatingAuditor}
            >
              {creatingAuditor ? 'Creando…' : 'Crear auditor'}
            </button>
          </div>
        </form>
      </section>
    </FullScreenView>
  );
}
