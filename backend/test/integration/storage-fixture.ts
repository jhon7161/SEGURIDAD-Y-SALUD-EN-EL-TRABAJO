import { getSupabaseAdmin } from '../../src/lib/supabase.js';
import { loadDbUrls } from './helpers.js';

// PDF sintético de una página en blanco. Ningún dato de la empresa.
export function blankPdf() {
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

export function evidenceFiles() {
  const paths: string[] = [];
  function bucket() {
    loadDbUrls(); // Verificar el destino antes de escribir archivos de prueba.
    const client = getSupabaseAdmin();
    if (!client) throw new Error('Storage de prueba no configurado');
    return client.storage.from('sst-evidence');
  }
  return {
    async upload(path: string) {
      const { error } = await bucket().upload(path, blankPdf(), {contentType: 'application/pdf'});
      if (error) throw error;
      paths.push(path);
      return path;
    },
    async cleanup() {
      if (!paths.length) return;
      const { error } = await bucket().remove(paths);
      if (error) throw error;
      paths.length = 0;
    },
  };
}
