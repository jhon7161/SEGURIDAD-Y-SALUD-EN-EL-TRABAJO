export function ControlCell({
  label,
  code,
  value,
  change,
  disabled,
}: {
  label: string;
  code: string;
  value: string;
  change: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <textarea
      className="prev-control"
      aria-label={label + ' · ' + code}
      rows={5}
      disabled={disabled}
      placeholder="Escribe la medida o justifica si no aplica"
      value={value}
      onChange={(e) => change(e.target.value)}
    />
  );
}
