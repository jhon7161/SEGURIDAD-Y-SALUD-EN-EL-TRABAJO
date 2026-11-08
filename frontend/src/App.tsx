import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAppDispatch } from './app/hooks';
import { clearSession, loadSession } from './features/auth/authSlice';
import { ChangePasswordPage } from './features/auth/ChangePasswordPage';
import { LoginPage } from './features/auth/LoginPage';
import { PlatformPage } from './features/platform/PlatformPage';
import { EmployeeProfilePage } from './features/tenant/EmployeeProfilePage';
import { EmployeeRequestsPage } from './features/tenant/EmployeeRequestsPage';
import { TenantEmployeesPage } from './features/tenant/TenantEmployeesPage';
import { TenantTeamHistoryPage } from './features/tenant/TenantTeamHistoryPage';
import { TenantOnboardingPage } from './features/tenant/TenantOnboardingPage';
import { EmployeeProfileByIdPage } from './features/tenant/EmployeeProfileByIdPage';
import { TenantHomePage } from './features/tenant/TenantHomePage';
import { TenantPublicPage } from './features/tenant/TenantPublicPage';
import { TenantPublicVacanciesPage } from './features/tenant/TenantPublicVacanciesPage';
import { TenantRecruitmentPage } from './features/tenant/TenantRecruitmentPage';
import { TenantRecruitmentInterviewsPage } from './features/tenant/TenantRecruitmentInterviewsPage';
import { TenantRecruitmentMetricsPage } from './features/tenant/TenantRecruitmentMetricsPage';
import { TenantCompliancePage } from './features/tenant/TenantCompliancePage';
import { TenantAffiliationsPage } from './features/tenant/TenantAffiliationsPage';
import { TenantEmoPage } from './features/tenant/TenantEmoPage';
import { TenantRelocationsPage } from './features/tenant/TenantRelocationsPage';
import { TenantHygienePage } from './features/tenant/TenantHygienePage';
import { TenantRisksPage } from './features/tenant/TenantRisksPage';
import { TenantProfesiogramPage } from './features/tenant/TenantProfesiogramPage';
import { TenantEppPage } from './features/tenant/TenantEppPage';
import { TenantEppDeliveryPage } from './features/tenant/TenantEppDeliveryPage';
import { TenantSstStandardsPage } from './features/tenant/TenantSstStandardsPage';
import { TenantSstAuditPage } from './features/tenant/TenantSstAuditPage';
import { StandardWorkspacePage } from './features/tenant/sst/StandardWorkspacePage';
import { TenantSstManagementPage } from './features/tenant/TenantSstManagementPage';
import { TenantSstMatricesPage } from './features/tenant/TenantSstMatricesPage';
import { TenantSstMatrixEditorPage } from './features/tenant/TenantSstMatrixEditorPage';
import { TenantSstOverviewPage } from './features/tenant/TenantSstOverviewPage';
import { TenantPolicyPage } from './features/tenant/TenantPolicyPage';
import { TenantEconomicActivityPage } from './features/tenant/TenantEconomicActivityPage';
import { TenantInductionPage } from './features/tenant/TenantInductionPage';
import { TenantMyInductionPage } from './features/tenant/TenantMyInductionPage';
import { TenantSociodemographicPage } from './features/tenant/TenantSociodemographicPage';
import { TenantSizesPage } from './features/tenant/TenantSizesPage';
import { TenantStabilityPage } from './features/tenant/TenantStabilityPage';
import { TenantSelfAssessmentPage } from './features/tenant/TenantSelfAssessmentPage';
import { TenantCommitteesPage } from './features/tenant/TenantCommitteesPage';
import { TenantShiftsPage } from './features/tenant/TenantShiftsPage';
import { TenantPayrollPage } from './features/tenant/TenantPayrollPage';
import { TenantLegalPage } from './features/tenant/TenantLegalPage';
import { TenantEmergencyPage } from './features/tenant/emergency/TenantEmergencyPage';
import { TenantStructurePage } from './features/th/TenantStructurePage';
import { TenantPosition360Page } from './features/th/TenantPosition360Page';
import { TenantJobProfilesPage } from './features/tenant/TenantJobProfilesPage';
import { TenantLayout } from './features/tenant/TenantLayout';
import { TenantRolesPage } from './features/tenant/TenantRolesPage';
import { TenantUsersPage } from './features/tenant/TenantUsersPage';
import { TenantSettingsPage } from './features/tenant/TenantSettingsPage';
import { TenantSitesPage } from './features/tenant/TenantSitesPage';
import {
  HomeRedirect,
  RequireAuth,
  RequirePermission,
  RequirePlatformAdmin,
  RequireTenantAccess,
} from './components/RequireAuth';
import { supabase } from './lib/supabase';

export default function App() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    void dispatch(loadSession());

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        dispatch(clearSession());
        return;
      }

      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        // Supabase recomienda no llamar a Auth dentro del callback.
        window.setTimeout(() => {
          void dispatch(loadSession());
        }, 0);
      }
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, [dispatch]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/empresa/:slug" element={<TenantPublicPage />} />
      <Route path="/empresa/:slug/vacantes" element={<TenantPublicVacanciesPage />} />
      <Route path="/empresa/:slug/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/cambiar-contrasena" element={<ChangePasswordPage />} />
        <Route element={<RequirePlatformAdmin />}>
          <Route path="/plataforma" element={<PlatformPage />} />
        </Route>
        <Route element={<RequireTenantAccess />}>
          <Route path="/app" element={<TenantLayout />}>
            <Route index element={<TenantHomePage />} />

            <Route path="comites" element={<TenantCommitteesPage />} />
            <Route path="politica-sst" element={<TenantPolicyPage />} />

            <Route element={<RequirePermission permission="site.read" />}>
              <Route path="sedes" element={<TenantSitesPage />} />
            </Route>

            <Route
              element={<RequirePermission permission="job_profile.read" />}
            >
              <Route path="perfiles" element={<TenantJobProfilesPage />} />
            </Route>

            <Route element={<RequirePermission permission="employee.read" />}>
              <Route path="colaboradores" element={<TenantEmployeesPage />} />
              <Route
                path="colaboradores/:id"
                element={<EmployeeProfileByIdPage />}
              />
              <Route path="onboarding" element={<TenantOnboardingPage />} />
              <Route
                path="perfil-sociodemografico"
                element={<TenantSociodemographicPage />}
              />
              <Route path="estabilidad-laboral" element={<TenantStabilityPage />} />
              <Route path="afiliaciones" element={<TenantAffiliationsPage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  extra={(context) =>
                    Boolean(context.employee_id) ||
                    context.permissions.includes('employee.read')
                  }
                />
              }
            >
              <Route path="vencimientos" element={<TenantCompliancePage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  permission="employee.read"
                  extra={(context) => Boolean(context.can_review_requests)}
                />
              }
            >
              <Route
                path="equipo/historial"
                element={<TenantTeamHistoryPage />}
              />
            </Route>

            <Route
              element={<RequirePermission permission="recruitment.read" />}
            >
              <Route path="reclutamiento" element={<TenantRecruitmentPage />} />
              <Route
                path="reclutamiento/entrevistas"
                element={<TenantRecruitmentInterviewsPage />}
              />
              <Route
                path="reclutamiento/metricas"
                element={<TenantRecruitmentMetricsPage />}
              />
            </Route>

            <Route element={<RequirePermission permission="area.read" />}>
              <Route path="th/estructura" element={<TenantStructurePage />} />
              <Route path="th/cargos/:id" element={<TenantPosition360Page />} />
            </Route>

            <Route element={<RequirePermission permission="sst.manage" />}>
              <Route
                path="sst/induccion"
                element={<TenantInductionPage />}
              />
            </Route>

            <Route element={<RequirePermission permission="sst.read" />}>
              <Route path="emo" element={<TenantEmoPage />} />
              <Route path="reubicaciones" element={<TenantRelocationsPage />} />
              <Route path="higiene" element={<TenantHygienePage />} />
              <Route path="sst/riesgos" element={<TenantRisksPage />} />
              <Route
                path="sst/profesiograma"
                element={<TenantProfesiogramPage />}
              />
              <Route path="sst/epp" element={<TenantEppPage />} />
              <Route path="tallas" element={<TenantSizesPage />} />
              <Route
                path="sst/entrega-epp"
                element={<TenantEppDeliveryPage />}
              />
              <Route path="sst" element={<TenantSstOverviewPage />} />
              <Route
                path="sst/actividad-economica"
                element={<TenantEconomicActivityPage />}
              />
              <Route
                path="sst/autoevaluacion"
                element={<TenantSelfAssessmentPage />}
              />
              <Route path="sst/auditoria" element={<TenantSstAuditPage />} />
              <Route path="sst/estandares" element={<TenantSstStandardsPage />} />
              <Route
                path="sst/estandares/:code"
                element={<StandardWorkspacePage />}
              />
              <Route path="sst/matrices" element={<TenantSstMatricesPage />} />
              <Route
                path="sst/matrices/:id"
                element={<TenantSstMatrixEditorPage />}
              />
              <Route path="sst/gestion" element={<TenantSstManagementPage />} />
              <Route
                path="sst/emergencias"
                element={<TenantEmergencyPage />}
              />
            </Route>

            <Route
              element={<RequirePermission permission="nm.shift.manage" />}
            >
              <Route path="turnos" element={<TenantShiftsPage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  permission={['nm.payroll.read', 'nm.payroll.manage']}
                />
              }
            >
              <Route path="nomina" element={<TenantPayrollPage />} />
            </Route>

            <Route element={<RequirePermission permission="contract.read" />}>
              <Route path="juridica" element={<TenantLegalPage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  permission="employee_request.read"
                  extra={(context) => Boolean(context.can_review_requests)}
                />
              }
            >
              <Route path="novedades" element={<EmployeeRequestsPage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  extra={(context) => Boolean(context.employee_id)}
                />
              }
            >
              <Route path="mi-perfil" element={<EmployeeProfilePage />} />
              <Route
                path="mi-induccion"
                element={<TenantMyInductionPage />}
              />
            </Route>

            <Route element={<RequirePermission permission="role.read" />}>
              <Route path="roles" element={<TenantRolesPage />} />
            </Route>

            <Route element={<RequirePermission permission="membership.read" />}>
              <Route path="usuarios" element={<TenantUsersPage />} />
            </Route>

            <Route element={<RequirePermission permission="settings.read" />}>
              <Route path="configuracion" element={<TenantSettingsPage />} />
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
