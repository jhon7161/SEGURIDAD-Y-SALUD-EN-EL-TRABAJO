import http from 'k6/http';
import { check, sleep } from 'k6';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';

const API_URL = (__ENV.API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
const SUPABASE_URL = (
  __ENV.SUPABASE_URL ?? 'https://rsvxxzleljbnczsmplrw.supabase.co'
).replace(/\/+$/, '');
const SUPABASE_ANON_KEY = __ENV.SUPABASE_ANON_KEY ?? '';
const EMAIL = __ENV.EMAIL ?? 'admin@demo-integral.com';
const PASSWORD = __ENV.PASSWORD ?? 'DemoVamostio2026!';
const PROFILE = __ENV.PROFILE ?? 'load';
const RESULTS_DIR = (__ENV.RESULTS_DIR ?? 'tests/load/results').replace(/\\/g, '/');

const ENDPOINTS = [
  '/v1/auth/context',
  '/v1/tenant/settings',
  '/v1/tenant/nm/shift-settings',
  '/v1/tenant/legal/contracts',
  '/v1/tenant/sst/emergency',
  '/v1/tenant/th/organization/overview',
];

const PROFILES = {
  smoke: {
    smoke: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 10,
      maxDuration: '1m',
      exec: 'api',
    },
  },
  load: {
    load: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS ?? 5),
      duration: __ENV.DURATION ?? '40s',
      exec: 'api',
    },
  },
  stress: {
    stress: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '20s', target: 10 },
        { duration: '30s', target: 20 },
        { duration: '20s', target: 20 },
        { duration: '10s', target: 0 },
      ],
      exec: 'api',
    },
  },
};

const STRICT_THRESHOLDS = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<3000', 'p(99)<5000'],
  'http_req_duration{endpoint:health}': ['p(95)<800'],
  checks: ['rate>0.99'],
};

// El estrés busca el punto de quiebre: se permite degradación controlada y no
// se exige el mismo SLA que en carga normal.
const STRESS_THRESHOLDS = {
  http_req_failed: ['rate<0.05'],
  http_req_duration: ['p(95)<8000', 'p(99)<12000'],
  'http_req_duration{endpoint:health}': ['p(95)<1500'],
  checks: ['rate>0.95'],
};

export const options = {
  scenarios: PROFILES[PROFILE] ?? PROFILES.load,
  thresholds: PROFILE === 'stress' ? STRESS_THRESHOLDS : STRICT_THRESHOLDS,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  if (__ENV.K6_TOKEN) {
    return { token: __ENV.K6_TOKEN };
  }
  if (!SUPABASE_ANON_KEY) {
    throw new Error('Falta SUPABASE_ANON_KEY o K6_TOKEN para autenticar.');
  }

  const response = http.post(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      tags: { endpoint: 'login' },
    },
  );

  const ok = check(response, {
    'login responde 200': (res) => res.status === 200,
    'login entrega access_token': (res) => Boolean(res.json('access_token')),
  });
  if (!ok) {
    throw new Error(`Login falló con HTTP ${response.status}: ${response.body}`);
  }
  return { token: response.json('access_token') };
}

export function api(data) {
  const headers = {
    Authorization: `Bearer ${data.token}`,
    Accept: 'application/json',
  };

  if (Math.random() < 0.2) {
    const health = http.get(`${API_URL}/health`, {
      tags: { endpoint: 'health' },
    });
    check(health, {
      'health responde 200': (res) => res.status === 200,
      'health reporta ok': (res) => res.json('status') === 'ok',
    });
  }

  const path = ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)];
  const response = http.get(`${API_URL}${path}`, {
    headers,
    tags: { endpoint: path },
  });
  check(response, {
    'endpoint autenticado responde 200': (res) => res.status === 200,
    'endpoint responde JSON': (res) =>
      String(res.headers['Content-Type'] ?? '').includes('application/json'),
  });

  sleep(Math.random() * 0.7 + 0.3);
}

export function handleSummary(data) {
  // El token de Supabase no debe quedar en los artefactos del pipeline.
  if (data.setup_data) {
    delete data.setup_data;
  }
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
    [`${RESULTS_DIR}/summary-${PROFILE}.json`]: JSON.stringify(data, null, 2),
  };
}
