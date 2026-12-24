import type {
  GtcRiskFactor,
  GtcRiskLevel,
  SstExamType,
  SstProfesiogram,
  SstProfesiogramOverview,
} from '../api/tenantApi';

const EXAM_LABELS: Record<SstExamType, string> = {
  ingreso: 'Ingreso',
  periodica: 'Periódico',
  egreso: 'Egreso',
  post_incapacidad: 'Post-incapacidad',
  reubicacion: 'Reubicación',
};

const RISK_LEVEL_LABELS: Record<GtcRiskLevel, string> = {
  aceptable: 'Aceptable',
  tolerable: 'Tolerable',
  moderado: 'Moderado',
  importante: 'Importante',
  intolerable: 'Intolerable',
};

const FACTOR_LABELS: Record<GtcRiskFactor, string> = {
  biologico: 'Biológico',
  fisico: 'Físico',
  quimico: 'Químico',
  psicosocial: 'Psicosocial',
  biomecanico: 'Biomecánico',
  seguridad: 'Seguridad',
  fenomenos_naturales: 'Fenómenos naturales',
};

const POSITION_RISK_LABELS: Record<string, string> = {
  I: 'Riesgo I',
  II: 'Riesgo II',
  III: 'Riesgo III',
  IV: 'Riesgo IV',
  V: 'Riesgo V',
};

const PROFESIOGRAM_STATUS_LABELS: Record<string, string> = {
  vigente: 'Vigente',
  retirado: 'Retirado',
  borrador: 'Borrador',
};

export interface ProfesiogramExportProfile {
  position: {
    id: string;
    name: string;
    risk_level: string | null;
    status: string;
  };
  profesiogram: SstProfesiogram | null;
}

export const PROFESIOGRAM_EXCEL_HEADERS = [
  'Empresa',
  'NIT',
  'Cargo',
  'Nivel de riesgo del cargo',
  'Versión del profesiograma',
  'Vigente desde',
  'Estado del profesiograma',
  'Tipo de EMO',
  'Obligatorio',
  'Frecuencia EMO (meses)',
  'Paraclínico',
  'Categoría del paraclínico',
  'Frecuencia paraclínico (meses)',
  'Riesgos asociados',
  'Notas',
] as const;

function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const [year, month, day] = value.slice(0, 10).split('-');
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function companyName(overview: SstProfesiogramOverview): string {
  return (
    overview.company?.display_name ||
    overview.company?.legal_name ||
    'Empresa sin nombre registrado'
  );
}

function companyTaxId(overview: SstProfesiogramOverview): string {
  return overview.company?.tax_id ?? '';
}

export function profesiogramProfiles(
  overview: SstProfesiogramOverview,
): ProfesiogramExportProfile[] {
  const byPosition = new Map(
    overview.profesiograms.map((profesiogram) => [
      profesiogram.position_id,
      profesiogram,
    ]),
  );
  return [...overview.positions]
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((position) => ({
      position,
      profesiogram: byPosition.get(position.id) ?? null,
    }));
}

function riskText(profesiogram: SstProfesiogram): string {
  return profesiogram.risks
    .map((risk) => {
      const area = risk.area_name ? `, ${risk.area_name}` : '';
      return `${risk.hazard_name} (${
        FACTOR_LABELS[risk.factor] ?? risk.factor
      }, ${RISK_LEVEL_LABELS[risk.risk_level] ?? risk.risk_level} ${
        risk.risk_score
      }${area})`;
    })
    .join('; ');
}

function emptyProfileRow(
  overview: SstProfesiogramOverview,
  profile: ProfesiogramExportProfile,
  examType: string,
): string[] {
  const positionRisk =
    POSITION_RISK_LABELS[profile.position.risk_level ?? ''] ??
    profile.position.risk_level ??
    '';
  return [
    companyName(overview),
    companyTaxId(overview),
    profile.position.name,
    positionRisk,
    '',
    '',
    'Sin profesiograma vigente',
    examType,
    '',
    '',
    '',
    '',
    '',
    '',
    'El cargo aún no tiene un profesiograma vigente.',
  ];
}

export function profesiogramExcelRows(
  overview: SstProfesiogramOverview,
): string[][] {
  const rows: string[][] = [];
  const categoryById = new Map(
    overview.paraclinicals.map((paraclinical) => [
      paraclinical.id,
      paraclinical.category,
    ]),
  );
  for (const profile of profesiogramProfiles(overview)) {
    const positionRisk =
      POSITION_RISK_LABELS[profile.position.risk_level ?? ''] ??
      profile.position.risk_level ??
      '';
    if (!profile.profesiogram) {
      rows.push(emptyProfileRow(overview, profile, 'Sin profesiograma vigente'));
      continue;
    }
    const profesiogram = profile.profesiogram;
    if (profesiogram.exams.length === 0) {
      rows.push(emptyProfileRow(overview, profile, 'Sin exámenes definidos'));
      continue;
    }
    const risks = riskText(profesiogram);
    for (const exam of profesiogram.exams) {
      const paraclinicals =
        exam.paraclinicals.length > 0 ? exam.paraclinicals : [null];
      for (const paraclinical of paraclinicals) {
        rows.push([
          companyName(overview),
          companyTaxId(overview),
          profile.position.name,
          positionRisk,
          String(profesiogram.version),
          formatDate(profesiogram.effective_from),
          PROFESIOGRAM_STATUS_LABELS[profesiogram.status] ??
            profesiogram.status,
          EXAM_LABELS[exam.exam_type] ?? exam.exam_type,
          exam.is_required ? 'Sí' : 'No',
          exam.frequency_months ? String(exam.frequency_months) : 'Según evento',
          paraclinical?.name ?? '',
          paraclinical ? (categoryById.get(paraclinical.id) ?? '') : '',
          paraclinical?.frequency_months
            ? String(paraclinical.frequency_months)
            : paraclinical
              ? 'Según evento'
              : '',
          risks,
          profesiogram.notes ?? '',
        ]);
      }
    }
  }
  return rows;
}

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[";,\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function profesiogramCsv(overview: SstProfesiogramOverview): string {
  return [PROFESIOGRAM_EXCEL_HEADERS, ...profesiogramExcelRows(overview)]
    .map((row) => row.map((value) => csvCell(value)).join(';'))
    .join('\r\n');
}

function isoDate(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

export function downloadProfesiogramExcel(
  overview: SstProfesiogramOverview,
  generatedAt = new Date(),
): void {
  const blob = new Blob([`\ufeff${profesiogramCsv(overview)}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `profesiograma-${isoDate(generatedAt)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function printProfile(
  profile: ProfesiogramExportProfile,
  categoryById: Map<string, string>,
): string {
  const { position, profesiogram } = profile;
  const positionRisk =
    POSITION_RISK_LABELS[position.risk_level ?? ''] ??
    position.risk_level ??
    'Sin nivel de riesgo';
  if (!profesiogram) {
    return `
      <section class="profile profile--pending">
        <div class="profile-head">
          <div>
            <h2>${escapeHtml(position.name)}</h2>
            <p class="muted">${escapeHtml(positionRisk)}</p>
          </div>
          <span class="badge badge--pending">Sin profesiograma</span>
        </div>
        <p class="notice">Este cargo todavía no tiene un profesiograma vigente. Complete la definición antes de enviarlo a la IPS.</p>
      </section>`;
  }

  const examRows =
    profesiogram.exams.length > 0
      ? profesiogram.exams
          .map((exam) => {
            const paraclinicals =
              exam.paraclinicals.length > 0
                ? `<ul class="compact">${exam.paraclinicals
                    .map(
                      (paraclinical) =>
                        `<li><strong>${escapeHtml(paraclinical.name)}</strong>${
                          categoryById.get(paraclinical.id)
                            ? ` · ${escapeHtml(categoryById.get(paraclinical.id))}`
                            : ''
                        }${
                          paraclinical.frequency_months
                            ? ` · cada ${paraclinical.frequency_months} meses`
                            : ''
                        }</li>`,
                    )
                    .join('')}</ul>`
                : '<span class="muted">Sin paraclínico adicional</span>';
            return `
              <tr>
                <td><strong>${escapeHtml(EXAM_LABELS[exam.exam_type] ?? exam.exam_type)}</strong></td>
                <td>${exam.is_required ? 'Sí' : 'No'}</td>
                <td>${exam.frequency_months ? `Cada ${exam.frequency_months} meses` : 'Según evento'}</td>
                <td>${paraclinicals}</td>
              </tr>`;
          })
          .join('')
      : '<tr><td colspan="4" class="muted">Sin exámenes definidos.</td></tr>';

  const riskRows =
    profesiogram.risks.length > 0
      ? profesiogram.risks
          .map(
            (risk) => `
              <tr>
                <td><strong>${escapeHtml(risk.hazard_name)}</strong></td>
                <td>${escapeHtml(FACTOR_LABELS[risk.factor] ?? risk.factor)}</td>
                <td>${escapeHtml(RISK_LEVEL_LABELS[risk.risk_level] ?? risk.risk_level)} (${risk.risk_score})</td>
                <td>${escapeHtml(risk.area_name ?? risk.position_name ?? 'Toda la empresa')}</td>
              </tr>`,
          )
          .join('')
      : '<tr><td colspan="4" class="muted">Sin riesgos asociados.</td></tr>';

  return `
    <section class="profile">
      <div class="profile-head">
        <div>
          <h2>${escapeHtml(position.name)}</h2>
          <p class="muted">${escapeHtml(positionRisk)}</p>
        </div>
        <div class="profile-meta">
          <span class="badge">Versión ${profesiogram.version}</span>
          <span>Vigente desde ${escapeHtml(formatDate(profesiogram.effective_from))}</span>
          <span>${escapeHtml(PROFESIOGRAM_STATUS_LABELS[profesiogram.status] ?? profesiogram.status)}</span>
        </div>
      </div>
      <h3>Exámenes médicos ocupacionales</h3>
      <table>
        <thead>
          <tr>
            <th>Tipo de EMO</th>
            <th>Obligatorio</th>
            <th>Frecuencia</th>
            <th>Paraclínicos y exámenes específicos</th>
          </tr>
        </thead>
        <tbody>${examRows}</tbody>
      </table>
      <h3>Riesgos asociados al cargo</h3>
      <table>
        <thead>
          <tr>
            <th>Peligro</th>
            <th>Factor</th>
            <th>Nivel</th>
            <th>Área o cargo</th>
          </tr>
        </thead>
        <tbody>${riskRows}</tbody>
      </table>
      ${
        profesiogram.notes
          ? `<p class="notes"><strong>Notas:</strong> ${escapeHtml(profesiogram.notes)}</p>`
          : ''
      }
    </section>`;
}

export function profesiogramPrintHtml(
  overview: SstProfesiogramOverview,
  generatedAt = new Date(),
): string {
  const profiles = profesiogramProfiles(overview);
  const categoryById = new Map(
    overview.paraclinicals.map((paraclinical) => [
      paraclinical.id,
      paraclinical.category,
    ]),
  );
  const withProfesiogram = profiles.filter(
    (profile) => profile.profesiogram,
  ).length;
  const pending = profiles.length - withProfesiogram;
  const company = overview.company;
  const location = [
    company?.address,
    company?.city,
    company?.department,
  ]
    .filter(Boolean)
    .join(', ');
  const contact = [company?.phone, company?.email].filter(Boolean).join(' · ');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Profesiograma para IPS · ${escapeHtml(companyName(overview))}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #172033; margin: 0; font-size: 10px; line-height: 1.4; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    h2 { font-size: 15px; margin: 0; color: #0f172a; }
    h3 { font-size: 11px; margin: 12px 0 5px; color: #334155; text-transform: uppercase; letter-spacing: 0.04em; }
    p { margin: 0 0 5px; }
    .doc-head { display: flex; justify-content: space-between; gap: 24px; padding-bottom: 12px; border-bottom: 2px solid #0f766e; }
    .eyebrow { color: #0f766e; font-size: 9px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .subtitle { color: #475569; font-size: 11px; }
    .company { text-align: right; color: #475569; max-width: 42%; }
    .company strong { display: block; color: #0f172a; font-size: 12px; }
    .intro { margin-top: 12px; font-size: 10px; }
    .summary { display: flex; gap: 18px; margin: 10px 0 4px; padding: 8px 10px; background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; }
    .summary span { color: #475569; }
    .summary strong { color: #0f172a; }
    .profile { margin-top: 16px; padding-top: 12px; border-top: 1px solid #cbd5e1; break-inside: avoid-page; }
    .profile--pending { border: 1px solid #fcd34d; border-radius: 8px; padding: 10px; background: #fffbeb; }
    .profile-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; }
    .profile-meta { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px 12px; color: #475569; font-size: 9px; text-align: right; }
    .muted { color: #64748b; }
    .badge { display: inline-block; padding: 2px 7px; border: 1px solid #94a3b8; border-radius: 999px; color: #334155; background: #f8fafc; font-size: 9px; }
    .badge--pending { border-color: #f59e0b; background: #fef3c7; color: #92400e; }
    .notice { margin-top: 8px; color: #92400e; }
    table { width: 100%; border-collapse: collapse; margin-top: 5px; }
    th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.02em; color: #334155; }
    tr { break-inside: avoid; }
    ul.compact { margin: 0; padding-left: 14px; }
    ul.compact li { margin: 1px 0; }
    .notes { margin-top: 8px; padding: 6px 8px; background: #f8fafc; border-left: 3px solid #94a3b8; }
    .footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #cbd5e1; color: #64748b; font-size: 8.5px; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-top: 34px; color: #475569; }
    .signatures > div { border-top: 1px solid #475569; padding-top: 5px; text-align: center; }
    @media print { body { font-size: 9.5px; } .profile { break-inside: auto; } }
  </style>
</head>
<body>
  <header class="doc-head">
    <div>
      <p class="eyebrow">Sistema de Gestión de Seguridad y Salud en el Trabajo</p>
      <h1>Profesiograma por cargo</h1>
      <p class="subtitle">Solicitud de exámenes médicos ocupacionales para la IPS</p>
    </div>
    <div class="company">
      <strong>${escapeHtml(companyName(overview))}</strong>
      ${company?.tax_id ? `<span>NIT ${escapeHtml(company.tax_id)}</span>` : ''}
      ${location ? `<span>${escapeHtml(location)}</span>` : ''}
      ${contact ? `<span>${escapeHtml(contact)}</span>` : ''}
      <span>Generado: ${escapeHtml(generatedAt.toLocaleDateString('es-CO'))}</span>
    </div>
  </header>

  <p class="intro">
    Señores IPS: a continuación se relacionan los perfiles de cargo de la empresa
    y los exámenes médicos ocupacionales definidos para cada uno. Esta información
    sirve como referencia para programar las evaluaciones médicas ocupacionales y
    no contiene diagnósticos ni datos clínicos individuales.
  </p>
  <div class="summary">
    <span><strong>${profiles.length}</strong> cargos</span>
    <span><strong>${withProfesiogram}</strong> con profesiograma vigente</span>
    <span><strong>${pending}</strong> sin profesiograma</span>
  </div>

  ${profiles.map((profile) => printProfile(profile, categoryById)).join('')}

  <div class="signatures">
    <div>Elaboró · Responsable SST</div>
    <div>Recibió · IPS</div>
  </div>
  <div class="footer">
    <p>Documento generado desde Vamostio. La información clínica individual permanece en el expediente médico y no se incluye en esta solicitud.</p>
    <p>Verifique con la IPS los requisitos específicos de la Resolución 1843 de 2025 y la normativa aplicable antes de programar los exámenes.</p>
  </div>
</body>
</html>`;
}

export function openProfesiogramPdf(
  overview: SstProfesiogramOverview,
  generatedAt = new Date(),
): boolean {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return false;
  printWindow.document.write(profesiogramPrintHtml(overview, generatedAt));
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => printWindow.print(), 350);
  return true;
}
