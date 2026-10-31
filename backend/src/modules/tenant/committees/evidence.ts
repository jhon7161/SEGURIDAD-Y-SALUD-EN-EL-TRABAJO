import { createHash } from 'node:crypto';

/**
 * Huella SHA-256 del registro de votos. Se calcula sobre una representación
 * estable (ordenada) de votante, candidato y fecha/hora del voto.
 */
export function hashVotes(
  votes: Array<{
    voter_employee_id: string;
    candidate_id: string;
    voted_at: Date | string;
  }>,
): string {
  const payload = votes
    .map(
      (vote) =>
        `${vote.voter_employee_id}|${vote.candidate_id}|${new Date(vote.voted_at).toISOString()}`,
    )
    .sort()
    .join('\n');
  return createHash('sha256').update(payload).digest('hex');
}
