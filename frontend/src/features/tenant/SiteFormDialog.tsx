import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FullScreenView } from '../../components/FullScreenView';
import {
  queryErrorCode,
  queryErrorMessage,
  salesContactEmail,
} from '../../lib/api';
import {
  useCreateTenantSiteMutation,
  useUpdateTenantSiteMutation,
  type SitePlanLimits,
  type TenantSite,
} from '../api/tenantApi';
import {
  RISK_LEVELS,
  SITE_STATUSES,
  siteFormSchema,
  type SiteFormValues,
} from './schemas';

interface SiteFormDialogProps {
  open: boolean;
  site: TenantSite | null;
  limits?: SitePlanLimits | null;
  onClose: () => void;
}

const emptyValues: SiteFormValues = {
  code: '',
  name: '',
  address: '',
  city: '',
  department: '',
  risk_level: '',
  status: 'active',
};

function toFormValues(site: TenantSite | null): SiteFormValues {
  if (!site) return emptyValues;
  return {
    code: site.code,
    name: site.name,
    address: site.address ?? '',
    city: site.city ?? '',
    department: site.department ?? '',
    risk_level: site.risk_level ?? '',
    status: site.status,
  };
}

export function SiteFormDialog({
  open,
  site,
  limits = null,
  onClose,
}: SiteFormDialogProps) {
  const [createSite, { isLoading: creating }] = useCreateTenantSiteMutation();
  const [updateSite, { isLoading: updating }] = useUpdateTenantSiteMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [riskUpgradeError, setRiskUpgradeError] = useState(false);
  const saving = creating || updating;
  const limitReached = Boolean(
    limits && !site && limits.site_count >= limits.max_sites,
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SiteFormValues>({
    resolver: zodResolver(siteFormSchema),
    defaultValues: emptyValues,
    mode: 'onBlur',
  });

  useEffect(() => {
    if (open) {
      reset(toFormValues(site));
      setSubmitError(null);
    }
  }, [open, site, reset]);

  async function onSubmit(values: SiteFormValues) {
    setSubmitError(null);
    setRiskUpgradeError(false);
    const common = {
      name: values.name,
      address: values.address || null,
      city: values.city || null,
      department: values.department || null,
      risk_level: values.risk_level || null,
      status: values.status,
    };

    try {
      if (site) {
        await updateSite({ id: site.id, body: common }).unwrap();
      } else {
        await createSite({ code: values.code, ...common }).unwrap();
      }
      onClose();
    } catch (error) {
      if (queryErrorCode(error) === 'site_risk_not_allowed') {
        setRiskUpgradeError(true);
        return;
      }
      setSubmitError(
        queryErrorMessage(error, 'No se pudo guardar la sede. Intenta de nuevo.'),
      );
    }
  }

  return (
    <FullScreenView
      open={open}
      title={site ? 'Editar sede' : 'Nueva sede'}
      eyebrow={site ? 'Sede existente' : 'Alta de sede'}
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {submitError && (
          <p className="alert alert--error" role="alert">
            {submitError}
          </p>
        )}

        {riskUpgradeError && (
          <div className="alert alert--warning" role="alert">
            <strong>Este nivel de riesgo requiere un plan superior.</strong>
            <p>
              Tu plan actual permite los riesgos{' '}
              {limits?.allowed_risk_levels.join(', ') ?? 'configurados'}.
              Para registrar una sede con un riesgo más alto, mejora tu plan y
              ponte en contacto con nuestro equipo comercial.
            </p>
            {salesContactEmail ? (
              <a
                className="button button--ghost button--small"
                href={`mailto:${salesContactEmail}?subject=${encodeURIComponent('Consulta para mejorar el plan de OPTIMUS')}`}
              >
                Contactar al equipo comercial
              </a>
            ) : (
              <p className="field-hint">
                Solicita a tu administrador que se ponga en contacto con el
                equipo comercial de OPTIMUS.
              </p>
            )}
          </div>
        )}

        {site?.is_main && (
          <p className="alert alert--info" role="status">
            Esta es la sede principal de la empresa.
          </p>
        )}

        {limits && (
          <p className="alert alert--info" role="status">
            Plan {limits.plan_name}: riesgos permitidos{' '}
            {limits.allowed_risk_levels.join(', ')}. Sedes{' '}
            {limits.site_count} de {limits.max_sites}.
          </p>
        )}

        {limitReached && (
          <p className="alert alert--warning" role="status">
            La empresa alcanzó el límite de {limits?.max_sites} sedes de su
            plan. Aumenta las licencias contratadas para registrar una nueva.
          </p>
        )}

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Código</span>
            <input
              className="input"
              placeholder="NORTE"
              disabled={Boolean(site)}
              {...register('code')}
            />
            {errors.code && (
              <span className="field-error">{errors.code.message}</span>
            )}
          </label>
          <label className="field">
            <span>Nombre</span>
            <input
              className="input"
              placeholder="Sede Norte"
              {...register('name')}
            />
            {errors.name && (
              <span className="field-error">{errors.name.message}</span>
            )}
          </label>
          <label className="field field--span-2">
            <span>Dirección</span>
            <input
              className="input"
              placeholder="Calle 1 # 2-3"
              {...register('address')}
            />
          </label>
          <label className="field">
            <span>Ciudad</span>
            <input className="input" placeholder="Bogotá" {...register('city')} />
          </label>
          <label className="field">
            <span>Departamento</span>
            <input
              className="input"
              placeholder="Cundinamarca"
              {...register('department')}
            />
          </label>
          <label className="field">
            <span>Nivel de riesgo</span>
            <select className="input select" {...register('risk_level')}>
              <option value="">Heredar de la empresa</option>
              {RISK_LEVELS.map((level) => {
                const allowed = !limits || limits.allowed_risk_levels.includes(level);
                return (
                  <option
                    key={level}
                    value={level}
                    disabled={!allowed}
                    title={
                      allowed
                        ? undefined
                        : 'No permitido por el plan actual de la empresa'
                    }
                  >
                    Riesgo {level}
                    {allowed ? '' : ' · no permitido'}
                  </option>
                );
              })}
            </select>
            {limits && (
              <span className="field-hint">
                El plan permite hasta riesgo{' '}
                {limits.allowed_risk_levels.join(', ')}.
              </span>
            )}
          </label>
          <label className="field">
            <span>Estado</span>
            <select className="input select" {...register('status')}>
              {SITE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === 'active' ? 'Activa' : 'Inactiva'}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="form-note">
          La sede principal se cambia desde la tabla de sedes.
        </p>

        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={saving || limitReached}
          >
            {saving ? 'Guardando…' : site ? 'Guardar cambios' : 'Crear sede'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
