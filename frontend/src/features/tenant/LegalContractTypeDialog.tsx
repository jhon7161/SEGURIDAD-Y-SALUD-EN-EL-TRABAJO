import { useState } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateLegalContractTypeMutation,
  useUpdateLegalContractTypeMutation,
  type LegalContractCategory,
  type LegalContractType,
} from '../api/tenantApi';

interface LegalContractTypeDialogProps {
  open: boolean;
  types: LegalContractType[];
  onClose: () => void;
}

const CATEGORY_LABELS: Record<LegalContractCategory, string> = {
  laboral: 'Laboral',
  prestacion_servicios: 'Prestación de servicios / OPS',
  tercerizada: 'Empresa tercerizada',
  aprendizaje: 'Aprendizaje',
  otro: 'Otro',
};

export function LegalContractTypeDialog({
  open,
  types,
  onClose,
}: LegalContractTypeDialogProps) {
  const [createType, { isLoading: creating }] =
    useCreateLegalContractTypeMutation();
  const [updateType, { isLoading: updating }] =
    useUpdateLegalContractTypeMutation();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] =
    useState<LegalContractCategory>('laboral');
  const [requiresEndDate, setRequiresEndDate] = useState(true);
  const [maxTermMonths, setMaxTermMonths] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await createType({
        code: code.trim().toLowerCase(),
        name: name.trim(),
        category,
        requires_end_date: requiresEndDate,
        max_term_months: maxTermMonths ? Number(maxTermMonths) : null,
      }).unwrap();
      setCode('');
      setName('');
      setCategory('laboral');
      setRequiresEndDate(true);
      setMaxTermMonths('');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo crear el tipo de contrato.'),
      );
    }
  }

  async function toggleActive(type: LegalContractType) {
    setError(null);
    try {
      await updateType({
        id: type.id,
        body: { is_active: !type.is_active },
      }).unwrap();
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo cambiar el estado del tipo.'),
      );
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Tipos de contrato"
      eyebrow="Jurídica · Configuración"
      wide
      onClose={onClose}
    >
      <div className="form-section">
        <div className="form-section-heading">
          <h3>Tipos disponibles</h3>
          <p>
            Los tipos base son del sistema. Puedes agregar tipos propios como
            OPS, tercerización, consultoría o cualquier modalidad que necesite
            la empresa.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Código</th>
                <th>Categoría</th>
                <th>Exige vencimiento</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {types.map((type) => (
                <tr key={type.id}>
                  <td>{type.name}</td>
                  <td>{type.code}</td>
                  <td>{CATEGORY_LABELS[type.category] ?? type.category}</td>
                  <td>{type.requires_end_date ? 'Sí' : 'No'}</td>
                  <td>
                    <span
                      className={
                        type.is_active
                          ? 'badge badge--self-compliant'
                          : 'badge badge--self-na'
                      }
                    >
                      {type.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => toggleActive(type)}
                      disabled={updating}
                    >
                      {type.is_active ? 'Desactivar' : 'Activar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <form className="form-section" onSubmit={handleCreate}>
        <div className="form-section-heading">
          <h3>Agregar otro tipo de contrato</h3>
          <p>
            El código se usa internamente y no se puede repetir en la empresa.
          </p>
        </div>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Nombre</span>
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ej. Consultoría especializada"
              required
            />
          </label>
          <label className="field">
            <span>Código</span>
            <input
              className="input"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="consultoria"
              required
            />
          </label>
          <label className="field">
            <span>Categoría</span>
            <select
              className="input"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as LegalContractCategory)
              }
            >
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Plazo máximo (meses)</span>
            <input
              className="input"
              type="number"
              min={1}
              max={120}
              value={maxTermMonths}
              onChange={(event) => setMaxTermMonths(event.target.value)}
              placeholder="Opcional"
            />
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={requiresEndDate}
              onChange={(event) => setRequiresEndDate(event.target.checked)}
            />
            Exige fecha de terminación
          </label>
        </div>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={creating}
          >
            {creating ? 'Guardando…' : 'Agregar tipo'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
