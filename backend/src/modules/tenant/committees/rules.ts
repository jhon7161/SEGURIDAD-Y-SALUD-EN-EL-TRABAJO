export type CommitteeType = 'copasst' | 'convivencia';

export type CommitteeLegalMode = 'legal' | 'voluntary' | 'vigia';

export interface CommitteeSeats {
  required: boolean;
  mode: CommitteeLegalMode;
  principalsPerParty: number;
  alternatesPerParty: number;
  legalBasis: string;
  notice: string;
}

/**
 * Composición legal:
 *
 * COPASST (Resolución 2013 de 1986, art. 2):
 *  - Menos de 10 trabajadores: Vigía de SST, no comité.
 *  - 10 a 49: 1 principal + 1 suplente por parte.
 *  - 50 a 499: 2 + 2.
 *  - 500 a 999: 3 + 3.
 *  - 1.000 o más: 4 + 4.
 *
 * Comité de Convivencia Laboral (Resolución 3461 de 2025, art. 3):
 *  - Menos de 5: 1 representante por parte, sin suplentes.
 *  - De 6 a 20: 1 principal + 1 suplente por parte.
 *  - Más de 20: 2 principales + 2 suplentes por parte.
 */
export function committeeSeats(
  type: CommitteeType,
  workerCount: number,
  forceVoluntary = false,
): CommitteeSeats {
  if (type === 'copasst') {
    const legalBasis =
      'Resolución 2013 de 1986, artículo 2; Decreto 1072 de 2015.';
    if (workerCount < 10) {
      if (forceVoluntary) {
        return {
          required: true,
          mode: 'voluntary',
          principalsPerParty: 1,
          alternatesPerParty: 1,
          legalBasis,
          notice:
            'La norma exige Vigía de SST para empresas con menos de 10 trabajadores. Se creará un COPASST voluntario con 1 principal y 1 suplente por parte.',
        };
      }
      return {
        required: false,
        mode: 'vigia',
        principalsPerParty: 0,
        alternatesPerParty: 0,
        legalBasis,
        notice:
          'Con menos de 10 trabajadores la norma exige designar un Vigía de SST, no conformar COPASST. Puedes crear un COPASST voluntario si la empresa lo decide.',
      };
    }
    if (workerCount < 50) {
      return {
        required: true,
        mode: 'legal',
        principalsPerParty: 1,
        alternatesPerParty: 1,
        legalBasis,
        notice:
          'Empresa de 10 a 49 trabajadores: 1 representante principal y 1 suplente por cada parte.',
      };
    }
    if (workerCount < 500) {
      return {
        required: true,
        mode: 'legal',
        principalsPerParty: 2,
        alternatesPerParty: 2,
        legalBasis,
        notice:
          'Empresa de 50 a 499 trabajadores: 2 representantes principales y 2 suplentes por cada parte.',
      };
    }
    if (workerCount < 1000) {
      return {
        required: true,
        mode: 'legal',
        principalsPerParty: 3,
        alternatesPerParty: 3,
        legalBasis,
        notice:
          'Empresa de 500 a 999 trabajadores: 3 representantes principales y 3 suplentes por cada parte.',
      };
    }
    return {
      required: true,
      mode: 'legal',
      principalsPerParty: 4,
      alternatesPerParty: 4,
      legalBasis,
      notice:
        'Empresa de 1.000 o más trabajadores: 4 representantes principales y 4 suplentes por cada parte.',
    };
  }

  const legalBasis = 'Resolución 3461 de 2025, artículo 3.';
  if (workerCount < 5) {
    return {
      required: true,
      mode: 'legal',
      principalsPerParty: 1,
      alternatesPerParty: 0,
      legalBasis,
      notice:
        'Empresa con menos de 5 trabajadores: 1 representante por cada parte, sin suplentes.',
    };
  }
  if (workerCount <= 20) {
    return {
      required: true,
      mode: 'legal',
      principalsPerParty: 1,
      alternatesPerParty: 1,
      legalBasis,
      notice:
        'Empresa de 6 a 20 trabajadores: 1 representante principal y 1 suplente por cada parte.',
    };
  }
  return {
    required: true,
    mode: 'legal',
    principalsPerParty: 2,
    alternatesPerParty: 2,
    legalBasis,
    notice:
      'Empresa con más de 20 trabajadores: 2 representantes principales y 2 suplentes por cada parte.',
  };
}

export function committeeTypeLabel(type: CommitteeType): string {
  return type === 'copasst'
    ? 'Comité Paritario de Seguridad y Salud en el Trabajo (COPASST)'
    : 'Comité de Convivencia Laboral';
}

export function committeeShortLabel(type: CommitteeType): string {
  return type === 'copasst' ? 'COPASST' : 'Convivencia laboral';
}
