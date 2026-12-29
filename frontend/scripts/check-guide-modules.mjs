import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:5194';
Object.assign(process.env, {
  VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
  VITE_SUPABASE_ANON_KEY: 'local',
  VITE_API_URL: base,
});
const server = await createServer({
  server: { port: 5194, host: '127.0.0.1', strictPort: true },
});
await server.listen();
let b;
try {
  b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  const p = await b.newPage({ viewport: { width: 390, height: 850 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-26T16:00:00Z'));
  p.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(0, 120));
  });
  await p.addInitScript(() =>
    sessionStorage.setItem(
      'local-test',
      JSON.stringify({
        tenant: 'demo',
        grants: [
          'membership.read',
          'employee.read',
          'sst.manage',
          'sst.medical.read',
          'sst.read',
          'area.read',
          'position.read',
          'recruitment.read',
          'recruitment.create',
        ],
      }),
    ),
  );
  const input = {
    data: {
      enabled: true,
      training: 'Tema demo',
      inspection: ['Punto demo'],
      epp: ['e'],
      medical: ['m'],
      measurement: ['noise'],
      programs: ['visual'],
      notes: '',
    },
  };
  await p.route('**/*', (r) =>
    r
      .request()
      .url()
      .startsWith(base + '/')
      ? r.continue()
      : r.abort(),
  );
  let assigned = null;
  const proof = 'demo/standards/36c052f8-90b0-43ad-838c-79550775fc21.pdf';
  let download;
  let uploaded = false;
  const writes = [];
  let checkingSve = false;
  const enrollment = [];
  let updated;
  let adjustment;
  let documents = false,
    docReview = null;
  let legalAction;
  let legalTest = false;
  let dashboard = false;
  let medicalTest = false;
  let reviewTest = false,
    reviewAction;
  let absenceTest = false;
  let atelTest = false;
  let lostResponse = false;
  const reads = [];
  let drill, follow, task, threatReview;
  let testingThreat = false;
  let uploads = 0;
  let attempts = 0;
  await p.route(base + '/mock-upload', (r) => {
    uploads++;
    uploaded =
      r.request().method() === 'PUT' &&
      r.request().headers()['content-type'] === 'application/pdf';
    return r.fulfill({ status: 200, body: '' });
  });
  await p.route('**/v1/**', (r) => {
    const req = r.request(),
      path = req.url();
    if (testingThreat && path.endsWith('/tenant/sites'))
      return r.fulfill({
        json: {
          items: [
            { id: 's', name: 'Centro' },
            { id: 'n', name: 'Norte' },
          ],
        },
      });
    if (testingThreat && path.includes('/annual-reviews')) {
      if (req.method() === 'POST') {
        threatReview = req.postDataJSON();
        return r.fulfill({ json: { ok: true } });
      }
      return r.fulfill({
        json: {
          cycle: { status: 'active' },
          history: [
            {
              id: 't',
              revision: 1,
              data: {
                kind: 'threat',
                site: 's',
                title: 'Inundación',
                origin: 'natural',
                people: 'Personal',
                resources: 'Inventario',
                processes: 'Operación',
                response: 'Respuesta demo',
                probability: 3,
                consequence: 4,
                due: '2027-03-01',
                action: 'Validación',
                responsible: 'SST',
                verified: false,
              },
            },
          ],
        },
      });
    }
    if (legalTest && path.includes('/management-records')) {
      if (req.method() === 'POST') {
        legalAction = { ...req.postDataJSON(), id: 'legal-review' };
        return r.fulfill({ json: { id: legalAction.id } });
      }
      return r.fulfill({ json: { items: legalAction ? [legalAction] : [] } });
    }
    if (
      path.includes('/annual-reviews') &&
      new URL(path).searchParams.get('year') === '2027'
    ) {
      return r.fulfill({
        json: {
          cycle: {
            status: 'active',
            legal_plan: {
              'legal-test-legal': {
                activity: 'Revisar la política anual',
                responsible: 'Equipo legal',
                status: 'executed',
                execution_review: {
                  date: '2027-01-12',
                  outcome: 'ineffective',
                },
              },
            },
          },
          standards: [{ code: '2.1.1', title: 'Política' }],
          history: [
            {
              id: 'test-legal',
              data: {
                kind: 'legal',
                scope: 'applies',
                verified: false,
                title: 'Norma de prueba',
                article: 'Artículo 2',
                standard: '2.1.1',
                due: '2027-04-20',
                responsible: 'Equipo legal',
                action: 'Revisar la política anual',
              },
            },
          ],
        },
      });
    }
    if (documents && path.includes('/annual-reviews')) {
      const profileYear = new URL(path).searchParams.get('year');
      if (profileYear !== '2026') {
        const [worker_count, risk_level] = {
          2025: [10, 'III'],
          2024: [11, 'II'],
          2023: [50, 'I'],
          2022: [51, 'I'],
          2021: [8, 'IV'],
        }[profileYear];
        return r.fulfill({
          json: {
            cycle: {
              status: 'active',
              worker_count,
              risk_level,
              standard_set: 'small_7',
              sector_packages: ['trabajo_en_alturas', 'riesgo_biologico'],
            },
            history: [],
            standards: [],
          },
        });
      }
      const legal = {
        kind: 'legal',
        title: 'Norma demo',
        article: 'Artículo 1',
        scope: 'applies',
        standard: '2.1.1',
        verified: false,
        change: 'amended',
        starts: '2026-01-01',
        ends: '2026-06-30',
        due: '2026-06-29',
        impact: 'Capacitación anual',
        source: 'https://example.org',
      };
      return r.fulfill({
        json: {
          cycle: {
            status: 'closed',
            closed_on: '2026-06-30',
            legal_plan: {
              'legal-a': {
                activity: 'Actualizar procedimiento',
                responsible: 'SST',
                status: 'executed',
                execution_review: {
                  date: '2026-06-26',
                  outcome: 'ineffective',
                  note: 'Repetir verificación en campo',
                },
              },
              'legal-c': { activity: 'Validar protocolo', status: 'executed' },
              'legal-b': {
                activity: 'Revisar acta',
                status: 'planned',
                progress: 45,
              },
            },
          },
          history: [
            { id: 'a', data: legal },
            {
              id: 'b',
              data: {
                ...legal,
                title: 'Otra norma',
                scope: 'pending',
                change: 'new',
                starts: '2026-07-30',
                ends: '',
                due: '2026-06-30',
                impact: 'Brigadas',
              },
            },
            {
              id: 'c',
              data: {
                ...legal,
                title: 'Anterior',
                verified: true,
                ends: '2026-06-29',
              },
            },
            {
              id: 'd',
              data: {
                ...legal,
                title: 'Excluida',
                scope: 'excluded',
                verified: true,
              },
            },
          ],
        },
      });
    }
    if (documents && path.endsWith('/standard-evidence/doc/review')) {
      const body = req.postDataJSON();
      docReview =
        body.decision === 'submit'
          ? { code: body.code, version: 2, status: 'in_progress', owner: 'Ana' }
          : {
              ...docReview,
              status: 'verified',
              note: body.note,
              reviewer: 'SST',
              decided_at: '2026-01-05T12:00:00Z',
            };
      return r.fulfill({ json: { ok: true } });
    }
    if (documents && path.includes('/standard-evidence')) {
      const file = {
        id: 'doc',
        title: 'Política demo',
        standard_code: '2.1.1',
        file_path: 'demo.pdf',
        file_name: 'demo.pdf',
        year: 2026,
        signed_date: '2026-01-01',
        expires_at: '2027-01-01',
        validity: 'valid',
        created_at: '2026-01-02T12:00:00Z',
        related_standard_codes: ['2.2.1'],
      };
      return r.fulfill({
        json: {
          items: [
            { ...file, document_review: docReview },
            ...(docReview?.status === 'verified'
              ? [
                  {
                    ...file,
                    id: 'other',
                    standard_code: '2.2.1',
                    document_review: {
                      ...docReview,
                      version: 3,
                      note: 'Otro estándar',
                    },
                  },
                  {
                    ...file,
                    id: 'prefix',
                    document_review: {
                      ...docReview,
                      code: 'SST-010',
                      note: 'Otro código',
                    },
                  },
                ]
              : []),
            {
              ...file,
              id: 'old',
              year: 2025,
              document_review: {
                code: 'SST-01',
                version: 1,
                status: 'verified',
                owner: 'Ana',
              },
            },
          ],
        },
      });
    }

    if (path.endsWith('/tenant/users'))
      return r.fulfill({
        json: {
          items: [
            {
              user_id: 'user-demo',
              full_name: 'Equipo quirúrgico',
              status: 'active',
              email: 'test@example.com',
            },
          ],
        },
      });
    if (path.includes('/tenant/notifications?'))
      return r.fulfill({ json: { items: [], unread_count: 0 } });
    if (path.endsWith('/sst/my-deadlines'))
      return r.fulfill({
        json: {
          items: [
            {
              id: 'a1',
              kind: 'inspection',
              title: 'Reevaluar puesto',
              year: 2026,
              due: '2026-12-25',
              days: -1,
            },
            {
              id: 'a2',
              kind: 'training',
              title: 'Capacitación de prueba',
              year: 2026,
              due: '2026-12-26',
              days: 0,
            },
          ],
        },
      });
    if (dashboard) {
      let json = { items: [] };
      if (path.includes('2.4.1/workspace'))
        json = {
          record: {
            payload: {
              matrix_rows: [
                {
                  cells: {
                    activity: 'Tarea histórica',
                    responsible: 'Elena',
                    end_date: '2027-03-01',
                  },
                },
              ],
            },
          },
        };
      if (path.includes('ecosystem/overview'))
        json = {
          design: {
            plan: [
              {
                id: 'work',
                activity: 'Revisión mensual',
                responsible: 'Carlos',
                months: [10],
                status: 'planned',
              },
              {
                id: 'w2',
                activity: 'Control reevaluado',
                status: 'executed',
                execution_review: {
                  date: '2026-01-01',
                  outcome: 'ineffective',
                },
              },
            ],
            training: [
              {
                id: 't',
                topic: 'Brigada demo',
                facilitator: 'Paula',
                months: [],
                status: 'planned',
              },
            ],
          },
        };
      if (path.includes('management-records'))
        json = {
          items: [
            {
              id: 'correct',
              record_type: 'mejora',
              title: 'Verificar ajuste',
              status: 'planned',
              start_date: '2026-01-01',
              due_date: '2026-12-27',
              metadata: {
                source: 'execution_review',
                responsible: 'Ana',
                item_id: 'w2',
                plan_kind: 'plan',
                execution_date: '2026-01-01',
              },
            },
          ],
        };
      return r.fulfill({ json });
    }
    if (
      req.method() === 'PATCH' &&
      path === base + '/v1/tenant/sst/risk-controls/carry'
    ) {
      const changes = req.postDataJSON();
      if (changes.evidence_path && ++attempts === 1) {
        assigned = { ...assigned, status: 'implementado' };
        return r.fulfill({
          status: 409,
          json: { error: { message: 'Control actualizado' } },
        });
      }
      if (changes.evidence_path && attempts === 2)
        return r.fulfill({
          status: 503,
          json: { error: { message: 'Error temporal' } },
        });
      if (changes.status === 'verificado')
        changes.verified_at = '2026-12-26T16:30:00Z';
      assigned = { ...assigned, ...changes };
      return r.fulfill({ json: { id: 'carry' } });
    }
    if (
      req.method() === 'POST' &&
      path === base + '/v1/tenant/storage/upload-url' &&
      req.postDataJSON().purpose === 'standard_evidence'
    )
      return r.fulfill({
        json: { signed_url: base + '/mock-upload', path: proof },
      });
    if (
      req.method() === 'POST' &&
      path === base + '/v1/tenant/storage/download-url'
    ) {
      download = req.postDataJSON();
      return r.fulfill({ json: { signed_url: base + '/mock-download' } });
    }
    if (
      req.method() === 'PUT' &&
      path.endsWith('/hygiene/areas/a/characterization')
    ) {
      writes.push({ record_type: 'area' });
      return r.fulfill({ json: { id: 'a' } });
    }
    if (req.method() === 'POST' && path.endsWith('/sst/management-records')) {
      const body = req.postDataJSON();
      if (checkingSve && body.metadata?.sve) {
        enrollment.push({ ...body, id: 'sve-1' });
        return r.fulfill({ json: { id: 'sve-1' } });
      }
      if (reviewTest && body.metadata?.source === 'execution_review') {
        reviewAction = { ...body, id: 'reevaluation' };
        return r.fulfill({ json: { id: reviewAction.id } });
      }
      writes.push(body);
      if (body.record_type === 'mejora' && writes.length === 3)
        return r.fulfill({
          status: 503,
          json: { error: { message: 'Temporal' } },
        });
      return r.fulfill({ json: { id: body.record_type + '-demo' } });
    }
    if (
      req.method() === 'PATCH' &&
      path.endsWith('/management-records/action-demo')
    ) {
      updated = req.postDataJSON();
      return r.fulfill({ json: { id: 'action-demo' } });
    }
    if (req.method() === 'POST' && path.endsWith('/emergency/drills')) {
      drill = req.postDataJSON();
      return r.fulfill({ json: { id: 'test' } });
    }
    if (
      req.method() === 'POST' &&
      path.endsWith('/emergency-readiness/2027/actions')
    ) {
      follow = req.postDataJSON();
      return r.fulfill({ json: { id: 'follow', created: true } });
    }
    if (path.includes('/committee-indicators/')) {
      if (req.method() === 'POST') {
        task = req.postDataJSON();
        return r.fulfill({ json: { created: true } });
      }
      const actions = task
        ? [{ id: 't1', due: task.due, status: 'planned' }]
        : [];
      return r.fulfill({
        json: {
          items: [
            {
              type: 'copasst',
              editable: path.endsWith('2027'),
              status: 'conformed',
              meetings: [
                {
                  id: 'm1',
                  date: '2027-01-05',
                  act: true,
                  file: true,
                  status: 'held',
                  actions,
                },
                {
                  id: 'm2',
                  date: '2027-03-10',
                  status: 'scheduled',
                  actions: [],
                },
              ],
            },
            { type: 'convivencia', status: 'conformed', meetings: [] },
          ],
        },
      });
    }
    if (req.method() === 'PATCH' && path.endsWith('/management-records/rec')) {
      adjustment = req.postDataJSON();
      return r.fulfill({ json: { id: 'rec' } });
    }
    if (req.method() !== 'GET') {
      errors.push(req.method() + ' ' + path);
      return r.abort();
    }
    reads.push(path);
    if (path.includes('emergency-indicators/'))
      return r.fulfill({
        json: {
          sites: 4,
          covered: 3,
          brigadeSites: 1,
          threats: 4,
          simulatedThreats: 1,
          interventions: { planned: 2, executed: 1 },
          training: { planned: 1, executed: 1 },
          performance: {
            drills: 2,
            objectives: 1,
            averageResponseSeconds: 90,
            averageEvacuationSeconds: 150,
            participationRate: 0.8,
            expectedParticipants: 100,
            participants: 80,
          },
          months: [
            {
              month: 1,
              eligible: 1,
              linked: 1,
              actions: 1,
              effective: 1,
              simulated: 1,
              interventionsPlanned: 1,
              interventionsExecuted: 1,
              trainingPlanned: 1,
              trainingExecuted: 1,
              performance: {
                drills: 1,
                objectives: 1,
                averageResponseSeconds: 90,
                averageEvacuationSeconds: 150,
                participationRate: 0.8,
                expectedParticipants: 100,
                participants: 80,
              },
            },
            {
              month: 2,
              eligible: 3,
              linked: 1,
              actions: 1,
              effective: 0,
              simulated: 0,
              interventionsPlanned: 1,
              interventionsExecuted: 0,
              trainingPlanned: 0,
              trainingExecuted: 0,
              performance: {
                drills: 1,
                objectives: 0,
                averageResponseSeconds: null,
                averageEvacuationSeconds: null,
                participationRate: 0.8,
                expectedParticipants: 100,
                participants: 80,
              },
            },
          ],
        },
      });
    if (path.includes('emergency-readiness/')) {
      const empty = {
        id: 'b',
        name: 'Norte',
        editable: path.endsWith('2027'),
        plans: [],
        brigades: [],
        members: 0,
        planned: 0,
        executed: 0,
        active: 0,
        maintenance: 0,
        threats: [],
      };
      return r.fulfill({
        json: {
          items: [
            empty,
            {
              ...empty,
              id: 's',
              name: 'Centro',
              executed: 1,
              results: [
                {
                  id: 'test',
                  title: 'Evacuación',
                  date: '2027-01-02',
                  findings: 'Demora',
                  actions: 'Revisar ruta',
                  actionId: follow ? 'follow' : null,
                  responsible: follow?.responsible,
                },
              ],
              active: 2,
              inspections: [
                {
                  id: 'x',
                  name: 'Extintor',
                  event: 'event1',
                  improvements: [
                    {
                      id: 'action-demo',
                      event: 'event1',
                      title: 'Revisar extintor',
                      start: '2025-02-01',
                      due: '2025-03-01',
                      overdue: true,
                      status: 'planned',
                      responsible: 'Brigada Sur',
                    },
                  ],
                  code: 'E1',
                  status: 'active',
                  last: '2025-02-01',
                  next: '2025-08-01',
                  overdue: true,
                  result: 'critical',
                },
                { id: 'y', name: 'Camilla', status: 'active', last: null },
              ],
              plans: [
                {
                  id: 'plan',
                  site_id: 's',
                  title: 'Plan centro',
                  version: '1',
                },
              ],
              brigades: [
                { id: 'br', site_id: 's', name: 'Rescate', plan_id: 'plan' },
              ],
              members: 3,
              active: 5,
              planned: drill ? 1 : 0,
              threats: [
                {
                  id: 't',
                  ...threatReview?.data,
                  drillId: threatReview?.data.drillId,
                  title: 'Inundación',
                  origin: 'natural',
                  score: 12,
                  people: 'Personal de turno'.padEnd(500, 'x'),
                  resources: 'Inventario'.padEnd(500, 'x'),
                  processes: 'Operación'.padEnd(500, 'x'),
                  response: 'Respuesta demo'.padEnd(500, 'x'),
                  action: 'Validación'.padEnd(500, 'x'),
                  responsible: 'SST',
                  due: '2027-03-01',
                  verified: false,
                },
              ],
            },
          ],
        },
      });
    }
    if (path.endsWith('/risk-area-results/2027/pending/a'))
      return r.fulfill({
        json: {
          items: [
            {
              id: 'carry',
              risk_assessment_id: 'previous',
              task: 'Curación',
              hazard_name: 'Fluidos biológicos',
              area_name: 'Cirugía',
              position_name: 'Enfermería',
              workers_exposed: 7,
              annual_nr: '120',
              description: 'Cambiar guantes',
              status: 'implementado',
              overdue: true,
              responsible: assigned.responsible,
              due_date: assigned.due_date,
            },
            {
              id: 'other',
              task: 'Preparación',
              description: 'Inspeccionar equipos',
              status: 'pendiente',
              overdue: false,
              responsible: null,
              due_date: null,
            },
          ],
        },
      });
    if (path.includes('/epp-coverage/')) {
      const row = {
        assessment: 'link',
        task: 'Auditoría',
        site: 'Centro',
        area: 'Planta',
        position: 'Operario',
        hazard: 'Ruido',
        equipment: 'Protector auditivo',
        epp_id: 'e',
        quantity: 1,
        is_required: true,
        replacement_frequency_days: 90,
        available: 4,
        exposed: 4,
        delivered: 3,
        due: 1,
        review: 0,
        cutoff: '2026-12-26',
      };
      return r.fulfill({
        json: {
          items: path.endsWith('2027')
            ? [
                row,
                {
                  ...row,
                  assessment: 'two',
                  task: 'Trabajo auxiliar',
                  equipment: null,
                  epp_id: null,
                  available: null,
                  is_required: null,
                  due: 0,
                  delivered: 0,
                },
              ]
            : [],
        },
      });
    }
    if (path.includes('/surveillance-coverage/')) {
      const task = {
        id: 'link',
        hazard: 'Iluminación',
        site_id: 's',
        area_id: 'a',
        position_id: 'p',
        staff: 8,
        profiled: 6,
        unreviewed: 2,
        enrolled: 2,
        restricted: 1,
        task: 'Lectura',
        site: 'Sede',
        area: 'Cirugía',
        position: 'Auxiliar',
        workers_exposed: 5,
        confirmed: 4,
        examined: 3,
        programs: ['visual'],
        factors: { illumination: 0, noise: 3 },
        environmental_alerts: {
          noise: { warnings: 1, exceeded: 1, last_alert: '2027-04-13' },
        },
      };
      const items = path.endsWith('/2027')
        ? [
            task,
            {
              ...task,
              id: 'previous',
              area: 'Archivo',
              follow_up: {
                plan: {
                  status: 'executed',
                  date: '2027-01-14',
                  outcome: 'ineffective',
                },
                training: { status: 'planned', outcome: null },
              },
              environmental_alerts: {},
              area_id: 'other',
              unreviewed: 0,
              profiled: 8,
              enrolled: null,
              confirmed: 0,
              examined: 0,
              programs: [],
              factors: {},
            },
          ]
        : [
            {
              ...task,
              confirmed: null,
              examined: null,
              follow_up: {
                plan: {
                  status: 'executed',
                  date: '2026-02-01',
                  outcome: 'pending',
                },
                training: {
                  status: 'executed',
                  date: '2026-03-01',
                  outcome: 'effective',
                },
              },
              staff: null,
              profiled: null,
              unreviewed: null,
              enrolled: null,
              restricted: null,
            },
          ];
      return r.fulfill({
        json: {
          items,
          labels: { illumination: 'Iluminación', noise: 'Ruido' },
        },
      });
    }
    if (path.endsWith('/effectiveness')) {
      const c = {
        id: 'carry',
        assessment: 'previous',
        description: 'Guantes',
        status: 'implementado',
        area: 'Cirugía',
        task: 'Curación',
        initial_nr: '100',
        latest_nr: '20',
        reviewed: true,
        effective: 1,
        failed: 0,
        overdue: 0,
        total: 1,
      };
      return r.fulfill({
        json: {
          items: [
            c,
            { ...c, id: 'b', effective: 0, total: 0 },
            {
              ...c,
              id: 'c',
              assessment: 'second',
              area: 'Bodega',
              latest_nr: '120',
              effective: 0,
              failed: 1,
              overdue: 1,
            },
            {
              ...c,
              id: 'd',
              assessment: 'third',
              latest_nr: null,
              effective: 0,
              total: 0,
            },
          ],
        },
      });
    }
    if (path.includes('risk-area-results/')) {
      const empty = {
        area_id: 'b',
        area: 'Archivo',
        site: 'Centro',
        assessments: 0,
        evaluated: 0,
        residual: 0,
        reduced: 0,
        increased: 0,
        unchanged: 0,
        controls: 0,
        verified: 0,
        overdue: 0,
        waiting: 0,
      };
      return r.fulfill({
        json: {
          year: 2027,
          items: [
            empty,
            {
              ...empty,
              area_id: 'a',
              area: 'Cirugía',
              assessments: 2,
              evaluated: 1,
              residual: 1,
              increased: 1,
              overdue: 1,
              controls: 2,
            },
          ],
        },
      });
    }
    return r.fulfill({
      json: path.includes('prevention-guides')
        ? {
            items: [
              {
                id: 'abc',
                item_code: 'PREV-FIS-01',
                label: 'Ruido',
                steps:
                  'Ingeniería: Control demo\nAdministrativo: Capacitación demo',
                year: input ? 2027 : null,
                data: checkingSve
                  ? { ...input.data, programs: ['auditivo'] }
                  : input?.data,
                revision: 1,
              },
            ],
            links: [
              {
                id: 'link',
                item_id: 'abc',
                area_id: 'a',
                position_id: 'p',
                area: 'Demo',
                position: 'Cargo',
                task: 'Tarea',
              },
            ],
            editable: path.endsWith('2027'),
            options: {
              epp: [{ id: 'e', name: 'EPP demo' }],
              medical: [{ id: 'm', name: 'M' }],
              measurement: [{ id: 'noise', name: 'Ruido' }],
              programs: [
                { id: 'visual', name: 'Visual' },
                { id: 'auditivo', name: 'Conservación auditiva' },
                { id: 'psicosocial', name: 'Psicosocial' },
              ],
            },
          }
        : fixture(path),
    });
  });
  function fixture(path) {
    if (medicalTest) {
      const worker = { employee_id: 'emp', employee_name: 'Persona ejemplo' };
      const exam = {
        ...worker,
        person_kind: 'employee',
        status: 'finished',
        result_summary: 'Dato confidencial',
      };
      if (path.endsWith('/tenant/sites'))
        return { items: [{ id: 's', name: 'Sede' }] };
      if (path.endsWith('/th/positions'))
        return { items: [{ id: 'p', name: 'Cargo', status: 'active' }] };
      if (path.includes('/profesiograms?position_id=p'))
        return {
          profesiograms: [
            {
              id: 'demo',
              position_id: 'p',
              status: 'active',
              version: 3,
              effective_from: '2026-01-01',
              effective_to: '2027-12-31',
              exams: [
                {
                  id: 'exam',
                  exam_type: 'reubicacion',
                  is_required: true,
                  paraclinicals: [
                    { id: 'para', name: 'Prueba demo', is_required: true },
                  ],
                },
              ],
            },
          ],
        };
      if (path.includes('/relocations/context'))
        return {
          employee: { id: 'emp', full_name: 'Trabajador seleccionado' },
          restrictions: [],
          destination: path.includes('destination_position_id=p')
            ? { position_id: 'p', site_id: 's', area_id: 'a' }
            : null,
          compatibility: {
            blocked: false,
            reasons: [],
            risk_increase: false,
            requires_confirmation: true,
          },
        };
      if (path.includes('/relocations'))
        return {
          items: [
            {
              employee_id: 'emp',
              id: 'move',
              status: 'pending',
              restriction_snapshot: [{ id: 'r' }],
              effective_date: '2027-01-31',
              destination_position_name: 'Destino demo',
            },
            {
              id: 'applied-demo',
              employee_name: 'Trabajador seleccionado',
              employee_id: 'emp',
              status: 'applied',
              effective_date: '2026-02-01',
              restriction_snapshot: [],
              destination_position_name: 'Cargo',
            },
          ],
        };
      if (path.includes('occupational-exams'))
        return {
          items: [
            {
              ...exam,
              id: 'n',
              performed_date: '2025-03-01',
              next_exam_date: '2099-03-01',
            },
            {
              ...exam,
              id: 'old',
              performed_date: '2024-03-01',
              next_exam_date: '2025-03-01',
            },
          ],
        };
      if (path.includes('occupational-recommendations'))
        return {
          items: [
            {
              ...worker,
              id: 'r',
              exam_id: 'n',
              status: 'active',
              kind: 'restriction',
              is_permanent: true,
              end_date: '2024-01-01',
              description: 'Dato confidencial',
            },
            {
              id: 'r2',
              employee_id: 'emp2',
              employee_name: 'Persona dos',
              status: 'active',
              kind: 'recommendation',
              end_date: '2020-01-01',
            },
          ],
        };
      if (path.includes('management-records'))
        return {
          items: [
            {
              id: 'rec',
              status: 'in_progress',
              start_date: '2026-01-01',
              metadata: { ...worker, sve: true, sve_program: 'visual' },
            },
            {
              id: 'closed',
              status: 'completed',
              due_date: '2020-02-02',
              metadata: { ...worker, sve: true, sve_program: 'visual' },
            },
          ],
        };
    }
    if (absenceTest && path.includes('/indicators/return-review/'))
      return {
        workers: path.endsWith('/2026') ? 4 : 0,
        exams: 2,
        moves: 2,
        pending_moves: 1,
        open_sve: 3,
        pending_sve: 2,
      };
    if (
      absenceTest &&
      path.includes('indicators/monthly-hours') &&
      path.includes('2025')
    )
      return {
        months: [
          {
            month: '2025-01',
            scheduled_days: 20,
            common_incapacity_days: 0,
            work_incapacity_days: 0,
            classified_days: 0,
            incapacity_days: 0,
            workers: 10,
          },
          {
            month: '2025-02',
            scheduled_days: 30,
            common_incapacity_days: 3,
            work_incapacity_days: 0,
            classified_days: 3,
            incapacity_days: 3,
            workers: 10,
          },
        ],
      };
    if (absenceTest && path.includes('indicators/monthly-hours'))
      return {
        months: path.includes('2027')
          ? [
              {
                month: '2027-01',
                scheduled_days: 10,
                common_incapacity_days: 2,
                work_incapacity_days: 2,
                classified_days: 3,
                incapacity_days: 4,
                workers: 10,
              },
            ]
          : [],
      };
    if (absenceTest && path.includes('self-assessment'))
      return { assessment: { worker_count: 10 } };
    if (
      reviewTest &&
      path.includes('management-records') &&
      path.includes('mejora')
    )
      return { items: reviewAction ? [reviewAction] : [] };
    if (absenceTest && path.includes('management-records')) {
      const event = {
        id: 'el1',
        title: 'EL',
        start_date: '2027-01-04',
        status: 'completed',
        metadata: { event_type: 'EL', diagnosis: 'Reservado' },
      };
      return {
        items: [
          event,
          event,
          {
            ...event,
            id: 'old',
            start_date: '2026-10-01',
            metadata: {
              event_type: 'EL',
              closed_date: '2027-01-31',
              case_status: 'closed',
            },
          },
          { ...event, id: 'cancel', status: 'cancelled' },
        ],
      };
    }
    if (checkingSve && path.includes('management-records'))
      return { items: enrollment };
    if (
      lostResponse &&
      path.includes('management-records') &&
      path.includes('inspeccion') &&
      writes[0]?.metadata?.risk_control_id
    )
      return {
        items: [
          { ...writes[0], id: 'inspeccion-demo', evidence_path: 'demo.pdf' },
          {
            ...writes[0],
            id: 'unrelated',
            metadata: {
              ...writes[0].metadata,
              risk_assessment_id: 'other',
              findings: 'Otra valoración',
            },
          },
        ],
      };
    if (path.includes('management-records') && path.includes('mejora'))
      return {
        items: lostResponse
          ? [{ id: 'action-demo', ...writes[2], ...updated }]
          : [],
      };
    const area = {
      id: 'a',
      name: 'Demo',
      site_name: 'Sede',
      site_id: 's',
      open_alerts: 0,
    };
    const risk = {
      id: 'link',
      position_name: 'Cargo',
      position_id: 'p',
      area_id: 'a',
      area_name: 'Demo',
      task: 'Tarea',
      hazard_name: 'Ruido',
      hazard_code: 'FIS-01',
      hazard_id: 'h',
      factor: 'fisico',
      evaluation_date: '2027-01-02',
      risk_score: 4,
      control_count: 0,
      status: 'activo',
      risk_level: 'I',
    };
    if (path.includes('CAT-004'))
      return {
        items: [
          {
            id: 'abc',
            tenant_id: 'demo',
            is_active: true,
            item_code: 'PREV-FIS-01',
            label: 'Ruido',
            metadata: { base: 'FIS-01', steps: 'Ingeniería: Control demo' },
          },
        ],
      };
    if (path.includes('/management-records') && path.includes('atel')) {
      const event = {
        id: 'case',
        record_type: 'atel',
        start_date: '2027-03-02',
        metadata: {
          event_type: 'AT',
          actions: 'Acción de prueba',
          event_links: [{ key: 'risk:link', label: 'Ruido' }],
        },
      };
      return {
        items: [
          ...(atelTest
            ? [
                {
                  ...event,
                  title: 'Evento demo',
                  status: 'in_progress',
                  due_date: '2027-04-15',
                  metadata: {
                    ...event.metadata,
                    causes: 'Fuente sin aislamiento',
                    diagnosis: 'Dato reservado',
                    event_links: [
                      {
                        key: 'risk:link',
                        label: 'Ruido',
                        association: 'Confirmada',
                      },
                    ],
                  },
                },
              ]
            : [event, event]),
          { ...event, id: 'cancel', status: 'cancelled' },
          { ...event, id: 'old', start_date: '2026-09-01' },
          {
            ...event,
            id: 'other',
            metadata: {
              ...event.metadata,
              actions: 'Acción de otra tarea',
              event_links: [{ key: 'risk:other', label: 'Otro' }],
            },
          },
        ],
      };
    }
    const carry = {
      id: 'carry',
      risk_assessment_id: 'previous',
      evaluation_date: '2025-03-01',
      status: 'pendiente',
      control_type: 'ingenieria',
      description: 'Control anterior',
      due_date: '2026-12-23',
      responsible: null,
      ...assigned,
    };
    if (path.includes('/hygiene/measurements'))
      return {
        items: ['warning', 'compliant'].map((result) => ({
          id: result,
          area_id: 'a',
          area_name: 'Sala',
          factor: 'illumination',
          measured_at: '2026-02-12',
          value: 120,
          unit: 'lux',
          limit_value: null,
          result,
        })),
      };
    if (path.endsWith('/risk-assessments/previous/controls'))
      return { items: [carry] };
    if (path.includes('risk-controls'))
      return {
        items: [
          {
            id: 'ctrl',
            risk_assessment_id: 'link',
            evaluation_date: '2026-01-01',
            status: 'pendiente',
            hazard_name: 'Ruido',
            description: 'Control vinculado',
            responsible: 'SST',
          },
          carry,
        ],
      };
    if (path.includes('campaign'))
      return { inspection_round: { missions: [] } };
    return {
      alerts: { stock: [], inspections: [] },
      design: {
        plan: [
          {
            id: 'plan-control-ctrl',
            activity: 'Seguimiento demo',
            responsible: 'SST',
            months: [3],
            standards: [],
            resource: '',
            status: 'planned',
            progress: 45,
            ...(reviewTest
              ? {
                  status: 'executed',
                  execution_review: {
                    outcome: 'ineffective',
                    date: '2027-02-10',
                    note: 'Resultados por revisar',
                  },
                }
              : {}),
          },
        ],
        training: [],
        context: { scope: '', sites: [], processes: [] },
        direction: { policy: '', objectives: [] },
      },
      availableYears: [2027],
      items: path.includes('areas')
        ? [area]
        : path.includes('positions')
          ? [{ id: 'p', name: 'Cargo' }]
          : [],
      factors: { noise: { unit: 'dB' } },
      catalog: [{ id: 'e', name: 'EPP demo' }],
      positions: [{ id: 'p', name: 'Cargo', status: 'activo' }],
      matrix: [],
      hazards: [{ id: 'h', name: 'Ruido', code: 'FIS-01', factor: 'fisico' }],
      levels: [],
      history: [],
      risks: [risk],
      assessments: [
        {
          ...risk,
          evaluation_date: '2026-01-01',
          evaluations: [
            {
              year: 2027,
              revision: 1,
              at: '2027-03-02T03:00:00Z',
              controls: [],
              level: 'I',
              nr: 120,
            },
          ],
        },
        {
          ...risk,
          id: 'previous',
          task: 'Tarea anterior',
          evaluation_date: '2025-03-01',
        },
      ],
      paraclinicals: [{ id: 'm', name: 'M' }],
      profesiograms: checkingSve
        ? [
            {
              position_id: 'p',
              status: 'active',
              risks: [risk],
              exams: [{ paraclinicals: [{ id: 'm', name: 'Audiometría' }] }],
            },
          ]
        : [],
      compliance: checkingSve
        ? [
            {
              employee_id: 'sample',
              employee_name: 'Persona demo',
              document_number: '000',
              position_id: 'p',
              exam_status: 'pending',
            },
          ]
        : [],
      year: 2027,
      cycle: { status: 'active', id: 'year' },
    };
  }
  for (let i = 0; i < 7; i++) {
    console.log('MODULE', i);
    await p.goto(
      base +
        '/scripts/guide-fixture.html?module=' +
        i +
        (i === 6
          ? '&year=2026&seccion=catalogo'
          : '&year=2027&guia=abc&tab=matrix&program=visual&type=areas&paso=capacitacion'),
    );
    p.setDefaultTimeout(10000);
    const btn = (name) => p.getByRole('button', { name, exact: true }).first();
    const use = btn('Usar propuesta');
    if (i === 0) {
      await use.click();
      const vals = await p
        .locator('select')
        .evaluateAll((els) => els.map((e) => e.value));

      for (const v of ['p', 'a', 'e', 'link']) assert(vals.includes(v));
      reads.length = 0;
      await p.getByRole('link', { name: 'Cobertura y reposiciones' }).click();
      const ep = p.getByRole('region', { name: 'Cobertura de EPP' });
      await ep.getByText('75 %').waitFor();
      assert.equal(await ep.locator('tbody tr').count(), 2);
      await p.getByRole('button', { name: /Faltan entregas/ }).click();
      assert.equal(await ep.locator('tbody tr').count(), 1);
      await p.getByRole('button', { name: /Sin EPP vinculado/ }).click();
      await ep.getByText('Trabajo auxiliar').waitFor();
      assert.equal(await ep.locator('tbody tr').count(), 1);
      await p.getByRole('button', { name: /Reposición/ }).click();
      await ep.getByText('Protector auditivo').waitFor();
      assert(
        await p
          .locator('.sst-area-results')
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      await p.getByLabel('Vigencia de EPP').selectOption('2026');
      await p.getByText(/No hay exposiciones individuales/).waitFor();
      assert(
        !reads.some(
          (x) => x.includes('risk-matrix') || x.includes('epp/deliveries'),
        ),
      );
      await p.getByRole('link', { name: 'Entregas', exact: true }).click();
      assert.equal(
        await p
          .getByLabel('Año de entregas', { exact: true })
          .first()
          .inputValue(),
        '2026',
      );
    }
    if (i === 1) {
      await p.getByText(/La inscripción automática está pausada/).waitFor();
      await p
        .locator('details p')
        .filter({ hasText: 'Ruido' })
        .filter({ hasText: 'Visual' })
        .first()
        .waitFor();
      reads.length = 0;
      await p.getByRole('link', { name: 'Matriz de cobertura' }).click();
      const matrix = p.getByRole('region', { name: 'Matriz de cobertura' });
      await matrix.getByText('75 %').waitFor();
      await matrix.getByText('6 de 8').waitFor();
      await matrix.getByText('2 de 4').waitFor();
      const priority = p.getByRole('button', {
        name: /Alerta y registro SVE pendiente/,
      });
      await priority.click();
      assert.equal(await matrix.locator('tbody tr').count(), 1);
      await matrix.getByText('Pendientes · 2').waitFor();
      await matrix.getByText('1 fuera de límite · 1 en advertencia').waitFor();
      await matrix.getByText('Última alerta · 2027-04-13').waitFor();
      await priority.click();
      await p.getByRole('button', { name: /Exposición por revisar/ }).click();
      assert.equal(await matrix.locator('tbody tr').count(), 1);
      const profile = new URL(
        await matrix
          .getByRole('link', { name: 'Ver perfiles' })
          .getAttribute('href'),
        base,
      );
      assert.equal(profile.searchParams.get('position'), 'p');
      assert.equal(profile.searchParams.get('area'), 'a');
      assert.equal(profile.searchParams.get('site'), 's');
      await p.getByRole('button', { name: /Exposición por revisar/ }).click();
      assert.equal(await matrix.locator('tbody tr').count(), 2);
      await p.getByRole('button', { name: /Sin medición/ }).click();
      assert.equal(await matrix.locator('tbody tr').count(), 1);
      await matrix.getByText('Iluminación · 0').waitFor();
      assert.match(
        await matrix
          .getByRole('link', { name: 'Iluminación' })
          .getAttribute('href'),
        /revisionRiesgo=link/,
      );
      await p.getByLabel('Programa de vigilancia').selectOption('visual');
      assert.equal(await matrix.locator('tbody tr').count(), 1);
      await p.getByLabel('Año de cobertura').selectOption('2026');
      await matrix.getByText('Restringido').first().waitFor();
      const results2026 = p.getByRole('region', {
        name: 'Resultados de los planes',
      });
      await results2026.getByText('Ejecución · 100 % (2 de 2)').waitFor();
      await results2026.getByText('Eficacia · 100 % (1 de 1)').waitFor();
      await results2026.getByText('Por evaluar · 1').waitFor();
      await matrix.getByText('Ver actividad', { exact: true }).waitFor();
      assert(await priority.isDisabled());
      assert(
        await p.getByRole('button', { name: /EMO sin registro/ }).isDisabled(),
      );
      assert(
        !reads.some(
          (x) =>
            x.includes('occupational-exams') ||
            x.includes('management-records'),
        ),
      );
      assert(
        await p
          .locator('.sst-area-results')
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      profile.searchParams.set('module', '12');
      await p.goto(base + '/scripts/guide-fixture.html' + profile.search);
      const coverageLink = p.getByRole('link', {
        name: 'Peligros y cobertura SVE',
      });
      await coverageLink.waitFor();
      const filteredUrl = new URL(
        await coverageLink.getAttribute('href'),
        base,
      );
      assert.equal(filteredUrl.searchParams.get('position'), 'p');
      assert.equal(filteredUrl.searchParams.get('year'), '2027');
      filteredUrl.searchParams.set('module', '1');
      await p.goto(base + '/scripts/guide-fixture.html' + filteredUrl.search);
      await matrix.getByText('6 de 8').waitFor();
      assert.equal(await matrix.locator('tbody tr').count(), 1);
      await btn('Quitar filtros del perfil').click();
      await matrix.locator('tbody tr').nth(1).waitFor();
      assert.equal(await matrix.locator('tbody tr').count(), 2);
      checkingSve = true;
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=1&program=auditivo&year=2027',
      );
      const suggest = p
        .locator('article')
        .filter({ hasText: 'Persona demo' })
        .filter({ hasText: 'Audiometría' });
      await suggest.getByText(/Tablero maestro · Ruido/).waitFor();
      assert.equal(await suggest.count(), 1);
      assert.equal(enrollment.length, 0);
      p.once('dialog', (d) => d.dismiss());
      await btn('Incluir en el programa').click();
      assert.equal(enrollment.length, 0);
      p.once('dialog', (d) => d.accept());
      await btn('Incluir en el programa').click();
      await p.getByText(/Revisar candidatos · 0/).waitFor();
      assert.equal(enrollment.length, 1);
      assert.equal(enrollment[0].metadata.sve_program, 'auditivo');
      assert.equal(enrollment[0].metadata.sve_year, 2027);
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=1&program=auditivo&year=2026',
      );
      await p.getByText(/La vigencia 2026 está en consulta/).waitFor();
      await p.getByText(/Revisar candidatos · 1 · 2026/).waitFor();
      assert.equal(await btn('Incluir en el programa').count(), 0);
      assert.equal(enrollment.length, 1);
      checkingSve = false;
    }
    if (i === 2) {
      await btn('Crear profesiograma').click();
      await use.click();
      assert(await p.getByLabel('M', { exact: true }).first().isChecked());
    }
    if (i === 3) {
      await p.getByText('Vinculada al peligro').first().waitFor();
      await btn('Inspeccionar').click();
      await p.getByText('Punto demo', { exact: true }).first().waitFor();
      assert.equal(await p.getByLabel('Fecha de inspección').inputValue(), '');
    }
    if (i === 4) {
      await btn('Solo alertas (1)').click();
      await btn('Revisar GTC 45').click();
      await p.getByLabel('Tarea GTC 45').selectOption('link');
      await p.getByLabel('Control asociado').selectOption('ctrl');
      assert.match(
        await p.getByText('Abrir valoración GTC 45').getAttribute('href'),
        /revisionRiesgo=link/,
      );
      await p
        .getByLabel('Acción de mejora', { exact: true })
        .fill('Revisar iluminación');
      await p.getByLabel('Responsable', { exact: true }).fill('SST');
      await p.getByLabel('Fecha límite').fill('2026-03-01');
      await btn('Crear acción de mejora').click();
      await p.getByText('Ver acción de mejora').waitFor();
      assert.equal(writes.at(-1).metadata.measurement_id, 'warning');
      assert.equal(writes.pop().metadata.risk_control_id, 'ctrl');
      await btn('Cerrar revisión').click();
      await btn('Nueva medición').click();
      await use.click();
      assert.equal(await p.getByLabel('Fecha de medición').inputValue(), '');
      assert.equal(await p.locator('form select').first().inputValue(), 'a');
    }
    if (i === 5) {
      const d = p
        .locator('details')
        .filter({ hasText: 'Importar de la ficha' });
      await d.getByText('Tema demo', { exact: false }).first().waitFor();
      await d.getByRole('button', { name: '+ Agregar' }).click();
      await d.getByText('Agregado').waitFor();
    }
    if (i === 6) {
      await btn('Prevención por peligro').click();
      const dialog = p.locator('dialog.risk-guide');
      await dialog.getByText(/Vigencia de consulta/).waitFor();
      assert.equal(
        await dialog.locator('.guide-import button.primary').count(),
        0,
      );
      await dialog.locator('select').first().selectOption('2027');
      await btn('Valorar otra tarea en GTC 45').click();
      await btn('Guardar evaluación').waitFor();
      assert.equal(new URL(p.url()).searchParams.get('year'), '2027');
      const date = p
        .locator('label')
        .filter({ hasText: 'Fecha de evaluación' })
        .locator('input')
        .last();
      assert.equal(await date.inputValue(), '');
      assert.equal(await date.getAttribute('min'), '2027-01-01');
      assert.equal(await date.getAttribute('max'), '2027-12-31');
      assert(
        (
          await p
            .locator('textarea')
            .evaluateAll((els) => els.map((el) => el.value))
        ).some((value) => value.includes('Ingeniería: Control demo')),
      );
    }
    if (i === 6) {
      await p.goto(
        base + '/scripts/guide-fixture.html?module=6&seccion=gtc45&year=2027',
      );
      await btn('Trazabilidad').click();
      const trace = p.locator('dialog.risk-trace');
      await trace.getByText(/Seguimiento demo.*45 %/).waitFor();
      await trace.getByText('Control vinculado').waitFor();
      await trace.getByText('2027-03-02 · AT').waitFor();
      assert.equal(await trace.locator('.rt-line').count(), 2);
      assert(await trace.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
      const url = new URL(
        await trace.getByRole('link').getAttribute('href'),
        base,
      );
      assert.equal(url.searchParams.get('valoracion'), 'link');
      url.searchParams.set('module', '5');
      await p.goto(base + '/scripts/guide-fixture.html' + url.search);
      const picker = p
        .locator('details')
        .filter({ hasText: 'Importar de la valoración seleccionada' });
      await picker
        .getByText(/Acción de prueba/)
        .first()
        .waitFor();
      assert.equal(await picker.getByText(/Acción de otra tarea/).count(), 0);
      assert.equal(await picker.getByText(/Acción de prueba/).count(), 1);
    }
    if (i === 6) {
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=6&seccion=seguimiento&year=2027',
      );
      const gaps = p.locator('button[data-kind=surveillance]');
      await gaps.locator('strong').getByText('2', { exact: true }).waitFor();
      await gaps.click();
      const coverageRow = p
        .getByRole('row')
        .filter({ hasText: 'Sin EMO registrado · 1' });
      await coverageRow.getByText(/Sin registro SVE · 2/).waitFor();
      const exactTask = new URL(
        await coverageRow
          .getByText('Ver cobertura de esta tarea')
          .getAttribute('href'),
        base,
      );
      assert.equal(exactTask.searchParams.get('valoracion'), 'link');
      assert.equal(exactTask.searchParams.get('year'), '2027');
      exactTask.searchParams.set('module', '1');
      await p.goto(base + '/scripts/guide-fixture.html' + exactTask.search);
      const coverageTable = p.getByRole('region', {
        name: 'Matriz de cobertura',
      });
      await coverageTable.getByText('6 de 8').waitFor();
      assert.equal(await coverageTable.locator('tbody tr').count(), 1);
      assert.match(
        await coverageTable
          .getByText('Seguimiento EMO del programa')
          .getAttribute('href'),
        /vista=seguimiento.*program=visual/,
      );
      const proposals = await Promise.all(
        ['Proponer actividad', 'Proponer capacitación'].map((name) =>
          coverageTable.getByRole('link', { name }).getAttribute('href'),
        ),
      );
      await btn('Ver todas las tareas').click();
      await coverageTable.locator('tbody tr').nth(1).waitFor();
      const summarySVE = p.getByRole('region', {
        name: 'Resultados de los planes',
      });
      await summarySVE.getByText('Ejecución · 50 % (1 de 2)').waitFor();
      await summarySVE.getByText('Eficacia · 0 % (0 de 1)').waitFor();
      await p.getByRole('button', { name: /Revisar eficacia/ }).click();
      await coverageTable
        .getByText('Ejecutada · 2027-01-14 · No eficaz')
        .waitFor();
      assert.equal(await coverageTable.locator('tbody tr').count(), 1);
      await coverageTable.getByText('Ver capacitación').waitFor();
      for (const [i, href] of proposals.entries()) {
        const url = new URL(href, base);
        assert.equal(url.searchParams.get('brechaSVE'), 'link');
        assert.equal(url.searchParams.get('paso'), i ? 'capacitacion' : 'plan');
        await p.goto(
          base + '/scripts/guide-fixture.html?module=5&' + url.search.slice(1),
        );
        const draft = p.getByRole('region', {
          name: 'Propuesta de vigilancia',
        });
        const field = draft.getByLabel(
          i ? 'Tema propuesto' : 'Actividad propuesta',
        );
        assert.match(
          await field.inputValue(),
          i ? /Reconocimiento del peligro/ : /verificar cobertura EMO/,
        );
        const add = draft.getByText('Agregar propuesta al borrador');
        assert(await add.isDisabled());
        await field.fill('Propuesta demo SVE');
        await draft.getByLabel('Mes propuesto').selectOption('4');
        await add.click();
        await draft.getByText(/Ya incluida en la fila/).waitFor();
        assert.equal(await add.count(), 0);
        assert.equal(
          await p.locator('input[value="Propuesta demo SVE"]').count(),
          1,
        );
      }
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=6&seccion=seguimiento&year=2027',
      );
      const reviewEvents = p.locator('button[data-kind=eventReview]');
      await reviewEvents
        .locator('strong')
        .getByText('1', { exact: true })
        .waitFor();
      await reviewEvents.click();
      assert.equal(
        await p.getByRole('row').filter({ hasText: 'Tarea anterior' }).count(),
        0,
      );
      await p
        .getByRole('row')
        .filter({ hasText: 'Revisar por eventos · 1' })
        .getByRole('button', { name: /Historial/ })
        .click();
      const eventSummary = p.getByRole('region', {
        name: 'Eventos y valoración anual',
      });
      await eventSummary
        .getByText(/Última valoración registrada · 2027-03-01/)
        .waitFor();
      await eventSummary.getByText('Posteriores · 1 · Mismo día · 0').waitFor();
      await eventSummary
        .getByText('Para revisar · AT 1 · EL 0 · Incidentes 0')
        .waitFor();
      await p.keyboard.press('Escape');
      const expired = p.locator('button[data-kind=overdue]');
      await expired.locator('strong').getByText('1', { exact: true }).waitFor();
      await expired.click();
      const previous = p.getByRole('row').filter({ hasText: 'Tarea anterior' });
      await previous
        .getByRole('button', { name: 'Controles', exact: true })
        .click();
      await btn('Editar asignación').click();
      await p
        .getByLabel('Responsable del control', { exact: true })
        .fill('Área técnica');
      await p
        .getByLabel('Fecha de vencimiento', { exact: true })
        .fill('2027-01-02');
      await btn('Guardar asignación').click();
      await p.getByText('Asignación guardada.').waitFor();
      assert.deepEqual(assigned, {
        responsible: 'Área técnica',
        due_date: '2027-01-02',
      });
      await p.waitForFunction(
        () =>
          document.querySelector('button[data-kind=soon] strong')
            ?.textContent === '1',
      );
      assert.equal(await expired.locator('strong').textContent(), '0');
      await btn('Adjuntar PDF').click();
      const file = p.getByLabel(/Evidencia del control/);
      await file.setInputFiles({
        name: 'vacio.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.alloc(0),
      });
      await btn('Guardar evidencia').click();
      await p.getByText(/entre 1 byte y 10 MB/).waitFor();
      assert.equal(uploaded, false);
      await file.setInputFiles({
        name: 'texto.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('Texto sin formato'),
      });
      await btn('Guardar evidencia').click();
      await p.getByText(/No se reconoce el encabezado PDF/).waitFor();
      assert.equal(uploads, 0);
      await file.setInputFiles({
        name: 'control.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4'),
      });
      await btn('Guardar evidencia').click();
      await btn('Usar la versión actual').waitFor();
      assert(await btn('Reintentar vinculación').isDisabled());
      await btn('Usar la versión actual').click();
      await btn('Reintentar vinculación').click();
      await p.getByText('Error temporal').waitFor();
      await btn('Reintentar vinculación').click();
      await btn('Ver evidencia PDF').waitFor();
      assert.equal(uploads, 1);
      assert.equal(attempts, 3);
      assert.equal(uploaded, true);
      assert.equal(assigned.evidence_path, proof);
      assert.equal(assigned.expected_evidence_path, null);
      assert.equal(assigned.status, 'implementado');
      const status = p.getByLabel('Estado del control Control anterior');
      p.once('dialog', (d) => d.dismiss());
      await status.selectOption('verificado');
      assert.equal(assigned.status, 'implementado');
      p.once('dialog', (d) => d.accept());
      await status.selectOption('verificado');
      await p
        .getByText(/Verificación · 26/)
        .first()
        .waitFor();
      assert.equal(assigned.expected_evidence_path, proof);
      const popupPromise = p.waitForEvent('popup');
      await p
        .context()
        .route(base + '/mock-download', (r) =>
          r.fulfill({ body: 'PDF de prueba' }),
        );
      await btn('Ver evidencia PDF').click();
      const popup = await popupPromise;
      await popup.waitForURL(base + '/mock-download');
      assert.deepEqual(download, { bucket: 'sst-evidence', path: proof });
      await popup.close();
      assert.equal(assigned.expected_status, 'implementado');
      assert.equal(assigned.status, 'verificado');
      reads.length = 0;
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=6&seccion=seguimiento&year=2027&vista=areas',
      );
      const results = p.locator('.sst-area-results');
      await results.getByText('50 %').waitFor();
      assert.equal(
        reads.filter((x) => x.includes('risk-area-results/2027')).length,
        1,
      );
      assert(
        !reads.some(
          (x) => x.includes('risk-matrix') || x.includes('risk-controls'),
        ),
      );
      assert.equal(await results.locator('tbody tr').count(), 2);
      await results.getByRole('button', { name: /Vencidos/ }).click();
      assert.equal(await results.locator('tbody tr').count(), 1);
      assert.match(
        await results.getByText('Cirugía').getAttribute('href'),
        /gtc45&area=a&anteriores=1&year=2027/,
      );
      assert(
        await results.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      assert(!reads.some((x) => x.includes('/pending/')));
      await results
        .getByRole('button', { name: 'Pendientes', exact: true })
        .click();
      const detail = results.getByRole('region', {
        name: 'Pendientes de Cirugía',
      });
      await detail.getByText('Cambiar guantes').waitFor();
      await detail.getByLabel('Filtrar pendientes').selectOption('missing');
      await detail.getByText('Inspeccionar equipos').waitFor();
      await detail.getByLabel('Filtrar pendientes').selectOption('late');
      assert.equal(await detail.locator('article').count(), 1);
      await detail.getByRole('button', { name: 'Editar asignación' }).click();
      await detail
        .getByLabel('Responsable del control')
        .fill('Equipo quirúrgico');
      await detail.getByLabel('Fecha de vencimiento').fill('2026-01-07');
      await detail.getByRole('button', { name: 'Guardar asignación' }).click();
      await detail.getByText(/Equipo quirúrgico · 07/).waitFor();
      assert.equal(assigned.responsible, 'Equipo quirúrgico');
      const inspectionUrl = new URL(
        await detail
          .getByRole('link', { name: 'Inspeccionar control' })
          .getAttribute('href'),
        base,
      );
      const trainingUrl = new URL(
        await detail
          .getByRole('link', { name: 'Ver en el plan de capacitación' })
          .getAttribute('href'),
        base,
      );
      const planUrl = new URL(
        await detail
          .getByRole('link', { name: 'Ver en el plan anual' })
          .getAttribute('href'),
        base,
      );
      assert.equal(planUrl.searchParams.get('control'), 'carry');
      assert.equal(planUrl.searchParams.get('year'), '2027');
      assert.equal(planUrl.searchParams.get('paso'), 'plan');
      await detail.getByRole('button', { name: 'Cerrar detalle' }).click();
      await results.getByRole('searchbox').fill('archivo');
      await results.getByText(/Sin coincidencias/).waitFor();
      reads.length = 0;
      planUrl.searchParams.set('module', '5');
      const openPlan = () =>
        p.goto(base + '/scripts/guide-fixture.html' + planUrl.search);
      await openPlan();
      const panel = p.getByRole('region', { name: 'Control seleccionado' });
      await panel.getByText('Cambiar guantes').waitFor();
      await panel.getByText(/Elige el mes/).waitFor();
      assert(
        !reads.some(
          (x) => x.includes('risk-controls') || x.includes('prevention-guides'),
        ),
      );
      await panel
        .getByRole('button', { name: 'Agregar al borrador del plan' })
        .click();
      await panel.getByText(/Ya incluido · Cambiar guantes/).waitFor();
      assert.equal(
        await panel
          .getByRole('button', { name: 'Agregar al borrador del plan' })
          .count(),
        0,
      );
      planUrl.searchParams.set('control', 'ctrl');
      await openPlan();
      await panel.getByText(/Seguimiento demo · 45%/).waitFor();
      planUrl.searchParams.set('control', 'retirado');
      await openPlan();
      await panel.getByText(/ya no está pendiente/).waitFor();
      trainingUrl.searchParams.set('module', '5');
      assert.equal(trainingUrl.searchParams.get('paso'), 'capacitacion');
      reads.length = 0;
      await p.goto(base + '/scripts/guide-fixture.html' + trainingUrl.search);
      await panel
        .getByText(/Expuestos: 7 · Cirugía · Enfermería · NR 2027 · 120/)
        .waitFor();
      const addTraining = panel.getByRole('button', {
        name: 'Agregar capacitación al borrador',
      });
      await addTraining.click();
      await panel
        .getByText(/Ya incluido · Fluidos biológicos · Cambiar guantes/)
        .waitFor();
      assert.equal(await addTraining.count(), 0);
      const values = await p
        .locator('input,textarea')
        .evaluateAll((nodes) => nodes.map((n) => n.value));
      assert(values.includes('Expuestos: 7 · Cirugía · Enfermería'));
      assert(values.includes('Equipo quirúrgico'));
      assert(
        !reads.some(
          (x) => x.includes('risk-controls') || x.includes('prevention-guides'),
        ),
      );
      for (const lost of [false, true]) {
        lostResponse = lost;
        writes.length = 0;
        inspectionUrl.searchParams.set('module', '3');
        await p.goto(
          base + '/scripts/guide-fixture.html' + inspectionUrl.search,
        );
        await btn('Inspeccionar').click();
        await p.getByLabel('Fecha de inspección').fill('2027-01-08');
        await p.getByText('Punto demo', { exact: true }).first().waitFor();
        for (const button of await p
          .getByRole('button', { name: 'Conforme', exact: true })
          .all())
          await button.click();
        await p
          .getByRole('group', { name: 'Verificar · Cambiar guantes' })
          .getByRole('button', { name: 'Hallazgo' })
          .click();
        await p.getByLabel('Hallazgos', { exact: true }).fill('Faltan guantes');
        await p
          .getByLabel('Acción correctiva', { exact: true })
          .fill('Reponer inventario');
        assert.equal(
          await p.getByLabel('Responsable de la acción').inputValue(),
          'Equipo quirúrgico',
        );
        await p.getByLabel('Cuenta para avisos SST').selectOption('user-demo');
        await btn('Guardar inspección').click();
        await btn('Reintentar paso pendiente').click();
        await p.getByText(/La acción correctiva quedó registrada/).waitFor();
        assert.equal(writes[2].responsible_user_id, 'user-demo');
        assert.deepEqual(
          writes.map((w) => w.record_type),
          lost
            ? ['inspeccion', 'area', 'mejora']
            : ['inspeccion', 'area', 'mejora', 'mejora'],
        );
        assert.equal(writes[0].metadata.risk_control_id, 'carry');
        assert.equal(writes.at(-1).metadata.risk_assessment_id, 'previous');
        assert.equal(
          writes.at(-1).metadata.inspection_record_id,
          'inspeccion-demo',
        );
      }
      const actionPlan = new URL(
        await p
          .getByRole('link', { name: 'Programar corrección en el plan anual' })
          .getAttribute('href'),
        base,
      );
      assert.equal(
        actionPlan.searchParams.get('accionInspeccion'),
        'action-demo',
      );
      assert.equal(actionPlan.searchParams.get('year'), '2027');
      actionPlan.searchParams.set('module', '5');
      await p.goto(base + '/scripts/guide-fixture.html' + actionPlan.search);
      const correction = p.getByRole('region', {
        name: 'Hallazgo seleccionado',
      });
      await correction
        .getByText(/Reponer inventario/)
        .first()
        .waitFor();
      assert.match(
        await correction
          .getByRole('link', { name: 'Revisar control en GTC 45' })
          .getAttribute('href'),
        /controlMejora=carry/,
      );
      await btn('Agregar corrección al borrador').click();
      await correction.getByText(/Ya incluida/).waitFor();
      assert.equal(await btn('Agregar corrección al borrador').count(), 0);
      const linkedActivity = p
        .getByRole('link', { name: 'Ver hallazgo de inspección' })
        .first();
      await linkedActivity.waitFor();
      assert.match(
        await linkedActivity.getAttribute('href'),
        /accionInspeccion=action-demo/,
      );
      const correctionUrl = new URL(
        await correction
          .getByRole('link', { name: 'Ver acción correctiva' })
          .getAttribute('href'),
        base,
      );
      correctionUrl.searchParams.set('module', '7');
      await p.goto(base + '/scripts/guide-fixture.html' + correctionUrl.search);
      await p.getByText(/Acción seleccionada desde Inspecciones/).waitFor();
      await p
        .getByRole('link', { name: 'Programar corrección en el plan anual' })
        .waitFor();
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=7&year=2027&accionEquipo=action-demo',
      );
      await p.getByText(/Acción seleccionada desde Emergencias/).waitFor();
      await btn('Ver todo el plan').click();
      await btn('Seguimiento').click();
      const edit = p.locator('.full-screen-view');
      await edit
        .getByLabel('Cuenta responsable para avisos')
        .selectOption('user-demo');
      await edit
        .getByRole('combobox', { name: 'Estado' })
        .selectOption('verified');
      await btn('Actualizar acción').click();
      await p.getByText(/Para verificar el cierre/).waitFor();
      assert(!updated);
      await edit
        .getByRole('combobox', { name: 'Eficacia' })
        .selectOption('Eficaz');
      await btn('Actualizar acción').click();
      await p.getByText(/Describe cómo comprobaste/).waitFor();
      await edit
        .getByLabel('Seguimiento y verificación de eficacia')
        .fill('Verificación en campo');
      await btn('Actualizar acción').click();
      await p.getByText(/Acción actualizada con su seguimiento/).waitFor();
      assert.equal(updated.metadata.inspection_record_id, 'inspeccion-demo');
      assert.equal(updated.metadata.risk_control_id, 'carry');
      assert.equal(updated.metadata.source, 'area_inspection');
      assert.equal(updated.metadata.responsible, 'Equipo quirúrgico');
      assert.equal(
        { ...writes[2], ...updated }.responsible_user_id,
        'user-demo',
      );
      const riskUrl = new URL(
        await p
          .getByRole('link', { name: 'Revisar riesgo en GTC 45' })
          .getAttribute('href'),
        base,
      );
      assert.equal(riskUrl.searchParams.get('revisionRiesgo'), 'previous');
      riskUrl.searchParams.set('module', '6');
      await p.goto(base + '/scripts/guide-fixture.html' + riskUrl.search);
      const linkedRow = p
        .getByRole('row')
        .filter({ hasText: 'Tarea anterior' });
      await linkedRow.getByRole('button', { name: /Historial/ }).click();
      await p.getByText(/Control de la acción · Control anterior/).waitFor();
      await p
        .getByText('Inspecciones y acciones correctivas', { exact: true })
        .click();
      const trace = p.getByRole('region', {
        name: 'Seguimiento de inspecciones',
      });
      await trace.getByText('Faltan guantes', { exact: true }).waitFor();
      await trace.getByText('Ver evidencia de inspección').waitFor();
      for (const type of ['inspeccion', 'mejora']) {
        assert.ok(
          reads.some(
            (url) =>
              url.includes('management-records') &&
              url.includes('risk_assessment_id=previous') &&
              url.includes('record_type=' + type),
          ),
        );
      }
      await trace.getByText('Verificación en campo', { exact: true }).waitFor();
      await trace.getByText('Eficacia · Eficaz').waitFor();
      assert.equal(await trace.getByText('Otra valoración').count(), 0);
      assert.equal(await trace.getByText('Revisar en plan anual').count(), 0);
      assert.match(
        await trace.getByText('Ver acción correctiva').getAttribute('href'),
        /accionInspeccion=action-demo/,
      );
      await p.keyboard.press('Escape');
      await btn('Ver toda la matriz').click();
      reads.length = 0;
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=6&seccion=seguimiento&year=2027&vista=eficacia',
      );
      const dashboard = p.locator('.sst-area-results');
      await dashboard.getByText('1 de 2 comparables').waitFor();
      assert.equal(await dashboard.getByText('50 %').count(), 2);
      await dashboard
        .getByRole('button', { name: /Requieren revisión/ })
        .click();
      assert.equal(await dashboard.locator('tbody tr').count(), 1);
      await dashboard.getByText('Bodega').waitFor();
      await dashboard
        .getByRole('button', { name: /Todos los controles/ })
        .click();
      await dashboard.getByRole('searchbox').fill('cirugia');
      assert.equal(await dashboard.locator('tbody tr').count(), 3);
      await dashboard.getByText('1 de 1 comparables').waitFor();
      assert(
        await dashboard.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      assert(
        !reads.some(
          (x) => x.includes('risk-matrix') || x.includes('management-records'),
        ),
      );
      assert.match(
        await dashboard
          .getByRole('link', { name: 'Guantes' })
          .first()
          .getAttribute('href'),
        /revisionRiesgo=previous&controlMejora=carry/,
      );
      reads.length = 0;
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=8&seccion=readiness&year=2027',
      );
      const readiness = p.getByRole('region', {
        name: 'Matriz de emergencias',
      });
      await readiness.getByText('Centro').waitFor();
      await readiness.getByText('0 de 1 (0 %)').waitFor();
      const vulnerability = p.getByRole('region', {
        name: 'Vulnerabilidad de Centro',
      });
      await vulnerability
        .getByText('Sin valorar', { exact: true })
        .first()
        .waitFor();
      await p
        .getByRole('button', { name: /Amenazas sin simulacro vinculado/ })
        .click();
      assert.equal(await readiness.locator('tbody tr').count(), 1);
      await p
        .getByRole('button', { name: /Amenazas sin simulacro vinculado/ })
        .click();
      await p.getByText('Resultados de simulacros · 2027 (1)').click();
      await p.getByText('Preparar acción de mejora').click();
      await p
        .getByLabel('Cuenta para avisos SST')
        .filter({ visible: true })
        .first()
        .selectOption('user-demo');
      await p.getByLabel('Responsable del seguimiento').fill('Equipo SST');
      await p.getByLabel('Fecha límite de mejora').fill('2027-02-03');
      await btn('Crear acción en el plan').click();
      await p.getByText('Ver acción del simulacro').waitFor();
      assert.equal(follow.notify_user_id, 'user-demo');
      assert.equal(follow.action, 'Revisar ruta');
      assert.equal(follow.site, 's');
      await p.getByText('1 de 1 · 100 %').waitFor();
      const overdue = p.getByRole('button', { name: /Inspecciones vencidas/ });
      await overdue.click();
      assert.equal(await readiness.locator('tbody tr').count(), 1);
      await p.getByText('Inspecciones de equipos (2)').click();
      await p.getByText('Revisión vencida · 2025-08-01').waitFor();
      await p.getByText(/Sin inspección registrada/).waitFor();
      await p.getByText(/Brigada Sur/).waitFor();
      assert.match(
        await p
          .getByRole('link', { name: 'Ver seguimiento' })
          .getAttribute('href'),
        /accionEquipo=action-demo/,
      );
      await overdue.click();
      await p.getByRole('button', { name: /Sin brigadistas/ }).click();
      assert.equal(await readiness.locator('tbody tr').count(), 1);
      await readiness.getByText('Norte').waitFor();
      await p.getByRole('button', { name: /Sin brigadistas/ }).click();
      testingThreat = true;
      await p.goto(
        base + '/scripts/guide-fixture.html?module=8&seccion=threat&year=2027',
      );
      await btn('Registrar revisión').click();
      const threatForm = p.locator('#annual-threat-entry');
      const ref = threatForm.locator('[name=drillId]');
      await ref.selectOption('test');
      await threatForm.locator('[name=site]').selectOption('n');
      assert.equal(await ref.inputValue(), '');
      assert.equal(await ref.locator('option').count(), 1);
      await threatForm.locator('[name=site]').selectOption('s');
      await ref.selectOption('test');
      for (const [key, value] of [
        ['people', 'Media'],
        ['resources', 'Alta'],
        ['processes', 'Baja'],
      ]) {
        await threatForm.locator('[name=' + key + 'Level]').selectOption(value);
        await threatForm
          .locator('[name=' + key + 'Measure]')
          .fill(('Medida demo ' + key).padEnd(496, 'x') + ' FIN');
      }
      await threatForm
        .locator('[name=reason]')
        .fill('Escenario practicado en la sede');
      await threatForm
        .getByRole('button', { name: 'Guardar', exact: true })
        .click();
      await p.getByText('Revisión guardada.').waitFor();
      assert.equal(threatReview.data.drillId, 'test');
      assert.equal(threatReview.data.verified, false);
      testingThreat = false;
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=8&seccion=readiness&year=2027',
      );
      await readiness.getByText('1 de 1 (100 %)').waitFor();
      await vulnerability
        .locator('tbody td')
        .first()
        .getByText('Alta')
        .waitFor();
      await vulnerability.getByText(/Medida demo resources/).waitFor();
      const preventionLinks = await Promise.all(
        ['Proponer intervención', 'Preparar capacitación'].map((label) =>
          vulnerability.getByRole('link', { name: label }).getAttribute('href'),
        ),
      );
      await p.getByRole('button', { name: /Vulnerabilidad alta/ }).click();
      assert.equal(await readiness.locator('tbody tr').count(), 1);
      await p.getByRole('button', { name: /Vulnerabilidad alta/ }).click();
      await p.getByText('Inundación', { exact: true }).click();
      await p
        .getByText('Simulacro de referencia · Evacuación · 2027-01-02')
        .waitFor();
      await btn('Programar simulacro').click();
      await p.locator('input[value="Simulacro · Inundación"]').waitFor();
      assert.equal(
        await p.getByLabel('Título', { exact: true }).inputValue(),
        'Simulacro · Inundación',
      );
      assert.match(
        await p.getByLabel('Escenario').inputValue(),
        /Respuesta demo[\s\S]*Medida demo processesx+ FIN[\s\S]*Resumen abreviado/,
      );
      await p
        .getByRole('combobox', { name: 'Plan asociado' })
        .selectOption('plan');
      await p
        .getByRole('combobox', { name: 'Brigada participante' })
        .selectOption('br');
      await p.getByLabel('Fecha programada').fill('2027-02-12');
      await btn('Guardar registro').click();
      await p.getByText(/Simulacro programado en Centro/).waitFor();
      assert.equal(drill.site_id, 's');
      assert.equal(drill.plan_id, 'plan');
      assert.equal(drill.brigade_id, 'br');
      assert.equal(drill.status, 'planned');
      await p.getByLabel('Año de emergencias').selectOption('2026');
      await readiness.getByText('Centro').waitFor();
      await p.getByText('Inundación', { exact: true }).waitFor();
      assert.equal(await btn('Programar simulacro').count(), 0);
      assert.equal(
        await vulnerability.getByText('Proponer intervención').count(),
        0,
      );
      assert(!reads.some((x) => x.includes('/employees')));
      for (const [i, href] of preventionLinks.entries()) {
        const dest = new URL(href, base);
        assert.equal(dest.searchParams.get('year'), '2027');
        assert.equal(dest.searchParams.get('dimension'), 'resources');
        await p.goto(
          base + '/scripts/guide-fixture.html?module=5&' + dest.search.slice(1),
        );
        const proposal = p.getByRole('region', {
          name: 'Intervención de emergencia',
        });
        await proposal
          .getByText('Centro · Inundación · Recursos', { exact: true })
          .waitFor();
        assert.equal(
          await proposal.getByLabel('Mes propuesto').inputValue(),
          '3',
        );
        assert.match(
          await proposal
            .getByLabel(i ? 'Población convocada' : 'Recursos necesarios')
            .inputValue(),
          i ? /Rescate/ : /Medida demo resources/,
        );
        await proposal
          .getByLabel(i ? 'Tema propuesto' : 'Actividad propuesta')
          .fill('Intervención demo');
        await proposal.getByText('Agregar intervención al borrador').click();
        await proposal.getByText(/Ya incluida en la fila/).waitFor();
        assert.equal(
          await p.locator('input[value="Intervención demo"]').count(),
          1,
        );
        assert.equal(
          await proposal.getByText('Agregar intervención al borrador').count(),
          0,
        );
      }
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=5&year=2027&paso=plan&amenaza=t&dimension=people',
      );
      await p.getByText(/La amenaza no tiene una valoración alta/).waitFor();
      assert.equal(
        await p.getByText('Agregar intervención al borrador').count(),
        0,
      );
      await p.goto(base + '/scripts/guide-fixture.html?module=9');
      await p.getByText(/75\s*% · 3 de 4/).waitFor();
      await p.getByText(/50\s*% · 2 de 4/).waitFor();
      await p.getByText(/^0\s*% · 0 de 1/).waitFor();
      await p
        .locator('[data-indicator="brigades"]')
        .getByText(/25\s*% · 1 de 4/)
        .waitFor();
      await p
        .locator('[data-indicator="simulated"]')
        .getByText(/25\s*% · 1 de 4/)
        .waitFor();
      await p
        .locator('[data-indicator="training"]')
        .getByText(/100\s*% · 1 de 1/)
        .waitFor();
      await p
        .locator('[data-indicator="performance"]')
        .getByText(/Participación · 80 de 100 · 80 %/)
        .waitFor();
      assert.equal(await p.locator('table td').count(), 39);
      assert.equal(
        reads.filter((x) => x.includes('emergency-indicators/2027')).length,
        1,
      );
      await p.goto(base + '/scripts/guide-fixture.html?module=10');
      await p.getByText(/Reuniones realizadas · 1 de 2/).waitFor();
      await p.getByText(/Matriz anual de COPASST/).click();
      assert.equal(await p.locator('tbody tr').count(), 13);
      await btn('Pantalla completa').click();
      await btn('Salir de pantalla completa').click();
      await p.getByText('Seguimiento por reunión').click();
      await p.getByText(/2027-01-05 · Con acta/).click();
      await p.getByLabel('Compromiso general').fill('Revisar señalización');
      await p
        .getByLabel('Cuenta para avisos SST')
        .filter({ visible: true })
        .first()
        .selectOption('user-demo');
      await p.getByLabel('Área o cargo responsable').fill('Mantenimiento');
      await p.getByLabel('Fecha de compromiso').fill('2027-01-22');
      await btn('Vincular al plan').click();
      await p.getByRole('link', { name: 'Compromiso 1' }).waitFor();
      assert.equal(task.notify_user_id, 'user-demo');
      assert.equal(task.meeting, 'm1');
      await p.getByLabel('Vigencia del seguimiento').selectOption('2026');
      await p.getByText('Comités · 2026').waitFor();
      assert.equal(await btn('Vincular al plan').count(), 0);
      atelTest = true;
      await p.goto(
        base + '/scripts/guide-fixture.html?module=11&eventoAtel=case',
      );
      await p.getByText(/Fuente sin aislamiento/).waitFor();
      await p
        .getByText(/Control vinculado/)
        .first()
        .waitFor();
      await p
        .getByText(/Confirmada/)
        .first()
        .waitFor();
      const urlOf = async (name) =>
        new URL(
          await p.getByRole('link', { name, exact: true }).getAttribute('href'),
          base,
        );
      assert.equal(
        (await urlOf('Revisar valoración GTC 45')).searchParams.get(
          'revisionRiesgo',
        ),
        'link',
      );
      const work = await urlOf('Programar acción preventiva');
      const training = await urlOf('Preparar capacitación');
      for (const [target, field, add] of [
        [work, 'Actividad preventiva', 'Agregar acción al borrador'],
        [training, 'Tema preventivo', 'Agregar tema al borrador'],
      ]) {
        target.searchParams.set('module', '5');
        await p.goto(base + '/scripts/guide-fixture.html' + target.search);
        const region = p.getByRole('region', {
          name: 'Prevención desde investigación',
        });
        assert.equal(
          await region.getByLabel(field).inputValue(),
          'Acción de prueba',
        );
        assert(!(await region.innerText()).includes('Dato reservado'));
        await region.getByLabel(field).fill('Aislamiento acústico');
        await btn(add).click();
        await region.getByText(/Ya incluida · Aislamiento acústico/).waitFor();
        assert.equal(await btn(add).count(), 0);
        assert.equal(
          (await urlOf('Ver investigación AT/EL')).searchParams.get(
            'eventoAtel',
          ),
          'case',
        );
      }
      absenceTest = true;
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=1&vista=ausentismo&year=2027',
      );
      const table = p.getByRole('table', {
        name: 'Matriz mensual de ausentismo',
      });
      await table.waitFor();
      assert.equal(await table.locator('tbody tr').count(), 12);
      const annualValues = await table.locator('tfoot td').allTextContents();
      assert.deepEqual(annualValues, [
        '10',
        '2',
        '2',
        '1',
        '1',
        '3',
        '30,00 %',
        '1',
        '2',
      ]);
      assert.equal(
        await table.locator('tbody tr').nth(1).locator('td').last().innerText(),
        '1',
      );
      assert(!(await p.locator('body').innerText()).includes('Reservado'));
      await btn('Pantalla completa').click();
      await btn('Salir de pantalla completa').click();
      await btn('Boletín epidemiológico').click();
      const report = p.getByRole('region', { name: 'Boletín epidemiológico' });
      await report.getByText('Sin meses con base común').waitFor();
      await report.getByLabel('Vigencia de referencia').selectOption('2025');
      await report.getByText('1 de 12 meses comparables').waitFor();
      await report.getByText('30,00 % / 0,00 %').waitFor();
      const trends = report.getByRole('table');
      assert.equal(await trends.locator('tbody tr').count(), 12);
      await trends.getByText('+30,00 pp').waitFor();
      await btn('Ver solo aumentos').click();
      assert.equal(await trends.locator('tbody tr').count(), 1);
      assert(!(await report.innerText()).includes('Reservado'));
      const bulletinLinks = await Promise.all(
        ['Acción preventiva', 'Capacitación'].map(
          async (name) =>
            new URL(
              await report
                .getByRole('link', { name, exact: true })
                .getAttribute('href'),
              base,
            ),
        ),
      );
      await btn('Volver a la matriz').click();
      const returns = p.getByRole('region', {
        name: 'Revisión posterior a incapacidades',
      });
      await returns.getByText(/Sin incapacidades aprobadas/).waitFor();
      await p.getByLabel('Año de ausentismo').selectOption('2026');
      await p.getByText('Ausentismo · 2026').waitFor();
      await returns.getByText('2 sin examen posterior registrado').waitFor();
      await returns.getByText('1 con verificación pendiente hoy').waitFor();
      await returns.getByText('2 con revisión vencida o sin fecha').waitFor();
      assert.match(
        await returns.getByText('Revisar seguimientos').getAttribute('href'),
        /year=2026/,
      );
      assert.equal(await table.locator('tfoot td').nth(6).innerText(), '—');
      for (const [index, url] of bulletinLinks.entries()) {
        assert.equal(url.searchParams.get('alertaBoletin'), '2027-01-2025');
        url.searchParams.set('module', '5');
        await p.goto(base + '/scripts/guide-fixture.html' + url.search);
        const source = p.getByRole('region', {
          name: 'Prevención desde el boletín',
        });
        await source
          .getByText(/Subió el ausentismo/)
          .first()
          .waitFor();
        assert(!(await source.innerText()).includes('Reservado'));
        await source
          .getByLabel(index ? 'Tema preventivo' : 'Actividad preventiva')
          .fill('Prevención de prueba');
        await source
          .getByLabel(index ? 'Facilitador propuesto' : 'Responsable propuesto')
          .fill('SST');
        await source.getByLabel('Mes de ejecución').selectOption('3');
        await source.getByText('Agregar propuesta al borrador').click();
        await source.getByText(/Ya incluida · Prevención de prueba/).waitFor();
        assert.equal(
          await source.getByText('Agregar propuesta al borrador').count(),
          0,
        );
        assert.match(
          await source.getByRole('link').getAttribute('href'),
          /referencia=2025/,
        );
        await p.clock.setFixedTime(new Date('2027-06-20T16:00:00Z'));
        const state = p
          .getByLabel(index ? /Estado del tema / : /Estado de la actividad /)
          .last();
        await state.selectOption('executed');
        await p.getByText('Eficacia · Sin fecha real').last().click();
        const actual = p.getByLabel('Fecha real de ejecución').last();
        await actual.fill('2027-02-10');
        const impact = p.getByRole('table', {
          name: 'Indicadores antes y después',
        });
        await impact.getByText('30 %').waitFor();
        await impact.getByText('Sin base').waitFor();
        await p
          .getByLabel('Valoración de eficacia')
          .last()
          .selectOption('inconclusive');
        await p.getByText(/Escribe al menos 10 caracteres/).waitFor();
        await p
          .getByLabel('Justificación sin datos personales')
          .last()
          .fill('Falta la base de marzo');
        await actual.fill('2027-06-01');
        await p
          .getByText(/Comparación disponible al finalizar julio/)
          .waitFor();
        assert.equal(
          await p.getByLabel('Valoración de eficacia').last().inputValue(),
          'pending',
        );
        await p
          .getByLabel('Valoración de eficacia')
          .last()
          .selectOption('ineffective');
        await p
          .getByText(/Guarda los cambios del plan para programar/)
          .waitFor();
        await state.selectOption('planned');
        assert.equal(await p.getByLabel('Fecha real de ejecución').count(), 0);
      }
      await p.clock.setFixedTime(new Date('2026-12-26T16:00:00Z'));
      reviewTest = true;
      await p.goto(
        base + '/scripts/guide-fixture.html?module=5&year=2027&paso=plan',
      );
      const followPanel = p.getByRole('region', {
        name: 'Reevaluación de eficacia',
      });
      await followPanel.getByText(/Sin acción · Programar/).click();
      const dueReview = followPanel.getByLabel('Fecha de reevaluación');
      await dueReview.fill('2027-01-01');
      assert(await btn('Crear acción de reevaluación').isDisabled());
      await dueReview.fill('2027-03-10');
      await btn('Crear acción de reevaluación').click();
      await followPanel.getByText('Reevaluación programada').waitFor();
      assert.equal(reviewAction.metadata.item_id, 'plan-control-ctrl');
      assert.match(
        await followPanel.getByRole('link').getAttribute('href'),
        /accionEficacia=reevaluation/,
      );
      assert.equal(await btn('Crear acción de reevaluación').count(), 0);
      await p.clock.setFixedTime(new Date('2027-04-15T16:00:00Z'));
      await p.reload();
      await followPanel.getByText('Reevaluación vencida').waitFor();
      await p.clock.setFixedTime(new Date('2026-12-26T16:00:00Z'));
      reviewTest = false;
      medicalTest = true;
      absenceTest = false;
      const before = writes.length;
      reads.length = 0;
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=1&vista=seguimiento&year=2026',
      );
      const followUp = p.getByRole('region', { name: 'Seguimiento EMO y SVE' });
      await followUp.getByText('Persona ejemplo').waitFor();
      assert.equal(await followUp.locator('tbody tr').count(), 2);
      assert(!(await followUp.innerText()).includes('Dato confidencial'));
      assert.equal(
        reads.filter(
          (x) => x.includes('occupational-') && x.includes('track_access=true'),
        ).length,
        2,
      );
      await followUp.getByText(/Del último EMO/).waitFor();
      const scope = followUp.getByLabel('Programa de seguimiento');
      await scope.selectOption('visual');
      await p.waitForFunction(
        () =>
          document.querySelectorAll(
            '[aria-label="Seguimiento EMO y SVE"] tbody tr',
          ).length === 1,
      );
      assert.equal(await followUp.locator('tbody tr').count(), 1);
      await btn('Medida vigente sin vínculo · 1').click();
      await followUp.getByText('Persona ejemplo').waitFor();
      await scope.selectOption('auditivo');
      await p.waitForFunction(
        () =>
          !document
            .querySelector('[aria-label="Seguimiento EMO y SVE"]')
            ?.textContent?.includes('Persona ejemplo'),
      );
      assert(!(await followUp.innerText()).includes('Persona ejemplo'));
      await scope.selectOption('');
      await btn('EMO sin registro · 1').click();
      await followUp.getByText('Persona dos').waitFor();
      await btn('Vencidos · 1').click();
      await followUp.getByText('Persona dos').waitFor();
      assert.equal(await followUp.locator('tbody tr').count(), 1);
      await btn('SVE sin fecha · 1').click();
      await followUp.getByText(/Permanente/).waitFor();
      await followUp.getByText(/2099-03-01/).waitFor();
      await btn('Reubicación pendiente · 1').click();
      await followUp.getByText(/Con restricción vinculada/).waitFor();
      assert.equal(
        await followUp
          .getByRole('link', { name: 'Revisar reubicación' })
          .getAttribute('href'),
        '/app/sst/salud?seccion=reubicaciones',
      );
      const followLink = new URL(
        await followUp
          .locator('tbody a[href*=seguimiento]')
          .getAttribute('href'),
        base,
      );
      assert.equal(followLink.searchParams.get('seguimiento'), 'rec');
      await followUp.getByRole('link', { name: 'Revisar reubicación' }).click();
      await p.getByText(/Historial del trabajador seleccionado/).waitFor();
      await btn('Detalle y seguimiento').click();
      await p
        .getByLabel('Responsable del seguimiento')
        .fill('Coordinación SST');
      await p.getByLabel('Fecha de revisión').fill('2026-01-01');
      assert(await btn('Programar seguimiento').isDisabled());
      await p.getByLabel('Fecha de revisión').fill('2026-03-01');
      await btn('Programar seguimiento').click();
      const moveAction = p.getByText(
        'Abrir seguimiento en el plan de mejoramiento',
      );
      await moveAction.waitFor();
      assert.match(
        await moveAction.getAttribute('href'),
        /accionReubicacion=mejora-demo/,
      );
      const payload = writes.pop();
      assert.equal(payload.metadata.relocation_id, 'applied-demo');
      assert.equal(payload.metadata.responsible, 'Coordinación SST');
      assert(!JSON.stringify(payload).includes('Trabajador seleccionado'));
      await p.keyboard.press('Escape');
      await btn('Nueva reubicación').click();
      await p
        .locator('dd')
        .filter({ hasText: /^Trabajador seleccionado$/ })
        .waitFor();
      assert(reads.some((x) => x.includes('/relocations?employee_id=emp')));
      assert(
        reads.some((x) => x.includes('/relocations/context?employee_id=emp')),
      );
      await p.getByLabel('Fecha efectiva').fill('2027-01-01');
      await p.getByLabel('Sede destino').selectOption('s');
      await p.getByLabel('Área destino').selectOption('a');
      await p.getByLabel('Cargo destino').selectOption('p');
      const review = p.getByRole('region', {
        name: 'Revisión del cargo destino',
      });
      await review.getByText('Prueba demo · Obligatorio').waitFor();
      await review.getByText('Iluminación · Lectura').waitFor();
      const confirmDestination = p.getByLabel(/Confirmo que el puesto/);
      await confirmDestination.check();
      await p.getByLabel('Sustento de compatibilidad').fill('Solo para prueba');
      await p.getByLabel('Fecha efectiva').fill('2028-01-01');
      await review.getByText(/Sin profesiograma activo/).waitFor();
      assert(!(await confirmDestination.isChecked()));
      assert.equal(
        await p.getByLabel('Sustento de compatibilidad').inputValue(),
        '',
      );
      followLink.searchParams.set('module', '1');
      await p.goto(base + '/scripts/guide-fixture.html' + followLink.search);
      await p.getByText(/Seguimiento seleccionado desde EMO/).waitFor();
      assert.equal(writes.length, before);
      await btn('Editar').click();
      await p.getByLabel('Medida EMO').selectOption('r');
      await p.getByLabel('Ajuste acordado').fill('Adaptar estación');
      await btn('Guardar seguimiento').click();
      await p.getByText(/Selecciona la medida e indica/).waitFor();
      assert(!adjustment);
      await p.getByLabel('Responsable del ajuste').fill('Coordinación');
      await p.getByLabel('Próxima evaluación').fill('2027-04-10');
      await p
        .locator('.full-screen-view')
        .getByRole('combobox', { name: 'Estado', exact: true })
        .selectOption('verified');
      await btn('Guardar seguimiento').click();
      await p.getByText(/Describe cómo se verificó/).waitFor();
      assert(!adjustment);
      await p
        .getByLabel('Verificación del ajuste')
        .fill('Adaptación comprobada');
      await btn('Guardar seguimiento').click();
      await p.getByText(/Seguimiento SVE actualizado/).waitFor();
      assert.equal(adjustment.metadata.adjustment_measure, 'r');
      assert.equal(adjustment.metadata.adjustment_status, 'verified');
      assert.equal(adjustment.metadata.sve_program, 'visual');
    }
    if (i === 6) {
      await p.goto(base + '/scripts/guide-fixture.html?module=14');
      await p.getByRole('button', { name: /Notificaciones/ }).click();
      const tasks = p.getByRole('region', { name: 'Mis vencimientos SST' });
      await tasks.getByText(/Vence hoy/).click();
      await p.waitForURL(/paso=capacitacion.*aviso=a2/);
      await p.goto(base + '/scripts/guide-fixture.html?module=14');
      await p.getByRole('button', { name: /Notificaciones/ }).click();
      await tasks.getByText(/Vencida ·/).click();
      await p.waitForURL(/accionTablero=a1/);
      dashboard = true;
      await p.goto(base + '/scripts/guide-fixture.html?module=13');
      await p.getByText('Revisión mensual', { exact: true }).waitFor();
      const list = p.locator('.sst-alert-list');
      await p
        .getByLabel('Componente', { exact: true })
        .selectOption('Reevaluaciones');
      await list.getByText('Verificar ajuste').waitFor();
      assert.equal(await list.locator('li').count(), 1);
      assert.match(
        await list.getByRole('link').getAttribute('href'),
        /accionTablero=correct/,
      );
      await p.getByLabel('Vence hasta').fill('2026-12-25');
      await p.getByText(/Sin coincidencias. Cambia/).waitFor();
      await btn('Limpiar filtros').click();
      await p.getByLabel('Responsable', { exact: true }).selectOption('Paula');
      await p.getByLabel('Sin vencimiento registrado').check();
      await list.getByText('Brigada demo').waitFor();
      assert.match(
        await list.getByRole('link').getAttribute('href'),
        /paso=capacitacion/,
      );
      await btn('Limpiar filtros').click();
      await p.getByLabel('Buscar pendiente').fill('historica');
      await list.getByText('Tarea histórica').waitFor();
      await p.getByLabel('Buscar pendiente').fill('revision mensual');
      assert.equal(await list.locator('li').count(), 1);
    }
    if (i === 6) {
      dashboard = false;
      legalTest = true;
      await p.goto(base + '/scripts/guide-fixture.html?module=16&year=2027');
      const legalPanel = p.getByRole('region', {
        name: 'Reevaluación del requisito',
      });
      await legalPanel.getByText(/Sin acción · Programar/).click();
      assert.equal(
        await legalPanel.getByLabel('Responsable de reevaluación').inputValue(),
        'Equipo legal',
      );
      await legalPanel.getByLabel('Fecha de reevaluación').fill('2027-05-10');
      await legalPanel.getByText('Crear acción de reevaluación').click();
      await legalPanel.getByText('Reevaluación programada').waitFor();
      assert.equal(legalAction.metadata.item_id, 'legal-test-legal');
      assert.equal(legalAction.metadata.cycle_year, 2027);
      legalAction = {
        ...legalAction,
        status: 'verified',
        evidence_path: 'demo.pdf',
        metadata: {
          ...legalAction.metadata,
          follow_up: 'Control revisado',
          effectiveness: 'Eficaz',
        },
      };
      await p.reload();
      await legalPanel.getByText('Reevaluación cerrada').waitFor();
      await p
        .getByRole('button', { name: 'Requieren seguimiento · 0' })
        .waitFor();
      await p
        .getByRole('button', { name: 'Reevaluaciones cerradas · 1' })
        .click();
      await legalPanel.getByText('Seguimiento · Control revisado').waitFor();
      await legalPanel.getByText('Ver evidencia de reevaluación').waitFor();
      assert.equal(
        await legalPanel.getByText(/Sin acción · Programar/).count(),
        0,
      );
      legalTest = false;
      const legalLink = await p
        .getByText('Revisar en plan de trabajo')
        .getAttribute('href');
      assert.match(legalLink, /year=2027&requisito=test-legal/);
      await p.goto(
        base +
          '/scripts/guide-fixture.html?module=5&' +
          legalLink.split('?')[1],
      );
      const panel = p.getByRole('region', {
        name: 'Acción de la matriz legal',
      });
      await panel.getByText('Agregar al borrador del plan').click();
      await panel.getByText(/Vinculada a la actividad/).waitFor();
      assert.equal(await panel.getByRole('button').count(), 0);
      await p
        .locator('input[value="Revisar la política anual"]')
        .filter({ visible: true })
        .first()
        .waitFor();
    }
    if (i === 6) {
      dashboard = true;
      documents = true;
      await p.goto(base + '/scripts/guide-fixture.html?module=15');
      const reg = p.getByRole('region', { name: 'Registro documental' });
      const tableDoc = reg.getByRole('table');
      await reg.getByText('Versionar', { exact: true }).click();
      await reg.getByLabel('Código documental').fill('SST-01');
      await reg.getByText('Enviar a revisión').click();
      await tableDoc.getByText('En revisión').waitFor();
      await tableDoc.getByText('Última aprobada').waitFor();
      await reg.getByLabel('Concepto de revisión').fill('Documento revisado');
      await reg.getByText('Aprobar versión').click();
      await tableDoc.getByText('Histórica').waitFor();
      await tableDoc.getByText(/Documento revisado/).waitFor();
      const rows = tableDoc.locator('tbody tr');
      const statusDoc = reg.getByLabel('Estado documental');
      await statusDoc.selectOption('latest');
      assert.equal(await rows.count(), 3);
      await reg.getByLabel('Año documental').selectOption('2026');
      await reg
        .getByRole('button', { name: 'Historial · SST-01 · V2', exact: true })
        .click();
      assert.equal(await rows.count(), 2);
      assert.match(await rows.first().innerText(), /Documento revisado/);
      assert.match(await rows.last().innerText(), /Histórica/);
      await reg.getByText('Volver al registro').click();
      assert.equal(await statusDoc.inputValue(), 'latest');
      assert.equal(await reg.getByLabel('Año documental').inputValue(), '2026');
      await statusDoc.selectOption('historical');
      assert.equal(await rows.count(), 0);
      await reg.getByLabel('Año documental').selectOption('');
      assert.equal(await rows.count(), 1);
    }
    if (i === 6) {
      await p.goto(base + '/scripts/guide-fixture.html?module=16&year=2026');
      const legalNav = p.getByRole('navigation', {
        name: 'Filtrar alertas legales',
      });
      for (const [label, title] of [
        ['Fin en 30 días', 'Norma demo'],
        ['Inicio en 30 días', 'Otra norma'],
        ['Periodo terminado', 'Anterior'],
        ['Acciones vencidas', 'Norma demo'],
        ['Cambios sin verificar', 'Norma demo'],
        ['Aplicabilidad pendiente', 'Otra norma'],
        ['Eficacia pendiente', 'Anterior'],
        ['Requieren seguimiento', 'Norma demo'],
      ]) {
        await legalNav
          .getByRole('button', { name: label + ' · 1', exact: true })
          .click();
        assert.equal(await p.locator('.ar article').count(), 1);
        await p
          .locator('.ar article')
          .getByText(title, { exact: true })
          .waitFor();
      }
      await p.getByText('Eficacia · No eficaz · 2026-06-26').waitFor();
      await p.getByText('Concepto · Repetir verificación en campo').waitFor();
      await legalNav.getByText('Todos · 4').click();
      await p.getByText('Plan anual · Programada · 45 %').waitFor();
      await p.getByText('Eficacia · Pendiente de evaluar').waitFor();
      await p.getByLabel('Buscar registros').fill('Brigadas');
      await p
        .getByText('Requisitos · 1 de 4 · Estándares vinculados · 1')
        .waitFor();
    }
    if (i === 6) {
      for (const [year, expected] of [
        [2025, 7],
        [2024, 21],
        [2023, 21],
        [2022, 60],
        [2021, 60],
      ]) {
        await p.goto(
          base + '/scripts/guide-fixture.html?module=16&year=' + year,
        );
        await p.getByText(/Crear desde el catálogo/).click();
        const profile = p.getByRole('region', {
          name: 'Perfil de revisión legal',
        });
        await profile
          .getByText(
            'Referencia general por tamaño y riesgo · ' +
              expected +
              ' estándares',
          )
          .waitFor();
        assert.equal(
          await profile.getByRole('alert').count(),
          expected === 7 ? 0 : 1,
        );
        await profile
          .getByText(/Revisión manual sin vínculo directo/)
          .waitFor();
        await profile
          .getByRole('button', { name: 'Por actividad · 1' })
          .click();
        await p.getByText('Motivo · Trabajo en alturas').waitFor();
        assert.equal(await p.locator('.ar-catalog section').count(), 1);
        await profile
          .getByRole('button', { name: /Catálogo completo/ })
          .click();
        assert.ok((await p.locator('.ar-catalog section').count()) > 1);
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS', i);
  }
} finally {
  await b?.close();
  await server.close();
}
