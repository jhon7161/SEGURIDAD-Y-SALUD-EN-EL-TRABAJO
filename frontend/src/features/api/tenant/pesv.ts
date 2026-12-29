import type { TenantBuilder } from './base';
import type {
  PesvDriver,
  PesvIncident,
  PesvInspection,
  PesvMaintenance,
  PesvOverviewResponse,
  PesvPlan,
  PesvPlanActivity,
  PesvPlanResponse,
  PesvRoute,
  PesvRouteAssignment,
  PesvTraining,
  PesvTrip,
  PesvVehicle,
  PesvVehicleDocument,
} from './types/pesv';

export const pesvEndpoints = (builder: TenantBuilder) => ({
  getPesvOverview: builder.query<PesvOverviewResponse, { year?: number } | void>({
    query: (args) => ({ url: '/v1/tenant/pesv/overview', params: args ?? {} }),
    providesTags: ['Pesv'],
  }),
  getPesvPlan: builder.query<PesvPlanResponse, { year?: number } | void>({
    query: (args) => ({ url: '/v1/tenant/pesv/plan', params: args ?? {} }),
    providesTags: ['Pesv'],
  }),
  savePesvPlan: builder.mutation<PesvPlan, { year: number } & Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/plan', method: 'PUT', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual', 'SstManagement', 'SstSelfAssessment'],
  }),
  createPesvActivity: builder.mutation<PesvPlanActivity, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/plan/activities', method: 'POST', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual', 'SstManagement', 'SstSelfAssessment'],
  }),
  updatePesvActivity: builder.mutation<PesvPlanActivity, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/plan/activities/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual', 'SstManagement', 'SstSelfAssessment'],
  }),
  deletePesvActivity: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/plan/activities/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual', 'SstManagement', 'SstSelfAssessment'],
  }),
  getPesvDrivers: builder.query<{ items: PesvDriver[] }, void>({
    query: () => '/v1/tenant/pesv/drivers',
    providesTags: ['Pesv'],
  }),
  createPesvDriver: builder.mutation<PesvDriver, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/drivers', method: 'POST', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  updatePesvDriver: builder.mutation<PesvDriver, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/drivers/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  deletePesvDriver: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/drivers/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  getPesvVehicles: builder.query<{ items: PesvVehicle[] }, void>({
    query: () => '/v1/tenant/pesv/vehicles',
    providesTags: ['Pesv'],
  }),
  createPesvVehicle: builder.mutation<PesvVehicle, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/vehicles', method: 'POST', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  updatePesvVehicle: builder.mutation<PesvVehicle, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/vehicles/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  deletePesvVehicle: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/vehicles/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  getPesvVehicleDocuments: builder.query<{ items: PesvVehicleDocument[] }, void>({
    query: () => '/v1/tenant/pesv/vehicle-documents',
    providesTags: ['Pesv'],
  }),
  createPesvVehicleDocument: builder.mutation<PesvVehicleDocument, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/vehicle-documents', method: 'POST', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  updatePesvVehicleDocument: builder.mutation<PesvVehicleDocument, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/vehicle-documents/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  deletePesvVehicleDocument: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/vehicle-documents/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  getPesvMaintenance: builder.query<{ items: PesvMaintenance[] }, void>({
    query: () => '/v1/tenant/pesv/maintenance',
    providesTags: ['Pesv'],
  }),
  createPesvMaintenance: builder.mutation<PesvMaintenance, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/maintenance', method: 'POST', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  updatePesvMaintenance: builder.mutation<PesvMaintenance, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/maintenance/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  deletePesvMaintenance: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/maintenance/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  getPesvInspections: builder.query<{ items: PesvInspection[] }, void>({
    query: () => '/v1/tenant/pesv/inspections',
    providesTags: ['Pesv'],
  }),
  createPesvInspection: builder.mutation<PesvInspection, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/inspections', method: 'POST', body }),
    invalidatesTags: ['Pesv'],
  }),
  updatePesvInspection: builder.mutation<PesvInspection, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/inspections/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv'],
  }),
  deletePesvInspection: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/inspections/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv'],
  }),
  getPesvRoutes: builder.query<{ items: PesvRoute[] }, void>({
    query: () => '/v1/tenant/pesv/routes',
    providesTags: ['Pesv'],
  }),
  createPesvRoute: builder.mutation<PesvRoute, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/routes', method: 'POST', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  updatePesvRoute: builder.mutation<PesvRoute, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/routes/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  deletePesvRoute: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/routes/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  createPesvRouteAssignment: builder.mutation<PesvRouteAssignment, { routeId: string; body: Record<string, unknown> }>({
    query: ({ routeId, body }) => ({ url: `/v1/tenant/pesv/routes/${routeId}/assignments`, method: 'POST', body }),
    invalidatesTags: ['Pesv'],
  }),
  deletePesvRouteAssignment: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/route-assignments/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv'],
  }),
  getPesvTrips: builder.query<{ items: PesvTrip[] }, void>({
    query: () => '/v1/tenant/pesv/trips',
    providesTags: ['Pesv'],
  }),
  createPesvTrip: builder.mutation<PesvTrip, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/trips', method: 'POST', body }),
    invalidatesTags: ['Pesv'],
  }),
  updatePesvTrip: builder.mutation<PesvTrip, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/trips/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv'],
  }),
  deletePesvTrip: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/trips/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv'],
  }),
  getPesvTrainings: builder.query<{ items: PesvTraining[] }, void>({
    query: () => '/v1/tenant/pesv/trainings',
    providesTags: ['Pesv'],
  }),
  createPesvTraining: builder.mutation<PesvTraining, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/trainings', method: 'POST', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  updatePesvTraining: builder.mutation<PesvTraining, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/trainings/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  deletePesvTraining: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/trainings/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv', 'ComplianceAnnual'],
  }),
  getPesvIncidents: builder.query<{ items: PesvIncident[] }, void>({
    query: () => '/v1/tenant/pesv/road-incidents',
    providesTags: ['Pesv'],
  }),
  createPesvIncident: builder.mutation<PesvIncident, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/pesv/road-incidents', method: 'POST', body }),
    invalidatesTags: ['Pesv'],
  }),
  updatePesvIncident: builder.mutation<PesvIncident, { id: string; body: Record<string, unknown> }>({
    query: ({ id, body }) => ({ url: `/v1/tenant/pesv/road-incidents/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Pesv'],
  }),
  deletePesvIncident: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/pesv/road-incidents/${id}`, method: 'DELETE' }),
    invalidatesTags: ['Pesv'],
  }),
});
