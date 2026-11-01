import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import {
  useGetTenantSettingsQuery,
  useUpdateTenantSettingsMutation,
  type TenantSettingsResponse,
  type UpdateTenantSettingsInput,
} from '../api/tenantApi';
import {
  tenantSettingsFormSchema,
  type TenantSettingsFormValues,
} from './schemas';

const emptyValues: TenantSettingsFormValues = {
  display_name: '',
  legal_name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  department: '',
  logo_url: '',
  primary_color: '',
  login_message: '',
  social: {
    website: '',
    instagram: '',
    facebook: '',
    linkedin: '',
    whatsapp: '',
  },
  notifications: {
    email_enabled: true,
    sms_enabled: false,
    license_warning: true,
    contract_expiry: true,
  },
  employee_shift_board_scope: 'own_month',
};

function settingsToForm(data: TenantSettingsResponse): TenantSettingsFormValues {
  return {
    display_name: data.company.display_name,
    legal_name: data.company.legal_name,
    email: data.company.email ?? '',
    phone: data.company.phone ?? '',
    address: data.company.address ?? '',
    city: data.company.city ?? '',
    department: data.company.department ?? '',
    logo_url: data.settings.branding.logo_url ?? data.company.logo_url ?? '',
    primary_color:
      data.settings.branding.primary_color ?? data.company.primary_color ?? '',
    login_message: data.settings.login_message ?? '',
    social: {
      website: data.settings.social.website ?? '',
      instagram: data.settings.social.instagram ?? '',
      facebook: data.settings.social.facebook ?? '',
      linkedin: data.settings.social.linkedin ?? '',
      whatsapp: data.settings.social.whatsapp ?? '',
    },
    notifications: {
      email_enabled: data.settings.notifications.email_enabled ?? true,
      sms_enabled: data.settings.notifications.sms_enabled ?? false,
      license_warning: data.settings.notifications.license_warning ?? true,
      contract_expiry: data.settings.notifications.contract_expiry ?? true,
    },
    employee_shift_board_scope:
      data.settings.employee_shift_board_scope ?? 'own_month',
  };
}

export function TenantSettingsPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data, isLoading, isError } = useGetTenantSettingsQuery();
  const [updateSettings, { isLoading: saving }] =
    useUpdateTenantSettingsMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const canEdit = Boolean(
    context?.permissions.includes('settings.update') && !context.read_only,
  );
  const canUpdateTenant = Boolean(
    context?.permissions.includes('tenant.update'),
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TenantSettingsFormValues>({
    resolver: zodResolver(tenantSettingsFormSchema),
    defaultValues: emptyValues,
    mode: 'onBlur',
  });

  useEffect(() => {
    if (data) reset(settingsToForm(data));
  }, [data, reset]);

  async function onSubmit(values: TenantSettingsFormValues) {
    setSubmitError(null);
    setSuccess(false);

    const payload: UpdateTenantSettingsInput = {
      branding: {
        logo_url: values.logo_url || null,
        primary_color: values.primary_color || null,
      },
      contact: {
        email: values.email || null,
        phone: values.phone || null,
        address: values.address || null,
        city: values.city || null,
        department: values.department || null,
      },
      social: {
        website: values.social.website || null,
        instagram: values.social.instagram || null,
        facebook: values.social.facebook || null,
        linkedin: values.social.linkedin || null,
        whatsapp: values.social.whatsapp || null,
      },
      notifications: values.notifications,
      login_message: values.login_message || null,
      employee_shift_board_scope: values.employee_shift_board_scope,
    };

    if (canUpdateTenant) {
      payload.display_name = values.display_name;
      payload.legal_name = values.legal_name;
      payload.email = values.email || null;
      payload.phone = values.phone || null;
      payload.address = values.address || null;
      payload.city = values.city || null;
      payload.department = values.department || null;
      payload.logo_url = values.logo_url || null;
      payload.primary_color = values.primary_color || null;
    }

    try {
      const result = await updateSettings(payload).unwrap();
      reset(settingsToForm(result));
      setSuccess(true);
    } catch (error) {
      setSubmitError(
        queryErrorMessage(error, 'No se pudo guardar la configuración.'),
      );
    }
  }

  if (isLoading) {
    return (
      <div className="table-loading">
        <span className="spinner" aria-hidden="true" />
        Cargando configuración…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert tone="error">
        No se pudo cargar la configuración de la empresa.
      </Alert>
    );
  }

  return (
    <>
      <div className="page-heading">
        <span className="module-chip">Empresa · Configuración</span>
        <h1>Identidad y preferencias</h1>
        <p>
          Actualiza los datos visibles de la empresa, el material de marca, las
          preferencias de notificación y el autoservicio de turnos.
        </p>
      </div>

      <section className="panel" aria-labelledby="company-domain-title">
        <div className="panel-header">
          <div>
            <h2 id="company-domain-title">Dominio de la empresa</h2>
            <p>Dirección exacta que funciona hoy para esta empresa.</p>
          </div>
        </div>
        <div className="access-list">
          <div>
            <span className="copy-label">URL exacta (funcional)</span>
            <code className="copy-value">{data.access.domain_url}</code>
          </div>
          <div>
            <span className="copy-label">Acceso de la empresa</span>
            <code className="copy-value">{data.access.login_url}</code>
          </div>
          <div>
            <span className="copy-label">Dominio reservado</span>
            <code className="copy-value">{data.access.reserved_domain}</code>
          </div>
          <div>
            <span className="copy-label">Ruta local</span>
            <code className="copy-value">{data.access.local_public_path}</code>
          </div>
        </div>
        <p className="form-note">
          El dominio reservado se activará cuando se configure el DNS wildcard.
          Mientras tanto, usa la URL exacta.
        </p>
      </section>

      {!canEdit && (
        <Alert tone="warning">
          Tu rol no puede modificar la configuración de la empresa.
        </Alert>
      )}
      {!canUpdateTenant && canEdit && (
        <Alert tone="info">
          Puedes cambiar la marca y el contacto, pero no la razón social ni el
          nombre comercial.
        </Alert>
      )}

      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {submitError && <Alert tone="error">{submitError}</Alert>}
        {success && (
          <Alert tone="success">Los cambios se guardaron correctamente.</Alert>
        )}

        <fieldset
          className="form-section"
          disabled={!canEdit || !canUpdateTenant}
        >
          <legend className="sr-only">Datos de la empresa</legend>
          <div className="form-section-heading">
            <h3>Datos de la empresa</h3>
            <p>
              La razón social y el NIT son datos legales. El nombre comercial es
              el que se muestra en el panel.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Nombre comercial</span>
              <input className="input" {...register('display_name')} />
              {errors.display_name && (
                <span className="field-error">
                  {errors.display_name.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>Razón social</span>
              <input className="input" {...register('legal_name')} />
              {errors.legal_name && (
                <span className="field-error">{errors.legal_name.message}</span>
              )}
            </label>
            <label className="field">
              <span>NIT / documento</span>
              <input className="input" value={data.company.tax_id} readOnly />
              <span className="field-hint">
                Solo la plataforma puede modificar este dato.
              </span>
            </label>
            <label className="field">
              <span>Nivel de riesgo</span>
              <input className="input" value={data.company.risk_level} readOnly />
              <span className="field-hint">
                Validado por la plataforma según la actividad.
              </span>
            </label>
            <label className="field">
              <span>Correo de contacto</span>
              <input className="input" type="email" {...register('email')} />
              {errors.email && (
                <span className="field-error">{errors.email.message}</span>
              )}
            </label>
            <label className="field">
              <span>Teléfono</span>
              <input className="input" {...register('phone')} />
            </label>
            <label className="field field--span-2">
              <span>Dirección</span>
              <input className="input" {...register('address')} />
            </label>
            <label className="field">
              <span>Ciudad</span>
              <input className="input" {...register('city')} />
            </label>
            <label className="field">
              <span>Departamento</span>
              <input className="input" {...register('department')} />
            </label>
          </div>
        </fieldset>

        <fieldset className="form-section" disabled={!canEdit}>
          <legend className="sr-only">Marca y acceso</legend>
          <div className="form-section-heading">
            <h3>Marca y mensaje de acceso</h3>
            <p>
              Personaliza el logo, el color principal y el mensaje que verán los
              usuarios al entrar.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>URL del logo</span>
              <input
                className="input"
                placeholder="https://…/logo.png"
                {...register('logo_url')}
              />
              {errors.logo_url && (
                <span className="field-error">{errors.logo_url.message}</span>
              )}
            </label>
            <label className="field">
              <span>Color principal</span>
              <div className="color-field">
                <input
                  type="color"
                  className="color-input"
                  aria-label="Selector de color"
                  value={data.settings.branding.primary_color ?? '#0047ab'}
                  disabled
                />
                <input
                  className="input"
                  placeholder="#0047ab"
                  {...register('primary_color')}
                />
              </div>
              {errors.primary_color && (
                <span className="field-error">
                  {errors.primary_color.message}
                </span>
              )}
            </label>
            <label className="field field--span-2">
              <span>Mensaje de acceso</span>
              <textarea
                className="input textarea"
                rows={3}
                placeholder="Bienvenido a la plataforma SST de tu empresa."
                {...register('login_message')}
              />
              {errors.login_message && (
                <span className="field-error">
                  {errors.login_message.message}
                </span>
              )}
            </label>
          </div>
        </fieldset>

        <fieldset className="form-section" disabled={!canEdit}>
          <legend className="sr-only">Autoservicio del colaborador</legend>
          <div className="form-section-heading">
            <h3>Autoservicio del colaborador</h3>
            <p>
              Elige qué información de turnos puede ver el colaborador en su
              perfil. La nómina siempre muestra únicamente sus propios valores.
            </p>
          </div>
          <label className="field">
            <span>Cuadro de turnos visible para el colaborador</span>
            <select
              className="input"
              {...register('employee_shift_board_scope')}
            >
              <option value="own_month">Solo mis turnos del mes</option>
              <option value="area_month">
                Todo el cuadro del área, solo el mes actual
              </option>
              <option value="area_full">
                Todo el cuadro del área con selector de mes
              </option>
            </select>
            <span className="field-hint">
              Si el colaborador no tiene área asignada, solo verá sus turnos.
            </span>
          </label>
        </fieldset>

        <fieldset className="form-section" disabled={!canEdit}>
          <legend className="sr-only">Redes y notificaciones</legend>
          <div className="form-section-heading">
            <h3>Redes y notificaciones</h3>
            <p>
              Enlaces públicos de la empresa y eventos que deseas recibir por
              correo.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Sitio web</span>
              <input
                className="input"
                placeholder="https://acme.com"
                {...register('social.website')}
              />
              {errors.social?.website && (
                <span className="field-error">
                  {errors.social.website.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>Instagram</span>
              <input
                className="input"
                placeholder="https://instagram.com/acme"
                {...register('social.instagram')}
              />
              {errors.social?.instagram && (
                <span className="field-error">
                  {errors.social.instagram.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>Facebook</span>
              <input
                className="input"
                placeholder="https://facebook.com/acme"
                {...register('social.facebook')}
              />
              {errors.social?.facebook && (
                <span className="field-error">
                  {errors.social.facebook.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>LinkedIn</span>
              <input
                className="input"
                placeholder="https://linkedin.com/company/acme"
                {...register('social.linkedin')}
              />
              {errors.social?.linkedin && (
                <span className="field-error">
                  {errors.social.linkedin.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>WhatsApp</span>
              <input
                className="input"
                placeholder="+57 300 000 0000"
                {...register('social.whatsapp')}
              />
            </label>
          </div>

          <div className="checkbox-grid">
            <label className="checkbox-field">
              <input type="checkbox" {...register('notifications.email_enabled')} />
              <span>Notificaciones por correo</span>
            </label>
            <label className="checkbox-field">
              <input type="checkbox" {...register('notifications.sms_enabled')} />
              <span>Notificaciones por SMS</span>
            </label>
            <label className="checkbox-field">
              <input type="checkbox" {...register('notifications.license_warning')} />
              <span>Aviso al 90% de licencias</span>
            </label>
            <label className="checkbox-field">
              <input type="checkbox" {...register('notifications.contract_expiry')} />
              <span>Vencimiento de contratos</span>
            </label>
          </div>
        </fieldset>

        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={!canEdit || saving}
          >
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </>
  );
}
