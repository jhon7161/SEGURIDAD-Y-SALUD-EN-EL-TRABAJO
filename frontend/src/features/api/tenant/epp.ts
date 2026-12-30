import type { TenantBuilder } from './base';
import type {
  AdjustEppInventoryInput,
  CreateEppCatalogInput,
  CreateEppDeliveryInput,
  CreateEppSpecialItemInput,
  CreatePurchaseRequestInput,
  EppBiometricIdentification,
  EppDeliveriesResponse,
  EppDeliveryContext,
  EppDeliveryReceipt,
  EppInspectionInput,
  EppMyDelivery,
  EppOverview,
  EppReturnContext,
  EppSpecialHistory,
  EppWorkerSearchItem,
  RegisterEppReturnInput,
  SstClearanceResponse,
  UpdateEppSpecialItemInput,
  UpsertEppMatrixInput,
  VerifyEppWorkerAcceptanceInput,
  VerifyEppWorkerAcceptanceResponse,
} from './types/epp';

export const eppEndpoints = (builder: TenantBuilder) => ({
  getEppOverview: builder.query<
    EppOverview,
    { site_id?: string; year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/epp/overview',
      params: args ?? {},
    }),
    providesTags: ['EppOverview'],
  }),
  getEppReturnContext: builder.query<EppReturnContext, string>({
    query: (employeeId) =>
      `/v1/tenant/sst/epp/returns/context/${employeeId}`,
    providesTags: ['EppReturns', 'EppOverview'],
  }),
  registerEppReturn: builder.mutation<
    { id: string },
    RegisterEppReturnInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/returns',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppReturns', 'EppOverview', 'EppDeliveries'],
  }),
  issueSstClearance: builder.mutation<
    SstClearanceResponse,
    { employeeId: string; observations?: string | null }
  >({
    query: ({ employeeId, ...body }) => ({
      url: `/v1/tenant/sst/epp/returns/clearance/${employeeId}`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppReturns'],
  }),
  createEppCatalogItem: builder.mutation<
    { id: string },
    CreateEppCatalogInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/catalog',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  setEppCatalogReturnable: builder.mutation<
    { id: string; is_returnable: boolean },
    { eppId: string; is_returnable: boolean }
  >({
    query: ({ eppId, is_returnable }) => ({
      url: `/v1/tenant/sst/epp/catalog/${eppId}/returnable`,
      method: 'PATCH',
      body: { is_returnable },
    }),
    invalidatesTags: ['EppOverview', 'EppReturns'],
  }),
  upsertEppMatrix: builder.mutation<{ id: string }, UpsertEppMatrixInput>({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/matrix',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  adjustEppInventory: builder.mutation<
    { id: string },
    AdjustEppInventoryInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/inventory/adjust',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  createEppSpecialItem: builder.mutation<
    { id: string },
    CreateEppSpecialItemInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/special-items',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  updateEppSpecialItem: builder.mutation<
    { id: string },
    { id: string; body: UpdateEppSpecialItemInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/epp/special-items/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  createEppInspection: builder.mutation<
    { id: string; next_inspection_at: string },
    { id: string; body: EppInspectionInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/epp/special-items/${id}/inspections`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  getEppSpecialHistory: builder.query<EppSpecialHistory, string>({
    query: (id) => `/v1/tenant/sst/epp/special-items/${id}/history`,
    providesTags: ['EppOverview'],
  }),
  createPurchaseRequest: builder.mutation<
    {
      id: string;
      request_number: string;
      total: number;
      year?: number;
      budget_id?: string | null;
    },
    CreatePurchaseRequestInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/purchase-requests',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  updatePurchaseStatus: builder.mutation<
    { id: string; status: string },
    {
      id: string;
      status: string;
      site_id?: string | null;
      notes?: string | null;
    }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/epp/purchase-requests/${id}/status`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  upsertEppBudget: builder.mutation<
    { id: string },
    { year: number; projected_amount: number; notes?: string | null }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/budget',
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['EppOverview'],
  }),
  getEppDeliveryContext: builder.query<EppDeliveryContext, string>({
    query: (employeeId) =>
      `/v1/tenant/sst/epp/delivery-context/${employeeId}`,
    providesTags: ['EppOverview'],
  }),
  searchEppWorkers: builder.query<
    { items: EppWorkerSearchItem[] },
    { search: string }
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/epp/worker-search',
      params: args,
    }),
    providesTags: ['EppOverview'],
  }),
  identifyEppBiometric: builder.mutation<
    EppBiometricIdentification,
    {
      employee_id?: string;
      document_number?: string;
      device_id: string;
      device_model?: string | null;
      app_version?: string | null;
      provider?: 'mock';
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/biometric/identify',
      method: 'POST',
      body,
    }),
  }),
  verifyEppWorkerAcceptance: builder.mutation<
    VerifyEppWorkerAcceptanceResponse,
    VerifyEppWorkerAcceptanceInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/worker-acceptance/verify',
      method: 'POST',
      body,
    }),
  }),
  createEppDelivery: builder.mutation<
    EppDeliveryReceipt,
    CreateEppDeliveryInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/epp/deliveries',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EppOverview', 'EppDeliveries'],
  }),
  getEppDeliveries: builder.query<
    EppDeliveriesResponse,
    {
      employee_id?: string;
      site_id?: string;
      year?: number;
      month?: number;
      area_id?: string;
      position_id?: string;
      search?: string;
      page?: number;
      page_size?: number;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/epp/deliveries',
      params: args ?? {},
    }),
    providesTags: ['EppDeliveries'],
  }),
  getMyEppDeliveries: builder.query<{ items: EppMyDelivery[] }, void>({
    query: () => '/v1/tenant/sst/epp/my-deliveries',
    providesTags: ['EppDeliveries'],
  }),
  acceptEppDelivery: builder.mutation<EppDeliveryReceipt, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/epp/deliveries/${id}/accept`,
      method: 'POST',
    }),
    invalidatesTags: ['EppDeliveries', 'EppOverview'],
  }),
  getEppReceipt: builder.query<EppDeliveryReceipt, string>({
    query: (deliveryId) =>
      `/v1/tenant/sst/epp/deliveries/${deliveryId}/receipt`,
    providesTags: ['EppDeliveries'],
  }),
});
