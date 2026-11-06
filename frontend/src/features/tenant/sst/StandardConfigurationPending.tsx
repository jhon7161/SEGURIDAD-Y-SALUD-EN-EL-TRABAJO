import { Alert } from '../../../components/Alert';

interface StandardConfigurationPendingProps {
  code: string;
}

export function StandardConfigurationPending({
  code,
}: StandardConfigurationPendingProps) {
  return (
    <section className="form-section standard-panel">
      <Alert tone="warning" title={`Estándar ${code} sin componente configurado`}>
        El catálogo exige un componente dedicado para este código. No se muestra
        un formulario genérico porque ocultaría la evidencia específica que debe
        demostrarse. Un administrador debe activar la definición del estándar.
      </Alert>
    </section>
  );
}
