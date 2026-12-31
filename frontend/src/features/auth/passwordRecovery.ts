import { errorMessage } from '../../lib/api';

export const PASSWORD_RECOVERY_PATH = '/restablecer-contrasena';

export function passwordRecoveryRedirectTo(origin?: string): string {
  const base =
    origin ?? (typeof window === 'undefined' ? '' : window.location.origin);
  return `${base.replace(/\/+$/, '')}${PASSWORD_RECOVERY_PATH}`;
}

export function passwordRecoveryErrorMessage(error: unknown): string {
  const message = errorMessage(error).toLowerCase();
  if (message.includes('too many requests') || message.includes('rate limit')) {
    return 'Demasiados intentos. Espera unos minutos antes de volver a intentar.';
  }
  if (message.includes('for security purposes')) {
    return 'Espera un momento antes de solicitar otro enlace.';
  }
  return 'No se pudo enviar el correo de recuperación. Inténtalo de nuevo en unos minutos.';
}

export function passwordUpdateErrorMessage(error: unknown): string {
  const message = errorMessage(error).toLowerCase();
  if (
    message.includes('should be different') ||
    message.includes('same password') ||
    message.includes('same_password')
  ) {
    return 'La nueva contraseña debe ser diferente a la contraseña actual.';
  }
  if (message.includes('weak') || message.includes('password')) {
    return 'La contraseña no cumple los requisitos de seguridad. Usa al menos 8 caracteres.';
  }
  return 'No se pudo actualizar la contraseña. El enlace puede haber vencido; solicita uno nuevo.';
}
