import { useLayoutEffect, useRef, useId, type ReactNode } from 'react';

let openFullScreenViews = 0;
let bodyOverflowBefore = '';
const openViewStack: string[] = [];

interface FullScreenViewProps {
  open: boolean;
  title: string;
  eyebrow?: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Vista de pantalla completa para formularios y detalles.
 *
 * Reemplaza el patrón de modal centrado: ocupa todo el viewport, deja el
 * contenido desplazable y mantiene un encabezado fijo con la acción Volver.
 * No usa fondo oscuro ni comportamiento de diálogo para que la información se
 * lea como una página independiente, incluso en pantallas pequeñas.
 */
export function FullScreenView({
  open,
  title,
  eyebrow,
  onClose,
  children,
}: FullScreenViewProps) {
  const titleId = useId();

  const heading = useRef<HTMLHeadingElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; }, [onClose]);

  useLayoutEffect(() => {
    if (!open) return;

    const trigger = document.activeElement;
    const view = heading.current?.closest('section');
    // Respetar el autofoco de un campo cuando el formulario ya lo haya establecido.
    if (!view?.contains(trigger)) heading.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        openViewStack[openViewStack.length - 1] === titleId
      ) {
        close.current();
      }
    };

    openViewStack.push(titleId);
    if (openFullScreenViews === 0) {
      bodyOverflowBefore = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openFullScreenViews += 1;
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      const restore = openViewStack.at(-1) === titleId &&
        (view?.contains(document.activeElement) || document.activeElement === document.body);
      const index = openViewStack.lastIndexOf(titleId);
      if (index >= 0) openViewStack.splice(index, 1);
      openFullScreenViews = Math.max(0, openFullScreenViews - 1);
      if (openFullScreenViews === 0) {
        document.body.style.overflow = bodyOverflowBefore;
      }
      document.removeEventListener('keydown', handleKeyDown);
      if (restore && trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open, titleId]);

  if (!open) return null;

  return (
    <section className="full-screen-view" aria-labelledby={titleId}>
      <header className="full-screen-view__header">
        <div className="full-screen-view__heading">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h2 id={titleId} ref={heading} tabIndex={-1}>{title}</h2>
        </div>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={onClose}
        >
          <span aria-hidden="true">←</span> Volver
        </button>
      </header>
      <div className="full-screen-view__body">{children}</div>
    </section>
  );
}
