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
import { TenantSvePage } from './features/tenant/TenantSvePage';
import { TenantEppPage } from './features/tenant/TenantEppPage';
import { TenantEppDeliveryPage } from './features/tenant/TenantEppDeliveryPage';
import { TenantSstAuditPage } from './features/tenant/TenantSstAuditPage';
import { StandardWorkspacePage } from './features/tenant/sst/StandardWorkspacePage';
import { TenantSstManagementPage } from './features/tenant/TenantSstManagementPage';
import { TenantSstMatricesPage } from './features/tenant/TenantSstMatricesPage';
import { TenantSstMatrixEditorPage } from './features/tenant/TenantSstMatrixEditorPage';
import { TenantSstLayout } from './features/tenant/sst/TenantSstLayout';
import { TenantSstLandingPage } from './features/tenant/sst/TenantSstLandingPage';
import { TenantSstMeasurementsPage } from './features/tenant/sst/TenantSstMeasurementsPage';
import { TenantSstDomainPage } from './features/tenant/sst/TenantSstDomainPage';
import { SstStandardsMapPage } from './features/tenant/sst/SstStandardsMapPage';
import {
  LegacyMatrixRedirect,
  LegacyStandardRedirect,
} from './features/tenant/sst/LegacyRedirects';
import { TenantPolicyPage } from './features/tenant/TenantPolicyPage';
import { TenantEconomicActivityPage } from './features/tenant/TenantEconomicActivityPage';
import { TenantInductionPage } from './features/tenant/TenantInductionPage';
import { TenantMyInductionPage } from './features/tenant/TenantMyInductionPage';
import { TenantSociodemographicPage } from './features/tenant/TenantSociodemographicPage';
import { TenantSizesPage } from './features/tenant/TenantSizesPage';
import { TenantStabilityPage } from './features/tenant/TenantStabilityPage';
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

            <Route
              path="comites"
              element={<Navigate to="/app/sst/personas/comites" replace />}
            />
            <Route
              path="politica-sst"
              element={<Navigate to="/app/sst/direccion/politica" replace />}
            />
            <Route
              path="perfil-sociodemografico"
              element={
                <Navigate to="/app/sst/salud/sociodemografico" replace />
              }
            />
            <Route
              path="emo"
              element={<Navigate to="/app/sst/salud/emo" replace />}
            />
            <Route
              path="reubicaciones"
              element={<Navigate to="/app/sst/salud/reubicaciones" replace />}
            />
            <Route
              path="higiene"
              element={<Navigate to="/app/sst/riesgos/higiene" replace />}
            />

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

            <Route element={<RequirePermission permission={['sst.read', 'employee.read']} />}>
              <Route path="tallas" element={<TenantSizesPage />} />
            </Route>

            <Route
              path="sst/actividad-economica"
              element={
                <Navigate
                  to="/app/sst/direccion/actividad-economica"
                  replace
                />
              }
            />
            <Route
              path="sst/autoevaluacion"
              element={
                <Navigate to="/app/sst/cumplimiento/mapa" replace />
              }
            />
            <Route
              path="sst/auditoria"
              element={
                <Navigate to="/app/sst/cumplimiento/auditoria" replace />
              }
            />
            <Route
              path="sst/estandares"
              element={
                <Navigate to="/app/sst/cumplimiento/mapa" replace />
              }
            />
            <Route
              path="sst/estandares/:code"
              element={<LegacyStandardRedirect />}
            />
            <Route
              path="sst/matrices"
              element={<Navigate to="/app/sst/riesgos/matrices" replace />}
            />
            <Route path="sst/matrices/:id" element={<LegacyMatrixRedirect />} />
            <Route
              path="sst/gestion"
              element={<Navigate to="/app/sst/mejora" replace />}
            />
            <Route
              path="sst/induccion"
              element={<Navigate to="/app/sst/personas/induccion" replace />}
            />
            <Route
              path="sst/profesiograma"
              element={<Navigate to="/app/sst/salud/profesiograma" replace />}
            />
            <Route
              path="sst/epp"
              element={<Navigate to="/app/sst/operacion/epp" replace />}
            />
            <Route
              path="sst/entrega-epp"
              element={<Navigate to="/app/sst/operacion/entrega-epp" replace />}
            />

            <Route path="sst" element={<TenantSstLayout />}>
              <Route
                path="dominios/:domainId"
                element={<TenantSstDomainPage />}
              />
              <Route index element={<TenantSstLandingPage />} />
              <Route
                path="direccion/politica"
                element={<TenantPolicyPage />}
              />
              <Route
                path="personas/comites"
                element={<TenantCommitteesPage />}
              />
              <Route
                element={<RequirePermission permission="employee.read" />}
              >
                <Route
                  path="salud/sociodemografico"
                  element={<TenantSociodemographicPage />}
                />
              </Route>
              <Route
                element={<RequirePermission permission="sst.manage" />}
              >
                <Route
                  path="personas/induccion"
                  element={<TenantInductionPage />}
                />
              </Route>
              <Route element={<RequirePermission permission="sst.read" />}>
                <Route
                  path="direccion/actividad-economica"
                  element={<TenantEconomicActivityPage />}
                />
                <Route path="riesgos" element={<TenantRisksPage />} />
                <Route
                  path="riesgos/matrices"
                  element={<TenantSstMatricesPage />}
                />
                <Route
                  path="riesgos/matrices/:id"
                  element={<TenantSstMatrixEditorPage />}
                />
                <Route
                  path="riesgos/higiene"
                  element={<TenantHygienePage />}
                />
                <Route
                  path="salud/profesiograma"
                  element={<TenantProfesiogramPage />}
                />
                <Route path="salud/emo" element={<TenantEmoPage />} />
                <Route
                  path="salud/reubicaciones"
                  element={<TenantRelocationsPage />}
                />
                <Route path="salud/sve" element={<TenantSvePage />} />
                <Route path="operacion/epp" element={<TenantEppPage />} />
                <Route
                  path="operacion/entrega-epp"
                  element={<TenantEppDeliveryPage />}
                />
                <Route
                  path="emergencias"
                  element={<TenantEmergencyPage />}
                />
                <Route
                  path="cumplimiento/autoevaluacion"
                  element={
                    <Navigate to="/app/sst/cumplimiento/mapa" replace />
                  }
                />
                <Route
                  path="cumplimiento/mapa"
                  element={<SstStandardsMapPage />}
                />
                <Route
                  path="cumplimiento/mediciones"
                  element={<TenantSstMeasurementsPage />}
                />
                <Route
                  path="cumplimiento/estandares"
                  element={
                    <Navigate to="/app/sst/cumplimiento/mapa" replace />
                  }
                />
                <Route
                  path="cumplimiento/estandares/:code"
                  element={<StandardWorkspacePage />}
                />
                <Route
                  path="cumplimiento/auditoria"
                  element={<TenantSstAuditPage />}
                />
                <Route path="mejora" element={<TenantSstManagementPage />} />
              </Route>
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
