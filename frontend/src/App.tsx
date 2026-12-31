import { Suspense, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAppDispatch } from './app/hooks';
import { clearSession, loadSession, updateSessionUser } from './features/auth/authSlice';
import { LoginPage } from './features/auth/LoginPage';
import { TenantPublicPage } from './features/tenant/TenantPublicPage';
import { TenantPublicVacanciesPage } from './features/tenant/TenantPublicVacanciesPage';
import { TenantLayout } from './features/tenant/TenantLayout';
import {
  LegacyMatrixRedirect,
  LegacySstCaseRedirect,
  LegacyStandardRedirect,
} from './features/tenant/sst/LegacyRedirects';
import {
  HomeRedirect,
  RequireAuth,
  RequirePermission,
  RequirePlatformAdmin,
  RequireTenantAccess,
} from './components/RequireAuth';
import { LegacyParamRedirect, LegacyRedirect } from './components/ModuleTabs';
import { LoadingScreen } from './components/LoadingScreen';
import { ThemeProvider } from './context/ThemeContext';
import { lazyNamed } from './lib/lazyNamed';
import { supabase } from './lib/supabase';

const ChangePasswordPage = lazyNamed(
  () => import('./features/auth/ChangePasswordPage'),
  'ChangePasswordPage',
);
const ResetPasswordPage = lazyNamed(
  () => import('./features/auth/ResetPasswordPage'),
  'ResetPasswordPage',
);
const PlatformPage = lazyNamed(
  () => import('./features/platform/PlatformPage'),
  'PlatformPage',
);
const MiPerfilPage = lazyNamed(
  () => import('./features/tenant/MiPerfilPage'),
  'MiPerfilPage',
);
const EmployeeRequestsPage = lazyNamed(
  () => import('./features/tenant/EmployeeRequestsPage'),
  'EmployeeRequestsPage',
);
const ColaboradoresPage = lazyNamed(
  () => import('./features/tenant/ColaboradoresPage'),
  'ColaboradoresPage',
);
const TenantOnboardingPage = lazyNamed(
  () => import('./features/tenant/TenantOnboardingPage'),
  'TenantOnboardingPage',
);
const TenantHomePage = lazyNamed(
  () => import('./features/tenant/TenantHomePage'),
  'TenantHomePage',
);
const ReclutamientoPage = lazyNamed(
  () => import('./features/tenant/ReclutamientoPage'),
  'ReclutamientoPage',
);
const TenantCompliancePage = lazyNamed(
  () => import('./features/tenant/TenantCompliancePage'),
  'TenantCompliancePage',
);
const AfiliacionesPage = lazyNamed(
  () => import('./features/tenant/AfiliacionesPage'),
  'AfiliacionesPage',
);
const TenantEppPage = lazyNamed(
  () => import('./features/tenant/TenantEppPage'),
  'TenantEppPage',
);
const SaludOcupacionalPage = lazyNamed(
  () => import('./features/tenant/SaludOcupacionalPage'),
  'SaludOcupacionalPage',
);
const RiesgosPage = lazyNamed(
  () => import('./features/tenant/RiesgosPage'),
  'RiesgosPage',
);
const TenantSstManagementPage = lazyNamed(
  () => import('./features/tenant/TenantSstManagementPage'),
  'TenantSstManagementPage',
);
const CumplimientoPage = lazyNamed(
  () => import('./features/compliance/CumplimientoPage'),
  'CumplimientoPage',
);
const ComitesConvivenciaPage = lazyNamed(
  () => import('./features/tenant/ComitesConvivenciaPage'),
  'ComitesConvivenciaPage',
);
const PesvPage = lazyNamed(
  () => import('./features/tenant/pesv/PesvPage'),
  'PesvPage',
);
const SstAtelPage = lazyNamed(
  () => import('./features/tenant/sst/SstAtelPage'),
  'SstAtelPage',
);
const SstHubPage = lazyNamed(
  () => import('./features/tenant/sst/SstHubPage'),
  'SstHubPage',
);
const TenantSstLayout = lazyNamed(
  () => import('./features/tenant/sst/TenantSstLayout'),
  'TenantSstLayout',
);
const TenantSstCasesPage = lazyNamed(
  () => import('./features/tenant/sst/TenantSstCasesPage'),
  'TenantSstCasesPage',
);
const SstRoutePage = lazyNamed(
  () => import('./features/tenant/sst/SstRoutePage'),
  'SstRoutePage',
);
const SstInspectionsPage = lazyNamed(
  () => import('./features/tenant/sst/SstInspectionsPage'),
  'SstInspectionsPage',
);
const SstCommunicationPage = lazyNamed(
  () => import('./features/tenant/sst/SstCommunicationPage'),
  'SstCommunicationPage',
);
const SstDireccionPage = lazyNamed(
  () => import('./features/tenant/sst/SstDireccionPage'),
  'SstDireccionPage',
);
const TenantInductionPage = lazyNamed(
  () => import('./features/tenant/TenantInductionPage'),
  'TenantInductionPage',
);
const TenantShiftsPage = lazyNamed(
  () => import('./features/tenant/TenantShiftsPage'),
  'TenantShiftsPage',
);
const TenantPayrollPage = lazyNamed(
  () => import('./features/tenant/TenantPayrollPage'),
  'TenantPayrollPage',
);
const TenantLegalPage = lazyNamed(
  () => import('./features/tenant/TenantLegalPage'),
  'TenantLegalPage',
);
const TenantEmergencyPage = lazyNamed(
  () => import('./features/tenant/emergency/TenantEmergencyPage'),
  'TenantEmergencyPage',
);
const EstructuraPage = lazyNamed(
  () => import('./features/tenant/EstructuraPage'),
  'EstructuraPage',
);
const TenantRolesPage = lazyNamed(
  () => import('./features/tenant/TenantRolesPage'),
  'TenantRolesPage',
);
const TenantUsersPage = lazyNamed(
  () => import('./features/tenant/TenantUsersPage'),
  'TenantUsersPage',
);
const TenantSettingsPage = lazyNamed(
  () => import('./features/tenant/TenantSettingsPage'),
  'TenantSettingsPage',
);

export default function App() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    void dispatch(loadSession());

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        dispatch(clearSession());
        return;
      }
      if (event === 'USER_UPDATED' && session) {
        dispatch(updateSessionUser(session.user));
        return;
      }

      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED'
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
    <ThemeProvider>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/restablecer-contrasena" element={<ResetPasswordPage />} />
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

              <Route path="comites" element={<ComitesConvivenciaPage />} />
              <Route
                path="politica-sst"
                element={
                  <LegacyRedirect
                    to="/app/sst/direccion"
                    section="politica"
                  />
                }
              />
              <Route
                path="perfil-sociodemografico"
                element={
                  <LegacyRedirect
                    to="/app/sst/salud"
                    section="sociodemografico"
                  />
                }
              />
              <Route
                path="emo"
                element={
                  <LegacyRedirect to="/app/sst/salud" section="emo" />
                }
              />
              <Route
                path="reubicaciones"
                element={
                  <LegacyRedirect
                    to="/app/sst/salud"
                    section="reubicaciones"
                  />
                }
              />
              <Route
                path="higiene"
                element={
                  <LegacyRedirect to="/app/sst/riesgos" section="higiene" />
                }
              />

              <Route
                element={
                  <RequirePermission
                    permission={['site.read', 'job_profile.read', 'area.read']}
                  />
                }
              >
                <Route path="estructura" element={<EstructuraPage />} />
              </Route>
              <Route
                path="sedes"
                element={
                  <LegacyRedirect to="/app/estructura" section="sedes" />
                }
              />
              <Route
                path="perfiles"
                element={
                  <LegacyRedirect to="/app/estructura" section="perfiles" />
                }
              />

              <Route element={<RequirePermission permission="employee.read" />}>
                <Route path="colaboradores" element={<ColaboradoresPage />} />
                <Route
                  path="colaboradores/:id"
                  element={
                    <LegacyParamRedirect
                      to="/app/colaboradores"
                      routeParam="id"
                      queryParam="colaborador"
                    />
                  }
                />
                <Route path="onboarding" element={<TenantOnboardingPage />} />
                <Route
                  path="estabilidad-laboral"
                  element={
                    <LegacyRedirect
                      to="/app/colaboradores"
                      section="estabilidad"
                    />
                  }
                />
              </Route>

              <Route
                element={
                  <RequirePermission
                    permission="employee.read"
                    extra={(context) => Boolean(context.employee_id)}
                  />
                }
              >
                <Route path="afiliaciones" element={<AfiliacionesPage />} />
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
                  element={
                    <LegacyRedirect
                      to="/app/colaboradores"
                      section="historial"
                    />
                  }
                />
              </Route>

              <Route
                element={<RequirePermission permission="recruitment.read" />}
              >
                <Route path="reclutamiento" element={<ReclutamientoPage />} />
                <Route
                  path="reclutamiento/entrevistas"
                  element={
                    <LegacyRedirect
                      to="/app/reclutamiento"
                      section="entrevistas"
                    />
                  }
                />
                <Route
                  path="reclutamiento/metricas"
                  element={
                    <LegacyRedirect
                      to="/app/reclutamiento"
                      section="metricas"
                    />
                  }
                />
              </Route>

              <Route
                path="th/estructura"
                element={
                  <LegacyRedirect to="/app/estructura" section="estructura" />
                }
              />
              <Route
                path="th/cargos/:id"
                element={
                  <LegacyParamRedirect
                    to="/app/estructura"
                    routeParam="id"
                    queryParam="cargo"
                    section="estructura"
                  />
                }
              />

              <Route element={<RequirePermission permission={['sst.read', 'employee.read']} />}>
                <Route
                  path="tallas"
                  element={
                    <LegacyRedirect
                      to="/app/sst/operacion/epp"
                      extra={{ tab: 'sizes' }}
                    />
                  }
                />
              </Route>

              <Route
                path="sst/actividad-economica"
                element={
                  <LegacyRedirect
                    to="/app/sst/direccion"
                    section="actividad-economica"
                  />
                }
              />
              <Route
                path="sst/autoevaluacion"
                element={
                  <LegacyRedirect to="/app/sst" section="mapa" />
                }
              />
              <Route
                path="sst/auditoria"
                element={
                  <LegacyRedirect to="/app/sst" section="auditoria" />
                }
              />
              <Route
                path="sst/estandares"
                element={
                  <LegacyRedirect to="/app/sst" section="mapa" />
                }
              />
              <Route
                path="sst/estandares/:code"
                element={<LegacyStandardRedirect />}
              />
              <Route
                path="sst/matrices"
                element={
                  <LegacyRedirect to="/app/sst/riesgos" section="matrices" />
                }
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
                element={
                  <LegacyRedirect
                    to="/app/sst/salud"
                    section="profesiograma"
                  />
                }
              />
              <Route
                path="sst/epp"
                element={<Navigate to="/app/sst/operacion/epp" replace />}
              />
              <Route
                path="sst/entrega-epp"
                element={
                  <LegacyRedirect
                    to="/app/sst/operacion/epp"
                    extra={{ tab: 'deliver' }}
                  />
                }
              />

              <Route path="sst" element={<TenantSstLayout />}>
                <Route
                  path="dominios/:domainId"
                  element={
                    <LegacyRedirect to="/app/sst" section="mapa" />
                  }
                />
                <Route path="eventos" element={<RequirePermission permission={['sst.read', 'sst.manage']} />}>
                  <Route path="" element={<SstAtelPage />} />
                </Route>
                <Route index element={<SstHubPage />} />
                <Route
                  path="direccion"
                  element={<SstDireccionPage />}
                />
                <Route
                  path="direccion/politica"
                  element={
                    <LegacyRedirect
                      to="/app/sst/direccion"
                      section="politica"
                    />
                  }
                />
                <Route path="casos" element={<TenantSstCasesPage />} />
                <Route
                  path="casos/nuevo"
                  element={
                    <LegacyRedirect
                      to="/app/sst/comunicacion"
                      extra={{ caso: 'nuevo' }}
                    />
                  }
                />
                <Route
                  path="casos/:id"
                  element={<LegacySstCaseRedirect />}
                />
                <Route
                  path="personas/comites"
                  element={
                    <LegacyRedirect to="/app/comites" section="copasst" />
                  }
                />
                <Route
                  element={<RequirePermission permission="sst.medical.read" />}
                >
                  <Route
                    path="salud/sociodemografico"
                    element={
                      <LegacyRedirect
                        to="/app/sst/salud"
                        section="sociodemografico"
                      />
                    }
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
                <Route
                  element={
                    <RequirePermission
                      permission={['sst.read', 'sst.medical.read']}
                    />
                  }
                >
                  <Route path="salud" element={<SaludOcupacionalPage />} />
                </Route>
                <Route element={<RequirePermission permission="sst.read" />}>
                  <Route
                    path="direccion/rendicion"
                    element={
                      <LegacyRedirect
                        to="/app/sst/direccion"
                        section="rendicion"
                      />
                    }
                  />
                  <Route
                    path="direccion/actividad-economica"
                    element={
                      <LegacyRedirect
                        to="/app/sst/direccion"
                        section="actividad-economica"
                      />
                    }
                  />
                  <Route path="riesgos" element={<RiesgosPage />} />
                  <Route
                    path="riesgos/matrices"
                    element={
                      <LegacyRedirect
                        to="/app/sst/riesgos"
                        section="matrices"
                      />
                    }
                  />
                  <Route
                    path="riesgos/matrices/:id"
                    element={<LegacyMatrixRedirect />}
                  />
                  <Route
                    path="riesgos/higiene"
                    element={
                      <LegacyRedirect
                        to="/app/sst/riesgos"
                        section="higiene"
                      />
                    }
                  />
                  <Route
                    path="salud/profesiograma"
                    element={
                      <LegacyRedirect
                        to="/app/sst/salud"
                        section="profesiograma"
                      />
                    }
                  />
                  <Route
                    path="salud/emo"
                    element={
                      <LegacyRedirect to="/app/sst/salud" section="emo" />
                    }
                  />
                  <Route
                    element={<RequirePermission permission="sst.medical.read" />}
                  >
                    <Route
                      path="salud/reubicaciones"
                      element={
                        <LegacyRedirect
                          to="/app/sst/salud"
                          section="reubicaciones"
                        />
                      }
                    />
                    <Route
                      path="salud/sve"
                      element={
                        <LegacyRedirect to="/app/sst/salud" section="sve" />
                      }
                    />
                  </Route>
                  <Route path="operacion/epp" element={<TenantEppPage />} />
                  <Route
                    path="operacion/entrega-epp"
                    element={
                      <LegacyRedirect
                        to="/app/sst/operacion/epp"
                        extra={{ tab: 'deliver' }}
                      />
                    }
                  />
                  <Route
                    path="emergencias"
                    element={<TenantEmergencyPage />}
                  />
                  <Route
                    path="cumplimiento/autoevaluacion"
                    element={
                      <LegacyRedirect to="/app/sst" section="mapa" />
                    }
                  />
                  <Route
                    path="cumplimiento/mapa"
                    element={
                      <LegacyRedirect to="/app/sst" section="mapa" />
                    }
                  />
                  <Route
                    path="cumplimiento/mediciones"
                    element={
                      <LegacyRedirect
                        to="/app/sst"
                        section="mediciones"
                      />
                    }
                  />
                  <Route
                    path="cumplimiento/estandares"
                    element={
                      <LegacyRedirect to="/app/sst" section="mapa" />
                    }
                  />
                  <Route
                    path="cumplimiento/estandares/:code"
                    element={<LegacyStandardRedirect />}
                  />
                  <Route
                    path="cumplimiento/auditoria"
                    element={
                      <LegacyRedirect
                        to="/app/sst"
                        section="auditoria"
                      />
                    }
                  />
                  <Route
                    path="cumplimiento/condicionales"
                    element={
                      <LegacyRedirect
                        to="/app/sst"
                        section="condicionales"
                      />
                    }
                  />
                  <Route path="ruta" element={<SstRoutePage />} />
                  <Route
                    path="consolidado"
                    element={
                      <LegacyRedirect
                        to="/app/sst"
                        section="ciclo"
                      />
                    }
                  />
                  <Route path="ronda-mensual" element={<SstRoutePage />} />
                  <Route path="campana" element={<SstRoutePage />} />
                  <Route path="inspecciones" element={<SstInspectionsPage />} />
                  <Route path="comunicacion" element={<SstCommunicationPage />} />
                  <Route
                    path="entorno-saludable"
                    element={
                      <LegacyRedirect to="/app/sst/salud" section="entorno" />
                    }
                  />
                  <Route
                    path="sgsst"
                    element={
                      <LegacyRedirect to="/app/sst" section="mapa" />
                    }
                  />
                  <Route
                    path="sgsst/configuracion"
                    element={
                      <LegacyRedirect to="/app/sst" section="mapa" />
                    }
                  />
                  <Route
                    path="sgsst/:componentCode"
                    element={
                      <LegacyParamRedirect
                        to="/app/sst"
                        routeParam="componentCode"
                        queryParam="componente"
                        section="mapa"
                      />
                    }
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
                <Route path="mi-perfil" element={<MiPerfilPage />} />
                <Route
                  path="mi-induccion"
                  element={
                    <LegacyRedirect
                      to="/app/mi-perfil"
                      section="induccion"
                    />
                  }
                />
                <Route
                  path="mi-capacitacion"
                  element={
                    <LegacyRedirect
                      to="/app/mi-perfil"
                      section="capacitacion"
                    />
                  }
                />
              </Route>

              <Route
                path="convivencia"
                element={
                  <LegacyRedirect
                    to="/app/comites"
                    section="convivencia"
                    extra={{ vista: 'gestion' }}
                  />
                }
              />
              <Route
                path="cumplimiento/obligaciones/:id"
                element={
                  <LegacyParamRedirect
                    to="/app/cumplimiento"
                    routeParam="id"
                    queryParam="obligacion"
                  />
                }
              />
              <Route
                element={
                  <RequirePermission
                    permission="compliance.read"
                    extra={(context) => Boolean(context.employee_id)}
                  />
                }
              >
                <Route path="cumplimiento" element={<CumplimientoPage />} />
              </Route>
              <Route
                path="cumplimiento/calendario"
                element={
                  <LegacyRedirect
                    to="/app/cumplimiento"
                    section="calendario"
                  />
                }
              />
              <Route
                path="cumplimiento/cierre"
                element={
                  <LegacyRedirect to="/app/cumplimiento" section="cierre" />
                }
              />
              <Route
                path="cumplimiento/anual"
                element={<Navigate to="/app/cumplimiento" replace />}
              />
              <Route
                path="cumplimiento/tablero"
                element={<Navigate to="/app/cumplimiento" replace />}
              />
              <Route
                path="cumplimiento/calendario-anual"
                element={
                  <LegacyRedirect
                    to="/app/cumplimiento"
                    section="calendario"
                  />
                }
              />
              <Route
                path="cumplimiento/cierre-anual"
                element={
                  <LegacyRedirect to="/app/cumplimiento" section="cierre" />
                }
              />
              <Route
                element={
                  <RequirePermission permission={['sst.read', 'pesv.manage', 'sst.manage']} />
                }
              >
                <Route path="pesv" element={<PesvPage />} />
              </Route>
              <Route path="sst/pesv" element={<Navigate to="/app/pesv" replace />} />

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
      </Suspense>
    </ThemeProvider>
  );
}
