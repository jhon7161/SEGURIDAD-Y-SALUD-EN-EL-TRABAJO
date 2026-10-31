import { describe, expect, it } from 'vitest';
import {
  committeeSeats,
  committeeShortLabel,
  committeeTypeLabel,
} from '../src/modules/tenant/committees/rules.js';
import { hashVotes } from '../src/modules/tenant/committees/evidence.js';

describe('comités · composición legal', () => {
  it('con menos de 10 trabajadores exige Vigía y no COPASST', () => {
    const seats = committeeSeats('copasst', 9);
    expect(seats.required).toBe(false);
    expect(seats.mode).toBe('vigia');
    expect(seats.principalsPerParty).toBe(0);
    expect(seats.alternatesPerParty).toBe(0);
  });

  it('permite un COPASST voluntario con 1 principal y 1 suplente por parte', () => {
    const seats = committeeSeats('copasst', 9, true);
    expect(seats.required).toBe(true);
    expect(seats.mode).toBe('voluntary');
    expect(seats.principalsPerParty).toBe(1);
    expect(seats.alternatesPerParty).toBe(1);
  });

  it.each([
    [10, 1, 1],
    [49, 1, 1],
    [50, 2, 2],
    [499, 2, 2],
    [500, 3, 3],
    [999, 3, 3],
    [1000, 4, 4],
    [2500, 4, 4],
  ])(
    'COPASST con %i trabajadores: %i principal(es) y %i suplente(s) por parte',
    (workers, principals, alternates) => {
      const seats = committeeSeats('copasst', workers);
      expect(seats.required).toBe(true);
      expect(seats.mode).toBe('legal');
      expect(seats.principalsPerParty).toBe(principals);
      expect(seats.alternatesPerParty).toBe(alternates);
    },
  );

  it.each([
    [1, 1, 0],
    [4, 1, 0],
    [5, 1, 1],
    [6, 1, 1],
    [20, 1, 1],
    [21, 2, 2],
    [80, 2, 2],
  ])(
    'Comité de Convivencia con %i trabajadores: %i principal(es) y %i suplente(s) por parte',
    (workers, principals, alternates) => {
      const seats = committeeSeats('convivencia', workers);
      expect(seats.required).toBe(true);
      expect(seats.principalsPerParty).toBe(principals);
      expect(seats.alternatesPerParty).toBe(alternates);
    },
  );

  it('usa la base normativa vigente', () => {
    expect(committeeSeats('copasst', 20).legalBasis).toContain('2013 de 1986');
    expect(committeeSeats('convivencia', 20).legalBasis).toContain('3461 de 2025');
  });

  it('etiqueta correctamente los dos comités', () => {
    expect(committeeShortLabel('copasst')).toBe('COPASST');
    expect(committeeShortLabel('convivencia')).toBe('Convivencia laboral');
    expect(committeeTypeLabel('copasst')).toContain('Paritario');
    expect(committeeTypeLabel('convivencia')).toContain('Convivencia');
  });
});

describe('comités · evidencia de votación', () => {
  const votes = [
    {
      voter_employee_id: '11111111-1111-4111-8111-111111111111',
      candidate_id: '22222222-2222-4222-8222-222222222222',
      voted_at: '2026-10-29T10:00:00.000Z',
    },
    {
      voter_employee_id: '33333333-3333-4333-8333-333333333333',
      candidate_id: '44444444-4444-4444-8444-444444444444',
      voted_at: '2026-10-29T10:05:00.000Z',
    },
  ];

  it('genera la misma huella sin importar el orden de los votos', () => {
    expect(hashVotes(votes)).toBe(hashVotes([...votes].reverse()));
  });

  it('cambia la huella si cambia un voto', () => {
    const tampered = [{ ...votes[0]!, candidate_id: votes[1]!.candidate_id }, votes[1]!];
    expect(hashVotes(votes)).not.toBe(hashVotes(tampered));
  });

  it('genera una huella válida para una elección sin votos', () => {
    expect(hashVotes([])).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });
});
