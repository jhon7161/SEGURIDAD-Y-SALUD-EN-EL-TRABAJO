import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const src = read('../src/features/tenant/sst/prevention.ts');
const {suggestions,scenarios,readYear,currentYear,inPeriod,years} = await import('data:text/javascript,'+encodeURIComponent(stripTypeScriptTypes(src)));
const sql = ['20261029000700_sst_risk_profesiogram_epp','20261224000100_sst_peligros'].map(name=>read('../../supabase/migrations/'+name+'.sql').split('INSERT INTO sst.hazard_catalog')[1].split('ON CONFLICT')[0]).join('\n');
const ids = [...sql.matchAll(/\('([^']+)'/g)].map(m=>m[1]);
assert.equal(ids.length,64);
assert.deepEqual(ids.sort(),Object.keys(suggestions).sort());
for(const [kind,text] of Object.values(suggestions)){
  assert.ok(['eliminacion','sustitucion','ingenieria','administrativo','epp'].includes(kind));
  assert.ok(text.length>=3);
}
assert.equal(new Set(scenarios.map(s=>s[0])).size,15);
assert.equal(readYear('?year=invalid'),currentYear);
assert.equal(readYear('?year=2022'),2022);
assert.equal(years[0],currentYear+1);
const row={evaluation_date:'2023-12-31',status:'activo'};
assert.ok(inPeriod(row,'2023') && !inPeriod(row,'2024') && inPeriod(row,'pending'));
assert.ok(!inPeriod({...row,status:'cerrado'},'pending'));
assert.ok(!inPeriod({...row,evaluation_date:currentYear+'-01-01'},'pending'));
console.log('OK · 64 peligros con propuesta, 15 escenarios, vigencias y pendientes');
