import type { SstStandardField } from '../../api/tenantApi';
import { booleanValue, textValue } from './standardUi';

interface StandardFieldInputProps {
  field: SstStandardField;
  value: unknown;
  disabled: boolean;
  onChange: (value: string | boolean) => void;
}

export function StandardFieldInput({
  field,
  value,
  disabled,
  onChange,
}: StandardFieldInputProps) {
  const id = `standard-field-${field.key}`;
  const label = (
    <span>
      {field.label}
      {field.required && <span aria-hidden="true"> *</span>}
    </span>
  );

  if (field.type === 'textarea') {
    const large = field.key === 'policy_summary';
    return (
      <label
        className={`field${large ? ' field--span-2' : ''}`}
        htmlFor={id}
      >
        {label}
        <textarea
          id={id}
          className={`input${large ? ' input--policy' : ''}`}
          rows={large ? 7 : 5}
          required={field.required}
          disabled={disabled}
          value={textValue(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    );
  }

  if (field.type === 'select') {
    return (
      <label className="field" htmlFor={id}>
        {label}
        <select
          id={id}
          className="input"
          required={field.required}
          disabled={disabled}
          value={textValue(value)}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Selecciona una opción</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === 'checkbox') {
    return (
      <label className="field field--checkbox" htmlFor={id}>
        <span>
          <input
            id={id}
            type="checkbox"
            required={field.required}
            disabled={disabled}
            checked={booleanValue(value)}
            onChange={(event) => onChange(event.target.checked)}
          />{' '}
          {field.label}
        </span>
      </label>
    );
  }

  return (
    <label className="field" htmlFor={id}>
      {label}
      <input
        id={id}
        className="input"
        type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text'}
        step={field.type === 'number' ? 'any' : undefined}
        required={field.required}
        disabled={disabled}
        value={textValue(value)}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
