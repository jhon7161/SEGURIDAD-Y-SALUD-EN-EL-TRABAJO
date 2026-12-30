import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const [prevention, calendar, indicator, editor, health, schedule, sve, corrections, eventsIndex] = await Promise.all([
  server.ssrLoadModule('/src/features/tenant/sst/prevention.ts'),
  server.ssrLoadModule('/src/lib/year.ts'),
  server.ssrLoadModule('/src/features/tenant/sst/indicatorData.ts'),
  server.ssrLoadModule('/src/features/tenant/sst/designChanges.ts'),
  server.ssrLoadModule('/src/features/tenant/sst/healthCoverage.ts'),
  server.ssrLoadModule('/src/features/tenant/sst/examSchedule.ts'),
  server.ssrLoadModule('/src/features/tenant/sst/sveScope.ts'),
  server.ssrLoadModule('/src/features/tenant/sst/AtelCorrections.tsx'),
  server.ssrLoadModule('/src/features/tenant/sst/eventIndex.ts'),
]).finally(() => server.close());
const { suggestions, scenarios, readYear, currentYear, inPeriod, years } = prevention;
assert.equal(calendar.suggestedCycleYear(2026, 10), 2026);
assert.equal(calendar.suggestedCycleYear(2026, 11), 2027);
assert.equal(calendar.suggestedCycleYear(2026, 12), 2027);
assert.equal(calendar.suggestedCycleYear(2027, 1), 2027);
const sql = ['20261029000700_sst_risk_profesiogram_epp','20261224000100_sst_peligros'].map(name=>read('../../supabase/migrations/'+name+'.sql').split('INSERT INTO sst.hazard_catalog')[1].split('ON CONFLICT')[0]).join('\n');
const ids = [...sql.matchAll(/\('([^']+)'/g)].map(m=>m[1]);
assert.equal(ids.length,64);
assert.deepEqual(ids.sort(),Object.keys(suggestions).sort());
for(const [kind,text] of Object.values(suggestions)){
  assert.ok(['eliminacion','sustitucion','ingenieria','administrativo','epp'].includes(kind));
  assert.ok(text.length>=3);
}
assert.equal(new Set(scenarios.map(s=>s[0])).size,15);
assert.equal(readYear('?year=invalid'), calendar.defaultCycleYear);
assert.equal(readYear('?year=2022'),2022);
assert.equal(years[0],currentYear+1);
const row={evaluation_date:'2023-12-31',status:'activo'};
assert.ok(inPeriod(row,'2023') && !inPeriod(row,'2024') && inPeriod(row,'pending'));
assert.ok(!inPeriod({...row,status:'cerrado'},'pending'));
assert.ok(!inPeriod({...row,evaluation_date:currentYear+'-01-01'},'pending'));
console.log('OK · 64 peligros con propuesta, 15 escenarios, vigencias y pendientes');

const entry = { id:'a', title:'AT', metadata:{event_type:'AT'}, status:'in_progress', start_date:'2026-05-03', employee_name:'Demo' };
const cases = indicator.getAtelEvents([entry, entry, {...entry,id:'b'}, {...entry,id:'c',status:'cancelled'}]);
assert.equal(cases.length,2);
const support = {id:'1',title:'FURAT',source_id:'a',signed_date:'2026-05-04'};
assert.deepEqual(indicator.classifyAtelEvidence(cases, [
  support, support, {...support,id:'2',source_id:null}, {...support,id:'3',title:'FUREL'},
]).map(item => item.linked), [true,false,false]);

const plan = Array.from({ length: 5000 }, (_, i) => ({ id:String(i), activity:'a'.repeat(220) }));
const design = { plan, training:[{id:'cap',topic:'Emergencias'}] };
const base = { cycle:{exists:true}, design, designRevision:'127' };
const next = { ...design, plan:plan.map((item,i) => i === 10 ? {...item,activity:'Revisión'} : item) };
const change = editor.designChanges(base, next);
assert.equal(change.expected_revision,'127');
assert.deepEqual(change.plan_changes.rows,[next.plan[10]]);
assert.equal(change.training_changes,undefined);
assert.ok(Buffer.byteLength(JSON.stringify(change)) < Buffer.byteLength(JSON.stringify(next)) / 10);
assert.deepEqual(editor.designChanges(base, {...design,training:[]}).training_changes, {order:[],rows:[]});
assert.equal(editor.designChanges({...base,designRevision:undefined},next),next);
console.log('OK · registros AT/EL, soportes sin vínculo y edición parcial de 5.000 actividades');

const docs = [support, support, {...support,id:'2',source_id:null},
  {...support,id:'3',title:'FUREL'}, {...support,id:'4',source_id:'cancelled'},
  {...support,id:'5',title:'Acta'}];
const investigations = [entry, {...entry,id:'cancelled',status:'cancelled'}];
const reconciled = indicator.splitAtelEvidence(investigations, docs);
assert.deepEqual(reconciled.linked.map(x=>x.id), ['1']);
assert.deepEqual(reconciled.pending.map(x=>x.id), ['2','3','4']);
const classified = indicator.classifyAtelEvidence(indicator.getAtelEvents(investigations),docs);
assert.equal(classified.filter(x=>x.linked).length,reconciled.linked.length);
assert.equal(classified.filter(x=>!x.linked).length,reconciled.pending.length);

const cutoff = health.healthCutoff(2026, new Date('2026-06-01T03:00:00Z'));
assert.equal(cutoff, '2026-05-31');
const exposed = { start_date: '2026-01-01', measurements: [
  {date:'2025-12-31'}, {date:'2026-02-01',next_date:'2026-05-30'}, {date:'2026-06-01'},
]};
assert.equal(health.currentExposure(exposed, 2026, cutoff), true);
assert.equal(health.currentExposure({...exposed,end_date:'2026-05-30'}, 2026, cutoff), false);
assert.equal(health.currentExposure(exposed, 2027, cutoff), false);
assert.equal(health.hasCurrentMeasurement(exposed, cutoff), false);
exposed.measurements.push({date:cutoff,next_date:cutoff});
assert.equal(health.hasCurrentMeasurement(exposed, cutoff), true);

const pair = {employee_id:'1',critical_activity_code:'NOISE',arl_class:'V',risk_level:'importante'};
const second = {...pair,critical_activity_code:'HEAT',arl_class:'IV',risk_level:'intolerable'};
assert.deepEqual(health.pendingExposures([pair,second],[pair]),[second]);
assert.deepEqual(health.pendingExposures([pair,second],[]),[pair,second]);
assert.deepEqual(health.pendingExposures([{...pair,arl_class:null},{...pair,arl_class:'III'}],[]),[]);

const occupational = {employee_id:'w1',periodic_months:1,critical_activity_code:'NOISE'};
const lastExam = {id:'x1',employee_id:'w1',exam_type:'periodica',status:'finished',performed_date:'2024-01-31'};
const appointment = {...lastExam,id:'x2',performed_date:null,scheduled_date:'2024-03-05',status:'scheduled'};
const follow = (exams,person=occupational) => schedule.examSchedule(
  [person,{...person,critical_activity_code:'HEAT'}],exams,'2024-02-29',
)[0];
assert.equal(follow([lastExam]).activities.length,2);
assert.equal(follow([lastExam]).dueDate,'2024-02-29');
assert.equal(follow([lastExam]).canSchedule,true);
assert.equal(follow([{...lastExam,next_exam_date:'2024-09-30'}]).dueDate,'2024-09-30');
assert.equal(follow([lastExam,appointment]).statusLabel,'Cita posterior al plazo');
assert.equal(follow([lastExam,appointment]).canSchedule,false);
assert.equal(follow([lastExam,{...appointment,status:'cancelled'}]).canSchedule,true);
assert.equal(follow([lastExam,{...appointment,status:'pending_result'}]).canSchedule,false);
assert.equal(follow([lastExam,{...appointment,exam_type:'ingreso'}]).canSchedule,true);
assert.equal(follow([lastExam,{...lastExam,performed_date:'2025-01-01'}]).dueDate,'2024-02-29');
assert.equal(follow([lastExam,{...lastExam,exam_type:'egreso',performed_date:'2024-02-01'}]).canSchedule,false);
assert.equal(follow([lastExam],{...occupational,periodic_months:null}).canSchedule,false);
assert.equal(follow([]).canSchedule,false);

const assignment = {site_id:'S',area_id:'A',position_id:'P'};
const daySVE = '2026-06-30';
assert.equal(sve.appliesToWorker(assignment,assignment,daySVE),true);
assert.equal(sve.appliesToWorker({area_id:'A'},assignment,daySVE),true);
for (const change of [{site_id:'T'},{area_id:'B'},{position_id:'Q'},{status:'cerrado'},{status:'borrador'},{evaluation_date:'2026-07-01'}]) {
  assert.equal(sve.appliesToWorker({...assignment,...change},assignment,daySVE),false);
}
const activeSVE = {status:'active',start_date:daySVE,end_date:daySVE,is_permanent:false};
assert.equal(sve.currentMeasure(activeSVE,daySVE),true);
assert.equal(sve.currentMeasure(activeSVE,'2026-07-01'),false);
assert.equal(sve.currentMeasure(activeSVE,'2026-06-29'),false);
assert.equal(sve.currentMeasure({...activeSVE,status:'lifted'},daySVE),false);
assert.equal(sve.currentMeasure({...activeSVE,is_permanent:true},'2026-07-01'),true);
assert.equal(sve.surveillanceYear({metadata:{sve_year:2027},start_date:daySVE}),2027);
assert.equal(sve.surveillanceYear({metadata:{},start_date:daySVE}),2026);
console.log('OK · SVE por sede, área, cargo, vigencia y medidas activas');

for (const severity of ['No mortal','Sin muerte','No fallecido','Leve']) {
  assert.equal(indicator.toAtelEvent({...entry,metadata:{severity}}).fatal,false);
}
assert.equal(indicator.toAtelEvent({...entry,metadata:{severity:'Mortal'}}).fatal,true);
const oldCase = indicator.toAtelEvent({...entry,metadata:{event_type:'EL',case_status:'cerrado',closed_date:'2028-03-01',lost_days:-2}});
assert.equal(oldCase.lostDays,0);
assert.equal(indicator.isPrevalentInYear(oldCase,2027),true);
assert.equal(indicator.isPrevalentInYear(oldCase,2028),true);
assert.equal(indicator.isPrevalentInYear(oldCase,2029),false);

const investigation = {...entry, record_type:'atel',status:'completed',site_id:'s',
  metadata:{event_type:'AT',diagnosis:'Dato reservado',causes:'Fuente sin aislamiento',actions:'Aislar la fuente',
    event_links:[{key:'risk:1',label:'Ruido',siteId:'s',association:'Confirmada'},
                 {key:'risk:2',label:'Otra sede',siteId:'t',association:'Confirmada'},
                 {key:'risk:3',label:'Por confirmar',association:'Presunta'}]}};
const enrolledAction = {status:'planned',metadata:{source:'atel_follow_up',atel_event_id:'a',risk_assessment_id:'1'}};
const panel = (props={})=>renderToStaticMarkup(createElement(MemoryRouter,null,
  createElement(corrections.AtelCorrections,{events:[investigation],actions:[],year:2026,eventId:'a',canEdit:true,...props})));
assert.match(panel(),/Crear acción correctiva/);
assert.match(panel(),/Aislar la fuente/);
assert.doesNotMatch(panel(),/Dato reservado|Otra sede|Por confirmar/);
assert.doesNotMatch(panel({canEdit:false}),/Crear acción correctiva/);
assert.equal(panel({year:2025}),'');
assert.equal(panel({eventId:'otro'}),'');
assert.equal(panel({events:[{...investigation,status:'cancelled'}]}),'');
assert.equal(panel({actions:[enrolledAction]}),'');
assert.match(panel({actions:[{...enrolledAction,status:'cancelled'}]}),/Crear acción correctiva/);
const back = new URL(eventsIndex.atelPlanUrl('a','2026'),'https://example.com');
assert.equal(back.searchParams.get('estandar'),'7.1.3');
assert.equal(back.searchParams.get('investigacionAtel'),'a');
console.log('OK · propuestas AT/EL por valoración, autorización y vigencia');
