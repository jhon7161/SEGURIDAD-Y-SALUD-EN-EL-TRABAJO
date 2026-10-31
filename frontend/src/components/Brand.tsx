interface BrandProps {
  compact?: boolean;
}

export function Brand({ compact = false }: BrandProps) {
  return (
    <div className={`brand${compact ? ' brand--compact' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        O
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
