import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('egreso desde notificaciones con teclado', async ({ page, baseURL }) => {
  const changes: unknown[] = [];
  const worker = { id: 'demo', name: 'Persona Demo', date: '2026-12-22', units: 1, exam: 'scheduled' };
  const exam = {
    id: 'one', employee_id: worker.id, employee_name: worker.name, exam_type: 'egreso',
    scheduled_date: '2026-12-24', performed_date: null, status: 'scheduled',
    person_kind: 'employee', active_restrictions: 0,
  };
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== baseURL) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (request.method() === 'PATCH') {
      changes.push(request.postDataJSON());
      return route.fulfill({ json: { id: exam.id } });
    }
    if (url.pathname.endsWith("/epp/overview")) return route.fulfill({ json: { alerts: { stock: [], inspections: [] } } });
    const items = url.pathname.endsWith('/exit-follow-up') ? [worker] :
      url.pathname.endsWith('/occupational-exams') ? [exam] : [];
    return route.fulfill({ json: { items, access: 'clinical', unread_count: 0, total: items.length } });
  });
  await page.goto('/sst-check/');
  await page.getByRole('button', { name: /Notificaciones/ }).press('Enter');
  const action = page.getByRole('button', { name: /Examen de egreso · Programado/ });
  await expect(action).toHaveAccessibleDescription(/Persona Demo/);
  await action.press('Enter');
  await expect(page).toHaveURL(/egreso=demo/);
  const finish = page.getByRole('button', { name: 'Finalizar', exact: true }).first();
  await finish.press('Enter');
  const title = page.getByRole('heading', { name: 'Actualizar examen de egreso' });
  await expect(title).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(finish).toBeFocused();
  await finish.press('Enter');
  const audit = await new AxeBuilder({ page }).include('.full-screen-view')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(audit.violations.flatMap(v => v.nodes.map(n => [v.id, n.target, n.failureSummary]))).toEqual([]);
  const save = page.getByRole('button', { name: 'Guardar cambios', exact: true });
  await save.press('Enter');
  const date = page.getByLabel(/Fecha de realización/);
  await expect(date).toBeFocused();
  expect(changes).toEqual([]);
  await date.fill('2026-12-25');
  await save.press('Enter');
  await expect(title).toBeHidden();
  expect(changes).toEqual([{ status: 'finished', performed_date: '2026-12-25' }]);
});

test('sin permiso médico solo se ofrece la devolución de EPP', async ({ page, baseURL }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname.endsWith("/epp/overview")) return route.fulfill({ json: { alerts: { stock: [], inspections: [] } } });
    const items = url.pathname.endsWith('/exit-follow-up')
      ? [{ id: 'demo', name: 'Persona Demo', date: '2026-12-22', units: 2, exam: 'scheduled' }]
      : [];
    return route.fulfill({ json: { items, unread_count: 0 } });
  });
  await page.goto('/sst-check/?limited');
  await page.getByRole('button', { name: /Notificaciones/ }).press('Enter');
  const section = page.getByRole('region', { name: 'Egresos pendientes' });
  const button = section.getByRole('button', { name: /Devolver EPP/ });
  await expect(button).toHaveAccessibleDescription(/Persona Demo/);
  await expect(section.getByText(/Examen de egreso/)).toHaveCount(0);
  await button.press('Enter');
  await expect(page).toHaveURL(/epp\?tab=returns&egreso=demo/);
});
