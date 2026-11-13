import type { ReactNode } from 'react';
import type { SstDomainIconName } from './sstDomains';

const ICONS: Record<SstDomainIconName, ReactNode> = {
  direction: (
    <>
      <path d="M3.5 11.5 21 3l-8.5 17.5-2-7-7-2Z" />
      <path d="m12.5 11.5 4-4" />
    </>
  ),
  risks: (
    <>
      <path d="M12 3 20 7v5.5c0 4.7-3.3 7.7-8 8.5-4.7-.8-8-3.8-8-8.5V7l8-4Z" />
      <path d="M12 8v4.5" />
      <path d="M12 16h.01" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 20c0-3.1 2.5-5.5 5.5-5.5s5.5 2.4 5.5 5.5" />
      <circle cx="17" cy="9" r="2.2" />
      <path d="M15.5 14.4c2.8-.2 5 2 5 4.6" />
    </>
  ),
  health: (
    <>
      <path d="M3 12h3.5l2-5 4 10 2.2-5H21" />
      <path d="M5.5 17.5c2.1 1.9 4.3 2.9 6.5 2.9s4.4-1 6.5-2.9" />
    </>
  ),
  operations: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-4v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 2.8-2.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1v4h-.1a1.7 1.7 0 0 0-1.6 1Z" />
    </>
  ),
  emergency: (
    <>
      <path d="M12 3c2.8 3.7 6 5.8 6 10a6 6 0 0 1-12 0c0-2.1 1-3.7 2.5-5.2.2 1.7 1 2.8 2.5 3.2.5-2.3 0-4.3 1-8Z" />
      <path d="M12 13c1.2 1.3 1.8 2.1 1.8 3.1a1.8 1.8 0 0 1-3.6 0c0-1 .6-1.8 1.8-3.1Z" />
    </>
  ),
  compliance: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1" />
      <path d="m9 13 2 2 4-4" />
    </>
  ),
  improvement: (
    <>
      <path d="M3 17.5 9 11l4 4 7.5-7.5" />
      <path d="M14.5 7.5h6v6" />
    </>
  ),
};

export function SstDomainIcon({
  name,
  size = 24,
  className,
}: {
  name: SstDomainIconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
