interface BrandProps {
  compact?: boolean;
}

export function Brand({ compact = false }: BrandProps) {
  return (
    <div className={`brand${compact ? ' brand--compact' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 36 36" width="28" height="28" fill="none">
          <path d="M18 3 31 8v9c0 8-6.5 13-13 16C11.5 30 5 25 5 17V8Z" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round"/>
          <path d="M9 18h5l3-7 4 13 2-6h4" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </span>
      <span className="brand-copy">
        <span className="brand-word">OPTIMUS</span>
        {!compact && (
          <span className="brand-tagline">TH · SG-SST · Nómina</span>
        )}
      </span>
    </div>
  );
}
