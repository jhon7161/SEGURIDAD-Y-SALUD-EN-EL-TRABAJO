import { fetchBaseQuery, type EndpointBuilder } from '@reduxjs/toolkit/query/react';
import { apiUrl, supabase } from '../../../lib/supabase';

// Invalidar una fuente operativa también refresca sus cifras en el ciclo y en las fichas.
export const ecosystemSources = [
  'SstEcosystem', 'SstSelfAssessment', 'StandardWorkspace',
  'SstManagement', 'RiskMatrix', 'EppDeliveries',
] as const;

export const tenantBaseQuery = fetchBaseQuery({
  baseUrl: apiUrl,
  prepareHeaders: async (headers) => {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) {
      headers.set('authorization', `Bearer ${data.session.access_token}`);
    }
    return headers;
  },
});

export const tenantTags = [
  'TenantSettings',
  'TenantSites',
  'TenantRoles',
  'TenantPermissions',
  'JobProfiles',
  'Employees',
  'EmployeeProfile',
  'Onboarding',
  'EmployeeRequests',
  'EmployeeRequestInbox',
  'Notifications',
  'TenantUsers',
  'Requisitions',
  'Vacancies',
  'Applications',
  'Interviews',
  'SelectionStages',
  'DiscAssessment',
  'Areas',
  'Positions',
  'PlantNeeds',
  'Compliance',
  'Induction',
  'SstCourses',
  'SstCampaign',
  'SstCommunication',
  'Shifts',
  'ContractTypes',
  'LegalContracts',
  'Affiliations',
  'EmoExams',
  'EmoRecommendations',
  'Relocations',
  'HygieneAreas',
  'HygieneEvidence',
  'HygieneMeasurements',
  'HygieneDosimetry',
  'HygieneAlerts',
  'HygieneDashboard',
  'HygieneConfig',
  'SstSelfAssessment',
  'SstEcosystem',
  'SstLegalEngine',
  'SstStandards',
  'SstManagement',
  'SstEquipment',
  'StandardWorkspace',
  'SstAudits',
  'SstMatrices',
  'SstPolicies',
  'SstCases',
  'SstAccountability',
  'EconomicActivity',
  'Sociodemographic',
  'Stability',
  'Committees',
  'RiskMatrix',
  'Sgsst',
  'Profesiograms',
  'EppOverview',
  'EppDeliveries',
  'EppReturns',
  'EmergencyPlan',
  'Payroll',
  'ComplianceAnnual',
  'ComplianceConvivencia',
  'Pesv',
] as const;

export type TenantBuilder = EndpointBuilder<
  typeof tenantBaseQuery,
  (typeof tenantTags)[number],
  'tenantApi'
>;
