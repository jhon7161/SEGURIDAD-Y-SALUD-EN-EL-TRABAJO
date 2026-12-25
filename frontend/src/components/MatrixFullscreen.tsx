import { useEffect, useRef, useState } from 'react';

export function useMatrixFullscreen() {
  const [expanded, setExpanded] = useState(false);
  const owner = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const button = trigger.current;
    function changed() {
      if (owner.current && !document.fullscreenElement) setExpanded(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('.full-screen-view, [role="dialog"]')) return;
      setExpanded(false);
    }
    document.addEventListener('fullscreenchange', changed);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      document.removeEventListener('keydown', escape);
      if (owner.current && document.fullscreenElement === document.documentElement) {
        void document.exitFullscreen().catch(() => {});
      }
      owner.current = false;
      button?.focus({ preventScroll: true });
    };
  }, [expanded]);

  function toggle() {
    // Keep sibling editors and confirmation dialogs available above the grid.
    if (!expanded && document.fullscreenEnabled && !document.fullscreenElement) {
      owner.current = true;
      void document.documentElement.requestFullscreen().catch(() => {
        owner.current = false; // The in-page view still works on mobile.
      });
    }
    setExpanded(!expanded);
  }

  const button = (
    <button type="button" ref={trigger} className="button button--ghost button--small matrix-expand"
      aria-pressed={expanded} onClick={toggle}>
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" stroke="currentColor"
        strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={expanded ? 'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'} />
      </svg>
      {expanded ? 'Salir de pantalla completa' : 'Pantalla completa'}
    </button>
  );
  return { expanded, button };
}
