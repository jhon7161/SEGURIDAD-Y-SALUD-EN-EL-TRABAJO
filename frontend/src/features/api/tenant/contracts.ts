import type { TenantBuilder } from './base';
import type {
  CreateLegalContractInput,
  LegalContractCategory,
  LegalContractState,
  LegalContractType,
  LegalContractsResponse,
} from './types/contracts';

export const contractsEndpoints = (builder: TenantBuilder) => ({
  getLegalContractTypes: builder.query<{ items: LegalContractType[] }, void>({
    query: () => '/v1/tenant/legal/contract-types',
    providesTags: ['ContractTypes'],
  }),
  createLegalContractType: builder.mutation<
    { id: string },
    {
      code: string;
      name: string;
      category: LegalContractCategory;
      requires_end_date: boolean;
      max_term_months?: number | null;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/legal/contract-types',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['ContractTypes'],
  }),
  updateLegalContractType: builder.mutation<
    { id: string },
    {
      id: string;
      body: {
        name?: string;
        category?: LegalContractCategory;
        requires_end_date?: boolean;
        max_term_months?: number | null;
        is_active?: boolean;
      };
    }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/legal/contract-types/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['ContractTypes'],
  }),
  getLegalContracts: builder.query<
    LegalContractsResponse,
    {
      search?: string;
      expiry_state?: LegalContractState | 'all';
      contract_type_code?: string;
      employee_id?: string;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/legal/contracts',
      params: args ?? undefined,
    }),
    providesTags: ['LegalContracts'],
  }),
  createLegalContract: builder.mutation<
    { id: string; blocked: boolean },
    CreateLegalContractInput
  >({
    query: (body) => ({
      url: '/v1/tenant/legal/contracts',
      method: 'POST',
      body,
    }),
    invalidatesTags: [
      'LegalContracts',
      'Employees',
      'EmployeeProfile',
      'Shifts',
    ],
  }),
  updateLegalContract: builder.mutation<
    { id: string; blocked: boolean },
    {
      id: string;
      body: {
        contract_type_code?: string;
        contract_number?: string | null;
        start_date?: string;
        end_date?: string | null;
        base_salary_cop?: number | null;
        provider_name?: string | null;
        provider_nit?: string | null;
        provider_contact?: string | null;
        alert_days?: number;
        correction_days?: number;
        document_path?: string | null;
        notes?: string | null;
      };
    }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/legal/contracts/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: [
      'LegalContracts',
      'Employees',
      'EmployeeProfile',
      'Shifts',
    ],
  }),
  finalizeLegalContract: builder.mutation<
    { id: string; end_date: string; blocked: boolean },
    { id: string; end_date?: string; notes?: string | null }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/legal/contracts/${id}/finalize`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['LegalContracts', 'Employees', 'EmployeeProfile', 'Shifts'],
  }),
  exhaustLegalContract: builder.mutation<
    { id: string; blocked: boolean },
    string
  >({
    query: (id) => ({
      url: `/v1/tenant/legal/contracts/${id}/exhaust`,
      method: 'POST',
    }),
    invalidatesTags: ['LegalContracts', 'Shifts'],
  }),
  reopenLegalContract: builder.mutation<
    { id: string; blocked: boolean },
    string
  >({
    query: (id) => ({
      url: `/v1/tenant/legal/contracts/${id}/reopen`,
      method: 'POST',
    }),
    invalidatesTags: ['LegalContracts', 'Shifts'],
  }),
});
