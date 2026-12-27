import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { expect, it } from 'vitest';
import { validateControlEvidence } from '../../src/modules/tenant/risks/control-evidence.js';
import { loadDbUrls, newClient } from './helpers.js';

// PDF sintético de una página en blanco. Ningún dato de la empresa.
function blankPdf() {
  let text = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const entry of [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << >> >>',
  ]) {
    offsets.push(text.length);
    text += offsets.length + ' 0 obj\n' + entry + '\nendobj\n';
  }
  const xref = text.length;
  text += 'xref\n0 4\n0000000000 65535 f \n';
  for (const offset of offsets)
    text += String(offset).padStart(10, '0') + ' 00000 n \n';
  return Buffer.from(
    text +
      'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n' +
      xref +
      '\n%%EOF\n',
    'ascii',
  );
}

const project = 'rsvxxzleljbnczsmplrw';
const origin = 'https://' + project + '.supabase.co';
const integration = process.env.RUN_DB_INTEGRATION === '1';
const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const otherProject = url && url !== origin;

it.skipIf(!integration || Boolean(otherProject))(
  'Clínica Demo Integral · carga, lectura y retiro de PDF privado de controles',
  async () => {
    const missing = [
      'SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
      'DATABASE_URL_APP_BACKEND',
      'SUPABASE_DB_PASSWORD',
    ].filter((key) => !process.env[key]?.trim());
    if (missing.length)
      throw new Error(
        'Prueba PDF sin iniciar. Faltan variables de integración: ' +
          missing.join(', '),
      );
    const { getSupabaseAdmin } = await import('../../src/lib/supabase.js');
    const { createUploadUrl, createDownloadUrl } =
      await import('../../src/modules/tenant/storage/service.js');
    const urls = loadDbUrls();
    if (!urls.backend.startsWith('postgresql://app_backend.' + project + ':'))
      throw new Error('La base de prueba no corresponde al proyecto demo');
    const admin = getSupabaseAdmin();
    if (!admin) throw new Error('Storage no configurado');
    const lookup = newClient(urls.superuser);
    await lookup.connect();
    const demo = await lookup
      .query<{ tenant_id: string; user_id: string }>(
        `
 SELECT DISTINCT t.id tenant_id,m.user_id
 FROM core.tenants t JOIN core.memberships m ON m.tenant_id=t.id
 JOIN core.membership_roles mr ON mr.membership_id=m.id
 JOIN core.roles r ON r.id=mr.role_id
 WHERE t.slug='demo-integral' AND t.display_name='Clínica Demo Integral'
 AND t.deleted_at IS NULL AND m.status='active' AND m.deleted_at IS NULL
 AND m.email ILIKE '%demo%' AND r.code='sst_manager'
 `,
      )
      .finally(() => lookup.end());
    if (demo.rows.length !== 1)
      throw new Error(
        'No se identificó un único responsable SST de la empresa demo',
      );
    const { tenant_id: tenantId, user_id: userId } = demo.rows[0]!;
    const actor = { tenantId, userId, requestId: randomUUID() };
    const pool = new Pool({
      connectionString: urls.backend,
      max: 1,
      connectionTimeoutMillis: 10000,
    });
    const pdf = blankPdf();
    let created: string | undefined;
    try {
      const upload = await createUploadUrl(
        pool,
        {
          purpose: 'standard_evidence',
          file_name: 'prueba-control.pdf',
          size_bytes: pdf.length,
          mime_type: 'application/pdf',
        },
        actor,
      );
      expect(upload.bucket).toBe('sst-evidence');
      validateControlEvidence(tenantId, upload.path);
      expect(new URL(upload.signed_url).origin).toBe(origin);
      const sent = await fetch(upload.signed_url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf' },
        body: new Uint8Array(pdf),
        signal: AbortSignal.timeout(12000),
      });
      expect(sent.ok, 'Falló la carga firmada: HTTP ' + sent.status).toBe(true);
      created = upload.path;
      const download = await createDownloadUrl(
        pool,
        { bucket: 'sst-evidence', path: created, expires_in: 60 },
        actor,
      );
      expect(new URL(download.signed_url).origin).toBe(origin);
      const result = await fetch(download.signed_url, {
        signal: AbortSignal.timeout(12000),
      });
      expect(result.ok, 'Falló la lectura firmada: HTTP ' + result.status).toBe(
        true,
      );
      expect(Buffer.from(await result.arrayBuffer()).equals(pdf)).toBe(true);
    } finally {
      try {
        if (created) {
          const { error, data } = await admin.storage
            .from('sst-evidence')
            .remove([created]);
          expect(
            !error && data?.length === 1,
            'No se confirmó el retiro del PDF temporal',
          ).toBe(true);
        }
      } finally {
        await pool.end();
      }
    }
    console.info('SST demo: PDF transferido, comparado y retirado');
  },
  60000,
);
