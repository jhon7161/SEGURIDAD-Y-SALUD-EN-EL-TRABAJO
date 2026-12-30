import { z } from 'zod';
import { colombiaYear } from '../../../lib/dates.js';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida AAAA-MM-DD');
const uuidSchema = z.string().uuid();
const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida HH:MM');
const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();
const nullableDate = dateSchema.nullable().optional();
const nullableUuid = uuidSchema.nullable().optional();
const nullableTime = timeSchema.nullable().optional();

export const pesvIdParamsSchema = z.object({ id: uuidSchema });
export const pesvYearQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).default(() => colombiaYear()),
});

export const pesvPlanSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  title: z.string().trim().min(3).max(240).optional(),
  status: z.enum(['draft', 'approved', 'in_progress', 'closed']).optional(),
  scope: nullableText(6000),
  policy: nullableText(6000),
  objectives: nullableText(6000),
  methodology: nullableText(400),
  responsible_user_id: nullableUuid,
  responsible_employee_id: nullableUuid,
  responsible_name: nullableText(240),
  leader_name: nullableText(240),
  budget_cop: z.coerce.number().min(0).max(999_999_999_999).optional(),
  start_date: nullableDate,
  end_date: nullableDate,
  approved_at: nullableDate,
  approval_act_number: nullableText(200),
  evidence_path: nullableText(600),
  evidence_name: nullableText(255),
  notes: nullableText(5000),
});

const planActivityFields = {
  component: z
    .enum(['diagnostico', 'planeacion', 'implementacion', 'seguimiento', 'evaluacion', 'general'])
    .optional(),
  title: z.string().trim().min(3).max(240),
  description: nullableText(5000),
  responsible_user_id: nullableUuid,
  responsible_employee_id: nullableUuid,
  responsible_name: nullableText(240),
  due_date: nullableDate,
  budget_cop: z.coerce.number().min(0).max(999_999_999_999).optional(),
  status: z.enum(['pending', 'in_progress', 'done', 'cancelled']).optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  evidence_path: nullableText(600),
  evidence_name: nullableText(255),
  notes: nullableText(5000),
};

export const createPlanActivitySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  plan_id: uuidSchema.optional(),
  ...planActivityFields,
});
export const updatePlanActivitySchema = z
  .object({
    component: planActivityFields.component,
    title: planActivityFields.title.optional(),
    description: planActivityFields.description,
    responsible_user_id: planActivityFields.responsible_user_id,
    responsible_employee_id: planActivityFields.responsible_employee_id,
    responsible_name: planActivityFields.responsible_name,
    due_date: planActivityFields.due_date,
    budget_cop: planActivityFields.budget_cop,
    status: planActivityFields.status,
    progress: planActivityFields.progress,
    evidence_path: planActivityFields.evidence_path,
    evidence_name: planActivityFields.evidence_name,
    notes: planActivityFields.notes,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

const driverFields = {
  employee_id: nullableUuid,
  full_name: z.string().trim().min(3).max(240),
  document_type: z.string().trim().max(20).optional(),
  document_number: nullableText(40),
  phone: nullableText(40),
  email: nullableText(160),
  driver_type: z.enum(['interno', 'externo', 'contratista']).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
  license_number: nullableText(80),
  license_categories: z.array(z.string().trim().min(1).max(12)).max(12).optional(),
  license_issue_date: nullableDate,
  license_expiry_date: nullableDate,
  license_issuer: nullableText(200),
  license_restrictions: nullableText(1000),
  license_file_path: nullableText(600),
  license_file_name: nullableText(255),
  medical_exam_date: nullableDate,
  medical_exam_expiry_date: nullableDate,
  medical_concept: nullableText(120),
  medical_restrictions: nullableText(1000),
  arl_affiliation: nullableText(200),
  emergency_contact_name: nullableText(200),
  emergency_contact_phone: nullableText(40),
  notes: nullableText(5000),
};
export const createDriverSchema = z.object(driverFields);
export const updateDriverSchema = z
  .object({
    ...driverFields,
    full_name: driverFields.full_name.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

const vehicleFields = {
  site_id: nullableUuid,
  plate: z.string().trim().min(2).max(20),
  internal_code: nullableText(60),
  vehicle_type: z.string().trim().min(2).max(80).optional(),
  brand: nullableText(80),
  model: nullableText(80),
  model_year: z.coerce.number().int().min(1950).max(2100).nullable().optional(),
  color: nullableText(60),
  vin: nullableText(80),
  engine_number: nullableText(80),
  ownership: z.enum(['propio', 'leasing', 'arrendado', 'tercero']).optional(),
  status: z.enum(['active', 'maintenance', 'out_of_service', 'retired']).optional(),
  odometer_km: z.coerce.number().int().min(0).max(10_000_000).optional(),
  capacity: nullableText(200),
  default_driver_id: nullableUuid,
  gps_provider: nullableText(120),
  notes: nullableText(5000),
};
export const createVehicleSchema = z.object(vehicleFields);
export const updateVehicleSchema = z
  .object({
    ...vehicleFields,
    plate: vehicleFields.plate.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

const vehicleDocumentFields = {
  vehicle_id: uuidSchema,
  document_type: z.enum([
    'soat',
    'tecnomecanica',
    'seguro_todo_riesgo',
    'seguro_responsabilidad_civil',
    'tarjeta_circulacion',
    'permiso_transporte',
    'otro',
  ]),
  policy_number: nullableText(120),
  issuer_name: nullableText(200),
  coverage: nullableText(500),
  start_date: nullableDate,
  expiry_date: dateSchema,
  file_path: nullableText(600),
  file_name: nullableText(255),
  notes: nullableText(2000),
};
export const createVehicleDocumentSchema = z.object(vehicleDocumentFields);
export const updateVehicleDocumentSchema = z
  .object({
    ...vehicleDocumentFields,
    vehicle_id: vehicleDocumentFields.vehicle_id.optional(),
    document_type: vehicleDocumentFields.document_type.optional(),
    expiry_date: dateSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

const maintenanceFields = {
  vehicle_id: uuidSchema,
  maintenance_type: z.enum(['preventivo', 'correctivo', 'inspeccion']).optional(),
  performed_date: dateSchema,
  odometer_km: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  next_date: nullableDate,
  next_odometer_km: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  workshop: nullableText(200),
  cost_cop: z.coerce.number().min(0).max(999_999_999_999).optional(),
  findings: nullableText(5000),
  actions: nullableText(5000),
  evidence_path: nullableText(600),
  evidence_name: nullableText(255),
};
export const createMaintenanceSchema = z.object(maintenanceFields);
export const updateMaintenanceSchema = z
  .object({
    ...maintenanceFields,
    vehicle_id: maintenanceFields.vehicle_id.optional(),
    performed_date: maintenanceFields.performed_date.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

const inspectionFields = {
  vehicle_id: uuidSchema,
  driver_id: nullableUuid,
  inspection_date: dateSchema,
  inspection_type: z.enum(['preoperacional', 'periodica', 'extraordinaria']).optional(),
  result: z.enum(['approved', 'with_findings', 'rejected']).optional(),
  odometer_km: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  checklist: z.record(z.string(), z.unknown()).optional(),
  findings: nullableText(5000),
  actions: nullableText(5000),
  evidence_path: nullableText(600),
  evidence_name: nullableText(255),
  inspected_by: nullableText(200),
};
export const createInspectionSchema = z.object(inspectionFields);
export const updateInspectionSchema = z
  .object({
    ...inspectionFields,
    vehicle_id: inspectionFields.vehicle_id.optional(),
    inspection_date: inspectionFields.inspection_date.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

const routeFields = {
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(3).max(240),
  origin: z.string().trim().min(2).max(300),
  destination: z.string().trim().min(2).max(300),
  route_type: z.enum(['urbana', 'regional', 'nacional', 'rural']).optional(),
  distance_km: z.coerce.number().min(0).max(100_000).nullable().optional(),
  estimated_duration_min: z.coerce.number().int().min(0).max(10_000).nullable().optional(),
  risk_level: z.enum(['bajo', 'medio', 'alto', 'critico']).optional(),
  road_conditions: nullableText(4000),
  security_conditions: nullableText(4000),
  speed_limits: nullableText(1000),
  rest_points: nullableText(2000),
  controls: nullableText(5000),
  emergency_contacts: nullableText(2000),
  approval_status: z.enum(['draft', 'approved', 'suspended']).optional(),
  approved_at: nullableDate,
  approved_by: nullableText(200),
  review_date: nullableDate,
  notes: nullableText(5000),
};
export const createRouteSchema = z.object(routeFields);
export const updateRouteSchema = z
  .object({
    ...routeFields,
    code: routeFields.code.optional(),
    name: routeFields.name.optional(),
    origin: routeFields.origin.optional(),
    destination: routeFields.destination.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

export const createRouteAssignmentSchema = z.object({
  route_id: uuidSchema,
  driver_id: uuidSchema,
  vehicle_id: uuidSchema,
  schedule: nullableText(300),
  valid_from: nullableDate,
  valid_until: nullableDate,
  status: z.enum(['active', 'inactive']).optional(),
  notes: nullableText(2000),
});

const tripFields = {
  route_id: nullableUuid,
  vehicle_id: uuidSchema,
  driver_id: uuidSchema,
  trip_date: dateSchema,
  departure_time: nullableTime,
  arrival_time: nullableTime,
  origin: nullableText(300),
  destination: nullableText(300),
  passengers: z.coerce.number().int().min(0).max(500).optional(),
  cargo: nullableText(1000),
  initial_odometer: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  final_odometer: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  checklist: z.record(z.string(), z.unknown()).optional(),
  status: z.enum(['planned', 'in_progress', 'completed', 'cancelled']).optional(),
  incidents: nullableText(4000),
  notes: nullableText(4000),
};
export const createTripSchema = z.object(tripFields);
export const updateTripSchema = z
  .object({
    ...tripFields,
    vehicle_id: tripFields.vehicle_id.optional(),
    driver_id: tripFields.driver_id.optional(),
    trip_date: tripFields.trip_date.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

const trainingFields = {
  title: z.string().trim().min(3).max(240),
  topic: nullableText(2000),
  training_date: dateSchema,
  hours: z.coerce.number().min(0).max(500).optional(),
  provider: nullableText(240),
  modality: z.enum(['presencial', 'virtual', 'mixta']).optional(),
  expiry_date: nullableDate,
  driver_ids: z.array(uuidSchema).max(500).optional(),
  certificate_path: nullableText(600),
  certificate_name: nullableText(255),
  notes: nullableText(3000),
};
export const createTrainingSchema = z.object(trainingFields);
export const updateTrainingSchema = z
  .object({
    ...trainingFields,
    title: trainingFields.title.optional(),
    training_date: trainingFields.training_date.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

const incidentFields = {
  vehicle_id: nullableUuid,
  driver_id: nullableUuid,
  route_id: nullableUuid,
  incident_date: dateSchema,
  incident_time: nullableTime,
  location: nullableText(400),
  incident_type: z.enum(['colision', 'atropello', 'volcamiento', 'varada', 'otro']).optional(),
  severity: z.enum(['leve', 'grave', 'mortal']).optional(),
  description: nullableText(5000),
  injuries_count: z.coerce.number().int().min(0).max(10_000).optional(),
  fatalities: z.coerce.number().int().min(0).max(10_000).optional(),
  insurance_report_number: nullableText(120),
  atel_record_id: nullableUuid,
  status: z.enum(['open', 'closed']).optional(),
  actions: nullableText(5000),
  evidence_path: nullableText(600),
  evidence_name: nullableText(255),
};
export const createIncidentSchema = z.object(incidentFields);
export const updateIncidentSchema = z
  .object({
    ...incidentFields,
    incident_date: incidentFields.incident_date.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

export type PesvPlanInput = z.infer<typeof pesvPlanSchema>;
export type CreatePlanActivityInput = z.infer<typeof createPlanActivitySchema>;
export type UpdatePlanActivityInput = z.infer<typeof updatePlanActivitySchema>;
export type CreateDriverInput = z.infer<typeof createDriverSchema>;
export type UpdateDriverInput = z.infer<typeof updateDriverSchema>;
export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;
export type CreateVehicleDocumentInput = z.infer<typeof createVehicleDocumentSchema>;
export type UpdateVehicleDocumentInput = z.infer<typeof updateVehicleDocumentSchema>;
export type CreateMaintenanceInput = z.infer<typeof createMaintenanceSchema>;
export type UpdateMaintenanceInput = z.infer<typeof updateMaintenanceSchema>;
export type CreateInspectionInput = z.infer<typeof createInspectionSchema>;
export type UpdateInspectionInput = z.infer<typeof updateInspectionSchema>;
export type CreateRouteInput = z.infer<typeof createRouteSchema>;
export type UpdateRouteInput = z.infer<typeof updateRouteSchema>;
export type CreateRouteAssignmentInput = z.infer<typeof createRouteAssignmentSchema>;
export type CreateTripInput = z.infer<typeof createTripSchema>;
export type UpdateTripInput = z.infer<typeof updateTripSchema>;
export type CreateTrainingInput = z.infer<typeof createTrainingSchema>;
export type UpdateTrainingInput = z.infer<typeof updateTrainingSchema>;
export type CreateIncidentInput = z.infer<typeof createIncidentSchema>;
export type UpdateIncidentInput = z.infer<typeof updateIncidentSchema>;
