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
});
