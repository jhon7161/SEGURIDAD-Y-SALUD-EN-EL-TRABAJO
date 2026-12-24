import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import { generatePassword } from '../../lib/password';
import {
  useCreateTenantMutation,
  type CreatedTenantResponse,
} from '../api/platformApi';
import {
  BILLING_CYCLES,
  PLAN_CODES,
  RISK_LEVELS,
  TAX_ID_TYPES,
  createTenantFormSchema,
  type CreateTenantFormValues,
} from './tenantSchema';

interface CreateTenantDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (result: CreatedTenantResponse) => void;
}

const planLabels: Record<string, string> = {
  basic: 'Básico',
  intermediate: 'Intermedio',
  premium: 'Premium',
};

const defaultValues: CreateTenantFormValues = {
  slug: '',
  legal_name: '',
  display_name: '',
  tax_id: '',
  tax_id_type: 'NIT',
  email: '',
  phone: '',
  address: '',
  city: '',
  department: '',
  risk_level: 'I',
  plan_code: 'basic',
  contracted_users: '5',
  billing_cycle: 'monthly',
  site: {
    code: 'PRINCIPAL',
    name: 'Sede principal',
    address: '',
    city: '',
    department: '',
    risk_level: '',
  },
  admin: {
    email: '',
    full_name: '',
    password: '',
  },
  activate: false,
  enable_pesv: false,
};

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
}

export function CreateTenantDialog({
  open,
  onClose,
  onCreated,
}: CreateTenantDialogProps) {
  const [createTenant, { isLoading }] = useCreateTenantMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateTenantFormValues>({
    resolver: zodResolver(createTenantFormSchema),
    defaultValues,
    mode: 'onBlur',
  });

  useEffect(() => {
    if (open) setSubmitError(null);
  }, [open]);

  function handleSuggestSlug() {
    const displayName = watch('display_name');
    const slug = slugify(displayName);
    if (slug.length >= 3) {
      setValue('slug', slug, { shouldValidate: true });
    }
  }

  async function onSubmit(values: CreateTenantFormValues) {
    setSubmitError(null);
    try {
      const result = await createTenant({
        slug: values.slug,
        legal_name: values.legal_name,
        display_name: values.display_name,
        tax_id: values.tax_id,
        tax_id_type: values.tax_id_type,
        email: values.email || undefined,
        phone: values.phone || undefined,
        address: values.address || undefined,
        city: values.city || undefined,
        department: values.department || undefined,
        country_code: 'CO',
        risk_level: values.risk_level,
        plan_code: values.plan_code,
        contracted_users: Number(values.contracted_users),
        billing_cycle: values.billing_cycle,
        site: {
          code: values.site.code,
          name: values.site.name,
          address: values.site.address || undefined,
          city: values.site.city || undefined,
          department: values.site.department || undefined,
          risk_level: values.site.risk_level || undefined,
        },
        admin: {
          email: values.admin.email,
          full_name: values.admin.full_name,
          password: values.admin.password,
        },
        activate: values.activate ?? false,
        enable_pesv: values.enable_pesv ?? false,
      }).unwrap();

      reset(defaultValues);
      onCreated(result);
    } catch (error) {
      setSubmitError(
        queryErrorMessage(error, 'No se pudo crear la empresa. Intenta de nuevo.'),
      );
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Nueva empresa"
      eyebrow="Alta de tenant"
      wide
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {submitError && <Alert tone="error">{submitError}</Alert>}

        <section className="form-section">
          <div className="form-section-heading">
            <h3>Identidad de la empresa</h3>
            <p>
              El slug define la dirección pública y la ruta de acceso de la
              empresa.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Nombre comercial</span>
              <input
                className="input"
                placeholder="Acme Colombia"
                autoComplete="organization"
                {...register('display_name')}
              />
              {errors.display_name && (
                <span className="field-error">
                  {errors.display_name.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>Razón social</span>
              <input
                className="input"
                placeholder="Acme S.A.S."
                autoComplete="organization"
                {...register('legal_name')}
              />
              {errors.legal_name && (
                <span className="field-error">{errors.legal_name.message}</span>
              )}
            </label>
            <label className="field field--span-2">
              <span>Slug público</span>
              <div className="input-with-action">
                <input
                  className="input"
                  placeholder="acme-colombia"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={63}
                  pattern="[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?"
                  title="Solo minúsculas, números y guiones; no puede empezar ni terminar con guion"
                  {...register('slug')}
                  onInput={(event) => {
                    const input = event.currentTarget;
                    const sanitized = input.value
                      .toLowerCase()
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[^a-z0-9-]+/g, '-')
                      .replace(/-+/g, '-')
                      .replace(/^-+|-+$/g, '');
                    if (input.value !== sanitized) {
                      input.value = sanitized;
                      setValue('slug', sanitized, { shouldValidate: true });
                    }
                  }}
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={handleSuggestSlug}
                >
                  Generar
                </button>
              </div>
              <span className="field-hint">
                Se usará en /empresa/slug. Solo minúsculas, números y guiones.
              </span>
              {errors.slug && (
                <span className="field-error">{errors.slug.message}</span>
              )}
            </label>
            <label className="field">
              <span>Tipo de documento</span>
              <select className="input select" {...register('tax_id_type')}>
                {TAX_ID_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>NIT o documento</span>
              <input
                className="input"
                placeholder="900123456-7"
                {...register('tax_id')}
              />
              {errors.tax_id && (
                <span className="field-error">{errors.tax_id.message}</span>
              )}
            </label>
            <label className="field">
              <span>Nivel de riesgo</span>
              <select className="input select" {...register('risk_level')}>
                {RISK_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    Riesgo {level}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Correo de contacto</span>
              <input
                className="input"
                type="email"
                placeholder="contacto@acme.com"
                autoComplete="email"
                {...register('email')}
              />
              {errors.email && (
                <span className="field-error">{errors.email.message}</span>
              )}
            </label>
            <label className="field">
              <span>Teléfono</span>
              <input
                className="input"
                placeholder="+57 300 000 0000"
                autoComplete="tel"
                {...register('phone')}
              />
            </label>
            <label className="field field--span-2">
              <span>Dirección</span>
              <input
                className="input"
                placeholder="Calle 1 # 2-3"
                autoComplete="street-address"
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
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <h3>Plan y licencias</h3>
            <p>
              El plan es un techo legal. La elegibilidad por trabajadores y
              riesgo siempre prevalece.
            </p>
          </div>
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Plan</span>
              <select className="input select" {...register('plan_code')}>
                {PLAN_CODES.map((plan) => (
                  <option key={plan} value={plan}>
                    {planLabels[plan]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Licencias contratadas</span>
              <input
                className="input"
                type="number"
                min={1}
                max={100000}
                {...register('contracted_users')}
              />
              {errors.contracted_users && (
                <span className="field-error">
                  {errors.contracted_users.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>Ciclo de facturación</span>
              <select className="input select" {...register('billing_cycle')}>
                {BILLING_CYCLES.map((cycle) => (
                  <option key={cycle} value={cycle}>
                    {cycle === 'monthly' ? 'Mensual' : 'Anual'}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <h3>Sede principal</h3>
            <p>
              Toda empresa necesita una sede principal. Podrás agregar más sedes
              después.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Código de sede</span>
              <input
                className="input"
                placeholder="PRINCIPAL"
                {...register('site.code')}
              />
              {errors.site?.code && (
                <span className="field-error">{errors.site.code.message}</span>
              )}
            </label>
            <label className="field">
              <span>Nombre de la sede</span>
              <input
                className="input"
                placeholder="Sede principal"
                {...register('site.name')}
              />
              {errors.site?.name && (
                <span className="field-error">{errors.site.name.message}</span>
              )}
            </label>
            <label className="field field--span-2">
              <span>Dirección de la sede</span>
              <input
                className="input"
                placeholder="Calle 1 # 2-3"
                {...register('site.address')}
              />
            </label>
            <label className="field">
              <span>Ciudad</span>
              <input
                className="input"
                placeholder="Bogotá"
                {...register('site.city')}
              />
            </label>
            <label className="field">
              <span>Departamento</span>
              <input
                className="input"
                placeholder="Cundinamarca"
                {...register('site.department')}
              />
            </label>
            <label className="field">
              <span>Riesgo de la sede</span>
              <select className="input select" {...register('site.risk_level')}>
                <option value="">Heredar de la empresa</option>
                {RISK_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    Riesgo {level}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <h3>Primer administrador</h3>
            <p>
              Se crea su cuenta con la contraseña que defines aquí. Compártesela
              de forma segura; podrás cambiarla desde la ficha de la empresa.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Nombre completo</span>
              <input
                className="input"
                placeholder="Ana Pérez"
                autoComplete="name"
                {...register('admin.full_name')}
              />
              {errors.admin?.full_name && (
                <span className="field-error">
                  {errors.admin.full_name.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>Correo del administrador</span>
              <input
                className="input"
                type="email"
                placeholder="ana@acme.com"
                autoComplete="email"
                {...register('admin.email')}
              />
              {errors.admin?.email && (
                <span className="field-error">
                  {errors.admin.email.message}
                </span>
              )}
            </label>
            <label className="field">
              <span>Contraseña inicial</span>
              <span className="form-inline-actions">
                <input
                  className="input"
                  type="text"
                  autoComplete="new-password"
                  {...register('admin.password')}
                />
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() =>
                    setValue('admin.password', generatePassword(), {
                      shouldValidate: true,
                    })
                  }
                >
                  Generar
                </button>
              </span>
              {errors.admin?.password && (
                <span className="field-error">
                  {errors.admin.password.message}
                </span>
              )}
            </label>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <h3>Módulos opcionales</h3>
            <p>
              El módulo PESV solo se muestra a las empresas habilitadas. El
              superadministrador puede activarlo ahora o después desde la lista
              de empresas.
            </p>
          </div>
          <label className="field field--checkbox">
            <input type="checkbox" {...register('enable_pesv')} />
            <span>Habilitar módulo PESV · Plan Estratégico de Seguridad Vial</span>
          </label>
        </section>

        <section className="form-section">
          <label className="field field--checkbox">
            <input type="checkbox" {...register('activate')} />
            <span>Activar empresa al crear (sin periodo de prueba)</span>
          </label>
        </section>

        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button button--primary" disabled={isLoading}>
            {isLoading ? 'Creando empresa…' : 'Crear empresa'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
