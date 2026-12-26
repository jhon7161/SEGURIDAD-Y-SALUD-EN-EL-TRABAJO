import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const SubnavTarget = createContext<HTMLElement | null>(null);
export function Subnav({ children }: { children: ReactNode }) {
  const target = useContext(SubnavTarget);
  return target ? createPortal(children, target) : children;
}
