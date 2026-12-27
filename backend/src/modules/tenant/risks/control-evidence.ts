import { AppError } from '../../../lib/errors.js';

export function validateControlEvidence(
  tenantId: string,
  path?: string | null,
) {
  if (path == null) return;
  const prefix = tenantId + '/standards/';
  if (
    !path.startsWith(prefix) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i.test(
      path.slice(prefix.length),
    )
  ) {
    throw new AppError(
      'bad_request',
      'Selecciona un PDF de evidencias de la empresa activa.',
      400,
    );
  }
}

export function checkControlVersion(
  row: { status: string; evidence_path: string | null },
  input: { expected_status?: string; expected_evidence_path?: string | null },
) {
  if (
    (input.expected_status !== undefined &&
      input.expected_status !== row.status) ||
    (input.expected_evidence_path !== undefined &&
      input.expected_evidence_path !== row.evidence_path)
  ) {
    throw new AppError(
      'conflict',
      'Otra persona modificó el control. Actualiza y revisa la evidencia antes de continuar.',
      409,
    );
  }
}
