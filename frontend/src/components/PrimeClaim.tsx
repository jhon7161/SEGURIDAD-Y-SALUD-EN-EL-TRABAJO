interface PrimeClaimProps {
  compact?: boolean;
}

/**
 * Lema de marca de OPTIMUS. Se usa en el login y en la cabecera de la app.
 * El texto va en mayusculas por CSS para conservar una lectura natural.
 */
export function PrimeClaim({ compact = false }: PrimeClaimProps) {
  return (
    <span className={`prime-claim${compact ? ' prime-claim--compact' : ''}`}>
      <span className="prime-claim-spark" aria-hidden="true" />
      <span className="prime-claim-text">{'El Prime eres t\u00fa'}</span>
      <span className="prime-claim-spark" aria-hidden="true" />
    </span>
  );
}
