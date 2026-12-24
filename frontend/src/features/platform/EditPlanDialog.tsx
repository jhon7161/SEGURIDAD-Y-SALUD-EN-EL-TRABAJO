import { useEffect, useState, type FormEvent } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useUpdateSubscriptionMutation,
  useUpdateTenantMutation,
  type BillingCycle,
  type PlanCode,
  type TenantListItem,
} from '../api/platformApi';
import { BILLING_CYCLES, PLAN_CODES } from './tenantSchema';

interface EditPlanDialogProps {
  open: boolean;
  tenant: TenantListItem;
  onClose: () => void;
}

const planLabels: Record<string, string> = {
  basic: 'Básico',
  intermediate: 'Intermedio',
  premium: 'Premium',
};

const billingLabels: Record<string, string> = {
  monthly: 'Mensual',
  annual: 'Anual',
};

export function EditPlanDialog({ open, tenant, onClose }: EditPlanDialogProps) {
  const isTrial =
    tenant.status === 'onboarding' || tenant.billing_status === 'trialing';

  const [planCode, setPlanCode] = useState<PlanCode>('basic');
  const [contractedUsers, setContractedUsers] = useState('5');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [activate, setActivate] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [updateSubscription, { isLoading: subLoading }] =
    useUpdateSubscriptionMutation();
  const [updateTenant, { isLoading: tenantLoading }] =
    useUpdateTenantMutation();

  useEffect(() => {
    if (!open) return;
    setPlanCode((tenant.plan_code as PlanCode) ?? 'basic');
    setContractedUsers(String(tenant.contracted_users ?? 5));
    setBillingCycle((tenant.billing_cycle as BillingCycle) ?? 'monthly');
    setActivate(isTrial);
    setSubmitError(null);
  }, [open, tenant, isTrial]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);

    const users = Number(contractedUsers);
    if (!Number.isInteger(users) || users < 1) {
      setSubmitError('Las licencias deben ser un número mayor a 0');
      return;
    }

    try {
      const subscriptionBody: Record<string, unknown> = {
        plan_code: planCode,
        contracted_users: users,
        billing_cycle: billingCycle,
      };
      if (activate) {
        subscriptionBody.status = 'active';
      }

      await updateSubscription({
        tenantId: tenant.id,
        ...(subscriptionBody as {
          plan_code: PlanCode;
          contracted_users: number;
          billing_cycle: BillingCycle;
          status?: 'active' | 'blocked';
        }),
      }).unwrap();

      if (activate) {
        await updateTenant({ tenantId: tenant.id, status: 'active' }).unwrap();
      }

      onClose();
    } catch (error) {
      setSubmitError(
        queryErrorMessage(
          error,
          'No se pudo actualizar el plan. Verifica eligibilidad de riesgo y licencias.',
        ),
      );
    }
  }

  const isLoading = subLoading || tenantLoading;

  return (
    <FullScreenView
      open={open}
      title="Editar plan"
      eyebrow={tenant.display_name}
      onClose={onClose}
    >
      <form className="form" onSubmit={onSubmit} noValidate>
        {submitError && (
          <p className="alert alert--error" role="alert">
            {submitError}
          </p>
        )}

        {isTrial && (
          <p className="alert alert--info" role="status">
            Esta empresa está en <strong>onboarding</strong> /{' '}
            <strong>prueba</strong>. Marca “Activar empresa” para dejarla
            operativa y reflejar el plan contratado.
          </p>
        )}

        <section className="form-section">
          <div className="form-section-heading">
            <h3>Plan y licencias</h3>
            <p>
              Puedes cambiar el plan en cualquier momento (por ejemplo, de
              Básico a Intermedio) o ajustar licencias y ciclo de facturación.
            </p>
          </div>
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Plan</span>
              <select
                className="input select"
                value={planCode}
                onChange={(event) =>
                  setPlanCode(event.target.value as PlanCode)
                }
              >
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
                value={contractedUsers}
                onChange={(event) => setContractedUsers(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Ciclo de facturación</span>
              <select
                className="input select"
                value={billingCycle}
                onChange={(event) =>
                  setBillingCycle(event.target.value as BillingCycle)
                }
              >
                {BILLING_CYCLES.map((cycle) => (
                  <option key={cycle} value={cycle}>
                    {billingLabels[cycle]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={activate}
            onChange={(event) => setActivate(event.target.checked)}
          />
          <span>
            Activar empresa (finaliza la prueba / onboarding y la deja
            operativa)
          </span>
        </label>

        <div className="form-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={isLoading}
          >
            {isLoading ? 'Guardando…' : 'Guardar plan'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
