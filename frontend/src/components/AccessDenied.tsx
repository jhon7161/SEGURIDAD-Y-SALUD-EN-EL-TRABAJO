import { Link } from 'react-router-dom';

interface AccessDeniedProps {
  /** Permiso que exige la sección, para orientar al administrador. */
  permission?: string;
}

/**
 * Se muestra dentro del layout de la empresa cuando el usuario entra por URL
 * directa a una sección para la que su rol no tiene permiso.
 */
export function AccessDenied({ permission }: AccessDeniedProps) {
  return (
    <section className="panel empty-state" role="alert">
      <span className="empty-icon" aria-hidden="true">
        ⊘
      </span>
      <h1>No tienes acceso a esta sección</h1>
      <p>
        Tu rol no incluye el permiso necesario para consultar esta página. Si
        necesitas entrar, pide a un administrador de la empresa que ajuste tus
        permisos.
      </p>
      {permission && (
        <p>
          Permiso requerido: <code>{permission}</code>
        </p>
      )}
      <Link className="button button--ghost" to="/app">
        Volver al panel
      </Link>
    </section>
  );
}
