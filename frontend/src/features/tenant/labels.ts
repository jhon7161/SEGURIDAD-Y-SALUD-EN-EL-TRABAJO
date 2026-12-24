export const billingStatusLabels: Record<string, string> = {
  trialing: 'Periodo de prueba',
  active: 'Activa',
  past_due: 'Pago pendiente',
  grace: 'Periodo de gracia',
  read_only: 'Solo lectura',
  blocked: 'Bloqueada',
  canceled: 'Cancelada',
};

export const tenantStatusLabels: Record<string, string> = {
  onboarding: 'Onboarding',
  active: 'Activa',
  suspended: 'Suspendida',
  blocked: 'Bloqueada',
  archived: 'Archivada',
};

export const siteStatusLabels: Record<string, string> = {
  active: 'Activa',
  inactive: 'Inactiva',
};

export const documentTypeLabels: Record<string, string> = {
  CC: 'Cédula de ciudadanía',
  CE: 'Cédula de extranjería',
  NIT: 'NIT',
  PASSPORT: 'Pasaporte',
  OTHER: 'Otro',
};

export const employmentStatusLabels: Record<string, string> = {
  active: 'Activo',
  on_leave: 'En licencia',
  suspended: 'Suspendido',
  terminated: 'Terminado',
  inactive: 'Inactivo',
};

export const requirementKindLabels: Record<string, string> = {
  diploma: 'Diploma',
  curso: 'Curso',
  certificado: 'Certificado',
  experiencia: 'Experiencia',
  otro: 'Otro',
};

export const employeeRequestTypeLabels: Record<string, string> = {
  incapacidad: 'Incapacidad',
  licencia: 'Licencia',
  permiso: 'Permiso',
  vacaciones: 'Vacaciones',
  soat: 'Caso SOAT',
  calamidad: 'Calamidad',
  otro: 'Otra novedad',
};

export const employeeRequestStatusLabels: Record<string, string> = {
  pending: 'Pendiente',
  approved: 'Aprobada',
  rejected: 'Rechazada',
  canceled: 'Cancelada',
};

export function badgeClass(value: string | null): string {
  const safe = (value ?? 'none').replace(/_/g, '-');
  return `badge badge--${safe}`;
}

export const contractTypeLabels: Record<string, string> = {
  indefinido: 'Indefinido',
  fijo: 'Término fijo',
  obra_labor: 'Obra o labor',
  aprendizaje: 'Aprendizaje',
  prestacion_servicios: 'Prestación de servicios',
  practicante: 'Practicante',
};

export const contractStatusLabels: Record<string, string> = {
  draft: 'Borrador',
  active: 'Activo',
  suspended: 'Suspendido',
  terminated: 'Terminado',
  expired: 'Vencido',
};

export const lifecycleEventLabels: Record<string, string> = {
  hire: 'Ingreso',
  termination: 'Egreso',
  rehire: 'Reingreso',
  position_change: 'Cambio de cargo',
};
