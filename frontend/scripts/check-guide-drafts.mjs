import assert from 'node:assert/strict';
import { createServer } from 'vite';
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = (name) =>
    server.ssrLoadModule('/src/features/tenant/sst/' + name + '.ts');
  const { library } = await load('masterData');
  const { draftFor } = await load('guideDraft');
  const hazards = library.filter((x) => !x.threat);
  assert.ok(hazards.length > 0);
  for (const h of hazards) {
    const d = draftFor({
      item_code: 'PREV-' + h.code,
      label: h.title + ' · ' + h.risk,
      steps: h.steps,
    });
    assert.ok(d.training.includes(h.title) && d.training.length <= 260, h.code);
    assert.ok(d.inspection.length > 0 && d.inspection.length <= 20, h.code);
    assert.ok(
      d.inspection.every(
        (s) =>
          s.length <= 240 &&
          h.steps.includes(s.split(' · ').slice(1).join(' · ')),
      ),
    );
  }
  const job = draftFor({
    label: 'Demo',
    item_code: 'CUOC-01',
    controls: ['No aplica', '', 'Barrera', 'Revisión', 'Elemento'],
  });
  assert.equal(job.inspection.length, 3);
  assert.equal(job.ppe, 'EPP: Elemento');
  const noise = draftFor({
    label: 'Ruido',
    item_code: 'PREV-FIS-01:demo',
    steps: 'Control\nControl\n' + 'a'.repeat(300),
  });
  assert.equal(noise.omitted, 1);
  assert.equal(noise.inspection.length, 1);
  assert.equal(noise.factor, 'noise');
  console.log(
    'OK',
    hazards.length,
    'fichas de peligro, controles CUOC, duplicados y límites',
  );
} finally {
  await server.close();
}
