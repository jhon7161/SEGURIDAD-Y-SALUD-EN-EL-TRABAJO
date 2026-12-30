import { expect, it, vi, beforeEach } from 'vitest';
import { createFakePool, ok } from './helpers/fake-db.js';
import { checkEvidenceObject } from '../src/modules/tenant/sst/evidence-storage.js';
import { reviewEvidence, verifyStoredEvidence } from '../src/modules/tenant/sst/standards-service.js';

const info = vi.hoisted(() => vi.fn());
vi.mock('../src/lib/supabase.js', () => ({
  getSupabaseAdmin: () => ({ storage: { from: (bucket: string) => {
    expect(bucket).toBe('sst-evidence');
    return { info };
  } } }),
}));
const path = 'demo/standards/a.pdf';
const actor = {tenantId:'demo',userId:'admin',requestId:'test'};
beforeEach(() => { info.mockReset(); });

it.each(['otra/standards/a.pdf','demo/standards/../a.pdf','demo/standards/%2e.pdf','demo/other/a.pdf'])(
  'no consulta rutas ajenas o inválidas %s', async value => {
    await expect(checkEvidenceObject('demo', value)).rejects.toThrow(/ruta/);
    expect(info).not.toHaveBeenCalled();
  },
);
it('solo devuelve el tamaño del PDF', async () => {
  info.mockResolvedValue({data:{size:500,contentType:'application/pdf'},error:null});
  await expect(checkEvidenceObject('demo',path)).resolves.toEqual({bytes:500});
  expect(info).toHaveBeenCalledWith(path);
});
it.each([{size:0,contentType:'application/pdf'},{size:200,contentType:'text/html'}])(
  'rechaza archivos vacíos o con otro tipo', async data => {
    info.mockResolvedValue({data,error:null});
    await expect(checkEvidenceObject('demo',path)).rejects.toThrow(/vacío/);
  },
);
it('distingue una caída del servicio de un archivo ausente', async () => {
  info.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({error:{status:503}});
  for (let n=0;n<2;n++) await expect(checkEvidenceObject('demo',path)).rejects.toThrow(/Intenta de nuevo/);
});
it('evita aprobar si el documento ya no está en Storage', async () => {
  info.mockResolvedValue({error:{statusCode:'NoSuchKey'}});
  const {pool} = createFakePool(async (sql,params) => {
    if (sql.includes('FROM sst.standard_evidence')) {
      expect(params).toEqual(['demo','file']);
      return ok([{standard_code:'2.1.1',file_path:path}]);
    }
    expect(sql).not.toContain('UPDATE');
    return ok();
  });
  await expect(reviewEvidence(pool,actor,'file',{decision:'approve',note:'Aprobado'})).rejects.toThrow(/almacenamiento/);
  expect(info).toHaveBeenCalledWith(path);
});
it('no consulta Storage si falta la evidencia en la empresa', async () => {
  const {pool} = createFakePool(async () => ok());
  await expect(verifyStoredEvidence(pool,actor,'other')).rejects.toThrow(/no encontrada/);
  expect(info).not.toHaveBeenCalled();
});
it('protege las evidencias clínicas antes de consultar el archivo', async () => {
  const {pool} = createFakePool(async sql => sql.includes('FROM sst.standard_evidence')
    ? ok([{standard_code:'3.1.5',file_path:path}]) : ok());
  await expect(verifyStoredEvidence(pool,actor,'clinical')).rejects.toThrow(/clínica/);
  expect(info).not.toHaveBeenCalled();
});
