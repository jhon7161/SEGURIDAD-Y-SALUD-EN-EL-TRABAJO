import { describe, expect, it } from 'vitest';
import { SGSST_COMPONENTS } from '../src/modules/tenant/sgsst/componentCatalog.js';

describe('catálogo canónico SG-SST integral', () => {
  it('no repite claves de campo en ninguna sección', () => {
    for (const component of SGSST_COMPONENTS) {
      for (const section of component.sections) {
        const keys = section.fields.map((field) => field.key);
        expect(
          new Set(keys).size,
          `${component.code}.${section.code} repite campos`,
        ).toBe(keys.length);
      }
    }
  });

  it('incluye tipo de población para personal externo con opciones propias', () => {
    const section = SGSST_COMPONENTS.find(
      (component) => component.code === '03',
    )?.sections.find((item) => item.code === 'externos');
    expect(
      section?.fields.find((field) => field.key === 'population_type'),
    ).toMatchObject({
      label: 'Tipo de población',
      options: [
        'Contratista',
        'Cooperado',
        'En misión',
        'Aprendiz',
        'Temporal',
        'Otro',
      ],
    });
  });

  it('conserva una sola definición de estado con las opciones del módulo', () => {
    const controls = SGSST_COMPONENTS.find(
      (component) => component.code === '09',
    )?.sections.find((item) => item.code === 'controles');
    const statuses = controls?.fields.filter((field) => field.key === 'status');
    expect(statuses).toHaveLength(1);
    expect(statuses?.[0]?.options).toEqual([
      'Pendiente',
      'En ejecución',
      'Implementado',
      'Cerrado',
    ]);
    const commitments = SGSST_COMPONENTS.find(
      (component) => component.code === '08',
    )?.sections.find((item) => item.code === 'planes');
    const dueDates = commitments?.fields.filter(
      (field) => field.key === 'due_date',
    );
    expect(dueDates).toHaveLength(1);
    expect(dueDates?.[0]?.label).toBe('Compromiso');
  });
});
