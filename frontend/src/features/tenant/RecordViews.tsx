import { useState, type ReactNode } from 'react';
import { useMatrixFullscreen } from '../../components/MatrixFullscreen';
import './record-views.css';

export function RecordViews({
  title,
  columns,
  grid,
  children,
  id,
}: {
  title: string;
  columns: string[];
  grid: string;
  id?: string;
  children: (matrix: boolean) => ReactNode;
}) {
  const [matrix, setMatrix] = useState(false);
  const full = useMatrixFullscreen();
  return (
    <div
      id={id}
      className={full.expanded ? 'panel record-views' : 'record-views'}
      data-expanded={full.expanded}
    >
      <div className="record-views__tools">
        <strong>{title}</strong>
        <div role="group" aria-label={'Vista de ' + title}>
          <button
            type="button"
            aria-pressed={!matrix}
            onClick={() => setMatrix(false)}
          >
            Tarjetas
          </button>
          <button
            type="button"
            aria-pressed={matrix}
            onClick={() => setMatrix(true)}
          >
            Matriz
          </button>
        </div>
        {(matrix || full.expanded) && full.button}
      </div>
      {matrix ? (
        <div
          className="record-views__scroll"
          role="region"
          aria-label={title}
          tabIndex={0}
        >
          <table aria-label={title}>
            <thead>
              <tr>
                {columns.map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{children(true)}</tbody>
          </table>
        </div>
      ) : (
        <div className={grid}>{children(false)}</div>
      )}
    </div>
  );
}
