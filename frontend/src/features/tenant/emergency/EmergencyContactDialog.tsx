import { useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateEmergencyContactMutation,
  useUpdateEmergencyContactMutation,
  type EmergencyContact,
  type EmergencyContactType,
} from '../../api/tenantApi';

const CONTACT_TYPES: Array<{ value: EmergencyContactType; label: string }> = [
  { value: 'arl', label: 'ARL' },
  { value: 'eps', label: 'EPS' },
  { value: 'ambulancia', label: 'Ambulancia' },
  { value: 'bomberos', label: 'Bomberos' },
  { value: 'policia', label: 'Policía' },
  { value: 'defensa_civil', label: 'Defensa civil' },
  { value: 'interno', label: 'Contacto interno' },
  { value: 'otro', label: 'Otro' },
];

interface EmergencyContactDialogProps {
  open: boolean;
  contact: EmergencyContact | null;
  sites: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function EmergencyContactDialog({
  open,
  contact,
  sites,
  onClose,
  onSaved,
}: EmergencyContactDialogProps) {
  const [createContact, { isLoading: creating }] =
    useCreateEmergencyContactMutation();
  const [updateContact, { isLoading: updating }] =
    useUpdateEmergencyContactMutation();
  const [name, setName] = useState(contact?.name ?? '');
  const [contactType, setContactType] = useState<EmergencyContactType>(
    contact?.contact_type ?? 'arl',
  );
  const [phone, setPhone] = useState(contact?.phone ?? '');
  const [siteId, setSiteId] = useState(contact?.site_id ?? '');
  const [available24h, setAvailable24h] = useState(
    contact?.available_24h ?? true,
  );
  const [notes, setNotes] = useState(contact?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const saving = creating || updating;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Escribe el nombre de la línea o entidad.');
      return;
    }
    if (phone.trim().length < 3) {
      setError('Escribe el teléfono de emergencia.');
      return;
    }
    try {
      const body = {
        name: name.trim(),
        contact_type: contactType,
        phone: phone.trim(),
        site_id: siteId || null,
        available_24h: available24h,
        notes: notes.trim() || null,
      };
      if (contact) {
        await updateContact({ id: contact.id, body }).unwrap();
        onSaved('Línea de emergencia actualizada.');
      } else {
        await createContact(body).unwrap();
        onSaved('Línea de emergencia agregada.');
      }
      onClose();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la línea.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title={contact ? 'Editar línea de emergencia' : 'Nueva línea de emergencia'}
      eyebrow="SST · Emergencias"
      onClose={onClose}
    >
      <form className="form-section" onSubmit={submit}>
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <Alert tone="info" title="Contacto para una emergencia real">
          Esta línea queda visible en el centro de emergencias y en el
          consolidado SG-SST. No reemplaza el plan de emergencias.
        </Alert>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Nombre o entidad *</span>
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ej.: ARL Sura · línea de accidentes"
            />
          </label>
          <label className="field">
            <span>Tipo</span>
            <select
              className="input"
              value={contactType}
              onChange={(event) =>
                setContactType(event.target.value as EmergencyContactType)
              }
            >
              {CONTACT_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Teléfono *</span>
            <input
              className="input"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Ej.: 018000 123 456"
            />
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteId}
              onChange={(event) => setSiteId(event.target.value)}
            >
              <option value="">Toda la empresa</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="field" style={{ flexDirection: 'row', gap: 10 }}>
          <input
            type="checkbox"
            checked={available24h}
            onChange={(event) => setAvailable24h(event.target.checked)}
          />
          <span>Disponible 24 horas</span>
        </label>
        <label className="field">
          <span>Notas</span>
          <textarea
            className="input"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Ej.: llamar primero a la línea nacional y luego al asesor."
          />
        </label>
        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button button--primary" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar línea'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
