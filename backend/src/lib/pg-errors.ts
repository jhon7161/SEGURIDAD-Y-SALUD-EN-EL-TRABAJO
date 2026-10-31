import { AppError } from './errors.js';

interface PgErrorLike {
  code?: string;
  constraint?: string;
  message?: string;
}

export function mapPostgresError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const pgError = error as PgErrorLike;
  const message = pgError.message ?? '';

  if (message.includes('invitation_expired')) {
    return new AppError('invitation_expired', 'La invitación expiró', 410);
  }

  if (message.includes('invitation_email_mismatch')) {
    return new AppError(
      'invitation_invalid',
      'La invitación pertenece a otro correo. Cierra sesión e ingresa con la cuenta invitada.',
      400,
    );
  }

  if (
    message.includes('invalid_invitation') ||
    message.includes('invitation_revoked') ||
    message.includes('invalid_invitation_role')
  ) {
    return new AppError(
      'invitation_invalid',
      'La invitación no es válida para este usuario',
      400,
    );
  }

  if (message.includes('email_already_member')) {
    return new AppError(
      'conflict',
      'El correo ya pertenece a un miembro de la empresa',
      409,
    );
  }

  if (pgError.code === '23505') {
    switch (pgError.constraint) {
      case 'tenants_slug_key':
        return new AppError(
          'conflict',
          'Ya existe una empresa con ese slug',
          409,
        );
      case 'public_pages_slug_key':
        return new AppError(
          'conflict',
          'El slug ya está en uso por una página pública',
          409,
        );
      case 'uq_sites_tenant_code':
        return new AppError(
          'conflict',
          'Ya existe una sede con ese código en la empresa',
          409,
        );
      case 'uq_sites_main':
        return new AppError(
          'conflict',
          'La empresa ya tiene una sede principal',
          409,
        );
      case 'uq_invitations_pending':
        return new AppError(
          'conflict',
          'Ya existe una invitación pendiente para ese correo',
          409,
        );
      case 'subscriptions_tenant_id_key':
        return new AppError(
          'conflict',
          'La empresa ya tiene una suscripción',
          409,
        );
      default:
        return new AppError(
          'conflict',
          'Ya existe un registro con esos datos',
          409,
        );
    }
  }

  if (pgError.code === '42501') {
    return new AppError(
      'forbidden',
      'No autorizado para esta operación',
      403,
    );
  }

  if (pgError.code === '23503') {
    return new AppError(
      'bad_request',
      'La referencia indicada no existe',
      400,
    );
  }

  if (pgError.code === '23514' || pgError.code === 'P0001') {
    if (message.includes('plan_upgrade_required')) {
      return new AppError('plan_upgrade_required', message, 422);
    }
    if (message.includes('site_risk_not_allowed')) {
      const requestedRisk =
        message.match(/riesgo ([IV]+) supera/)?.[1] ??
        message.match(/tiene riesgo ([IV]+)/)?.[1] ??
        null;
      const planCode =
        message.match(/plan ([a-z_]+)/)?.[1] ??
        message.match(/plan ([a-z_]+) solo permite/)?.[1] ??
        null;
      const allowedRiskMatch = message.match(
        /(?:riesgos permitidos:|solo permite) ([IV, ]+)/,
      );
      const allowedRisks = allowedRiskMatch?.[1]
        ? allowedRiskMatch[1].split(', ').filter(Boolean)
        : [];
      const planName =
        planCode === 'basic'
          ? 'Básico'
          : planCode === 'intermediate'
            ? 'Intermedio'
            : planCode === 'premium'
              ? 'Premium'
              : 'actual';

      return new AppError(
        'site_risk_not_allowed',
        `El riesgo ${requestedRisk ?? ''} no está incluido en el plan ${planName}. ` +
          `Tu plan permite los riesgos ${allowedRisks.join(', ') || 'configurados'}. ` +
          'Si necesitas operar con un riesgo más alto, mejora tu plan y ponte en contacto con nuestro equipo comercial.',
        422,
        {
          requested_risk_level: requestedRisk,
          allowed_risk_levels: allowedRisks,
          plan_code: planCode,
        },
      );
    }
    if (message.includes('site_limit_reached')) {
      return new AppError('site_limit_reached', message, 422);
    }
    if (message.includes('subscription_required')) {
      return new AppError(
        'subscription_required',
        'La empresa no tiene una suscripción activa',
        422,
      );
    }
    if (message.includes('plan_eligibility_missing')) {
      return new AppError(
        'plan_eligibility_missing',
        'El plan no tiene elegibilidad de riesgo configurada',
        422,
      );
    }
    if (message.includes('license_limit_reached')) {
      return new AppError('license_limit_reached', message, 409);
    }
    if (message.includes('Solo el superadministrador')) {
      return new AppError('forbidden', message, 403);
    }
    return new AppError('bad_request', message, 400);
  }

  return new AppError('internal_error', 'Error interno de base de datos', 500);
}
