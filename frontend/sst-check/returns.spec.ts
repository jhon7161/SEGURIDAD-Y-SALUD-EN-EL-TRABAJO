import { expect, test } from '@playwright/test';

test('la devolución parcial no habilita el paz y salvo', async ({ page, baseURL }) => {
  const worker = {
    id: 'demo', employee_name: 'Persona Demo', document_number: '001',
    termination_date: '2026-12-22', employment_status: 'terminated',
  };
  const certificate = {
    certificate_number: 'PYS-DEMO', certificate_html: '<p>Empresa Demo</p>',
    issued_at: '2026-12-24T12:00:00Z',
  };
  const balances: Record<string, number> = { Casco: 2, Botas: 1 };
  const receipts: unknown[] = [];
  let issued = false;
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== baseURL) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname;
    if (path.endsWith("/epp/overview")) return route.fulfill({ json: { alerts: { stock: [], inspections: [] } } });
    const units = balances.Casco + balances.Botas;
    if (path.endsWith('/exit-follow-up')) {
      return route.fulfill({ json: { items: issued ? [] : [{
        id: worker.id, name: worker.employee_name, date: worker.termination_date,
        units, clearance_pending: true, exam: null,
      }] } });
    }
    if (path.endsWith('/returns/context/demo')) {
      const outstanding = Object.entries(balances).filter(([, n]) => n > 0)
        .map(([name, n]) => ({ epp_id: name, name, pending_quantity: n, unit: 'ud' }));
      return route.fulfill({ json: {
        worker, outstanding, returns: [], clearance: issued ? certificate : null,
        can_issue_clearance: !issued && units === 0,
      } });
    }
    if (path.endsWith('/returns') && request.method() === 'POST') {
      const body = request.postDataJSON();
      receipts.push(body.items);
      for (const item of body.items) balances[item.epp_id] -= item.quantity;
      return route.fulfill({ json: { id: 'return' } });
    }
    if (path.endsWith('/returns/clearance/demo') && request.method() === 'POST') {
      issued = true;
      return route.fulfill({ json: certificate });
    }
    return route.fulfill({ json: { items: [], unread_count: 0 } });
  });

  await page.goto('/sst-check/?limited');
  await page.getByRole('button', { name: /Notificaciones/ }).click();
  await page.getByRole('button', { name: /Devolver EPP/ }).click();
  const save = page.getByRole('button', { name: 'Registrar devolución' });
  const issue = page.getByRole('button', { name: 'Generar paz y salvo SST' });
  const helmets = page.getByLabel('Cantidad a devolver de Casco');
  await expect(save).toBeDisabled();
  await helmets.fill('1.5');
  await expect(save).toBeDisabled();
  await helmets.fill('3');
  await expect(save).toBeDisabled();
  await helmets.fill('1');
  await expect(page.getByText(/Saldo restante: 2/)).toBeVisible();
  await save.click();
  await expect(page.getByText('2 unidades pendientes')).toBeVisible();
  expect(receipts).toEqual([[{ epp_id: 'Casco', quantity: 1, condition: 'bueno' }]]);
  await expect(issue).toHaveCount(0);
  await expect(page.getByText(/Puedes generar el paz y salvo/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Seleccionar todo', exact: true }).click();
  await expect(page.getByText(/Saldo restante: 0/)).toBeVisible();
  await save.click();
  await issue.click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Paz y salvo PYS-DEMO' })).toBeVisible();
  expect(receipts).toHaveLength(2);
  expect(issued).toBe(true);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Notificaciones/ }).click();
  await expect(page.getByRole("region", { name: "Egresos pendientes" })).toContainText("· 0");
});

test('al cambiar de trabajador se restablece el formulario y se puede reintentar la búsqueda', async ({ page, baseURL }) => {
  let failed = false;
  let mismatch = true;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname.endsWith('/epp/overview')) {
      return route.fulfill({ json: { alerts: { stock: [], inspections: [] } } });
    }
    if (url.pathname.endsWith('/employees')) {
      if (!failed) {
        failed = true;
        return route.fulfill({ status: 503, json: {} });
      }
      return route.fulfill({ json: { items: [{ id: 'two', first_name: 'Segunda', last_name: 'Persona' }] } });
    }
    if (url.pathname.includes('/returns/context/')) {
      let id = url.pathname.split('/').pop();
      if (id === 'two' && mismatch) {
        mismatch = false;
        id = 'one';
      }
      return route.fulfill({ json: {
        worker: { id, employee_name: id === 'one' ? 'Primera Persona' : 'Segunda Persona', employment_status: 'active' },
        outstanding: [{ name: 'Botas', epp_id: 'boots', pending_quantity: 2 }], returns: [],
      } });
    }
    return route.fulfill({ json: { items: [], unread_count: 0 } });
  });
  await page.goto('/sst-check/');
  await page.evaluate(() => {
    history.pushState({}, '', '/app/sst/operacion/epp?tab=returns&egreso=one&year=2026');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  const quantity = page.getByLabel('Cantidad a devolver de Botas');
  await quantity.fill('1');
  await page.getByLabel('Observaciones de la devolución').fill('Primera entrega');
  await page.getByLabel('Buscar trabajador').fill('Segunda');
  await page.getByRole('button', { name: 'Reintentar búsqueda' }).click();
  await page.getByRole('button', { name: /Segunda Persona/ }).click();
  await expect(page).toHaveURL(/egreso=two/);
  await expect(page.getByText('No se pudo cargar la información de devoluciones.', { exact: false })).toBeVisible();
  await expect(page.getByText('Primera Persona')).toHaveCount(0);
  await expect(quantity).toHaveCount(0);
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(quantity).toHaveValue('');
  await expect(page.getByLabel('Observaciones de la devolución')).toHaveValue('');
  await page.getByRole('button', { name: 'Inventario', exact: true }).click();
  await expect(page).toHaveURL(/tab=inventory&year=2026/);
  await page.goBack();
  await expect(page).toHaveURL(/egreso=two/);
  await expect(quantity).toHaveValue('');
});

test('una respuesta sin trabajador permite reintentar sin cerrar el panel', async ({page, baseURL}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  let retry = false;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname.endsWith('/returns/context/demo')) {
      const json = retry ? {
        worker: { id:'demo', employee_name:'Trabajador Demo', employment_status:'active' },
        outstanding:[], returns:[],
      } : {};
      retry = true;
      return route.fulfill({json});
    }
    return route.fulfill({json:{items:[], unread_count:0, alerts:{stock:[],inspections:[]}}});
  });
  await page.goto('/sst-check/');
  await page.evaluate(() => {
    history.pushState({}, '', '/app/sst/operacion/epp?tab=returns&egreso=demo&year=2026');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await page.getByRole('button',{name:'Reintentar',exact:true}).click();
  await expect(page.getByText('Trabajador Demo').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('el presupuesto y las entregas conservan la vigencia de la URL al navegar', async ({page, baseURL}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname.endsWith('/epp/overview')) {
      const year = Number(url.searchParams.get('year')) || 2027;
      return route.fulfill({json:{
        year,cycle_closed:year===2026,alerts:{stock:[],inspections:[]},
        reconciliation:year===2026 ? {
          received:'800',marked:'800',executed:'500',difference:'300',pending:0,invalid_links:0,needs_review:true,
        } : undefined,
        purchases:year===2026 ? [{
          id:'demo',request_number:'COMPRA-1',status:'en_bodega',total:800,budget_applied_at:'2026-05-02',created_at:'2026-05-02',items:[],
        }] : [],
      }});
    }
    return route.fulfill({json:{items:[],unread_count:0,total:0}});
  });
  await page.goto('/sst-check/');
  await page.evaluate(() => {
    history.pushState({}, '', '/app/sst/operacion/epp?tab=purchases');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  const year = page.getByLabel('Vigencia del presupuesto EPP');
  const edit = page.getByRole('button',{name:'Definir presupuesto'});
  await expect(page).toHaveURL(/year=2027/);
  await expect(edit).toBeVisible();
  await year.selectOption('2026');
  await expect(page).toHaveURL(/year=2026/);
  await expect(page.getByText('Recepciones por conciliar')).toBeVisible();
  await expect(page.getByText(/Diferencia entre recibido y ejecutado/)).toContainText('300');
  await expect(edit).toHaveCount(0);
  await page.goBack();
  await expect(year).toHaveValue('2027');
  await expect(edit).toBeVisible();
  await page.getByRole('button',{name:'Entregas', exact:true}).click();
  await page.getByLabel('Año de entregas').selectOption('2026');
  await page.getByRole('button',{name:'Limpiar filtros'}).click();
  await expect(page).toHaveURL(/year=2026/);
  await expect(page.getByLabel('Año de entregas')).toHaveValue('2026');
  expect(errors).toEqual([]);
});
