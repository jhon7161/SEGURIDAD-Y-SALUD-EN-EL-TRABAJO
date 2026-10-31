import type { ReactNode } from 'react';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  onClose?: () => void;
  className?: string;
  role?: 'alert' | 'status';
}

/**
 * Alerta reutilizable para toda la aplicación.
 * Mantiene las clases visuales existentes y añade cierre opcional.
 */
export function Alert({
  tone = 'info',
  title,
  children,
  onClose,
  className,
  role,
}: AlertProps) {
  const classes = [
    'alert',
    `alert--${tone}`,
    onClose ? 'alert--row' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={classes}
      role={role ?? (tone === 'error' ? 'alert' : 'status')}
    >
      <div className="alert-content">
        {title && <strong>{title}</strong>}
        <div>{children}</div>
      </div>
      {onClose && (
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={onClose}
          aria-label="Cerrar alerta"
        >
          Cerrar
        </button>
      )}
    </div>
  );
}
