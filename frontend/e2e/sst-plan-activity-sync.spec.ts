import { expect, test } from './fixtures';

test.describe('Sincronización del plan anual con su origen', () => {
  test('el plan expone evidencia, reprogramación, motivo de cancelación y origen', async ({
    page,
  }) => {
    await page.goto('/app/sst?seccion=diseno&paso=plan&year=2027');
    await expect(
      page.getByRole('heading', { name: 'Plan de trabajo anual 2027' }),
    ).toBeVisible({ timeout: 30_000 });
    const cards = page.locator('.eco-edit-item');
    await expect(cards).toHaveCount(33);
    await expect(cards.first().getByText('Adjuntar evidencia')).toBeVisible();
    await expect(cards.first().getByText('Reprogramar')).toBeVisible();
    await expect(cards.first().getByText('Cancelar actividad')).toBeVisible();
  });

  test('cancela una actividad con motivo, lo persiste y permite reactivarla', { tag: '@auditoria-sst' }, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const stamp = Date.now();
    const activity = `Actividad E2E cancelación ${stamp}`;
    const reason = `Motivo E2E de cancelación ${stamp}`;
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    async function openPlan() {
      await page.goto('/app/sst?seccion=diseno&paso=plan&year=2027', {
        waitUntil: 'networkidle',
        timeout: 60_000,
      });
      await expect(
        page.getByRole('heading', { name: 'Plan de trabajo anual 2027' }),
      ).toBeVisible({ timeout: 30_000 });
    }

    async function save() {
      const [saved, refreshed] = await Promise.all([
        page.waitForResponse(r =>
          r.request().method() === 'PUT' && r.url().endsWith('/ecosystem/cycles/2027/design'),
        ),
        page.waitForResponse(r =>
          r.request().method() === 'GET' && r.url().includes('/ecosystem/overview?year=2027'),
        ),
        page.getByRole('button', { name: 'Guardar borrador' }).first().click(),
      ]);
      expect(saved.ok()).toBe(true);
      expect(refreshed.ok()).toBe(true);
      const overview = await refreshed.json();
      expect(overview.cycle.id).toBeTruthy();
      expect(overview.design.plan).toContainEqual(expect.objectContaining({ activity }));
      await expect(page.getByText(/guardado\. El ciclo queda/i)).toBeVisible({
        timeout: 30_000,
      });
    }

    function lastCard() {
      return page.locator('.eco-edit-item').last();
    }

    await openPlan();
    await page.getByRole('button', { name: /Nueva actividad/ }).click();
    const created = lastCard();
    await created.getByLabel('Actividad *').fill(activity);
    await created.getByText('Cancelar actividad', { exact: true }).click();
    await created.getByLabel('Motivo de la cancelación *').fill(reason);
    await created.getByRole('button', { name: 'Confirmar cancelación' }).click();
    await expect(created.getByText('Actividad cancelada')).toBeVisible();
    await expect(created.getByText(reason)).toBeVisible();
    await expect(created.getByLabel('Actividad *')).toBeDisabled();
    await save();

    try {
      await openPlan();
      const cancelled = lastCard();
      await expect(cancelled.getByLabel('Actividad *')).toHaveValue(activity);
      await expect(cancelled.getByLabel('Actividad *')).toBeDisabled();
      await expect(cancelled.getByText('Actividad cancelada')).toBeVisible();
      await expect(cancelled.getByText(reason)).toBeVisible();

      await cancelled
        .getByRole('button', { name: 'Reactivar actividad' })
        .click();
      await expect(cancelled.getByLabel('Actividad *')).toBeEnabled();
      await save();
      await openPlan();
      const reactivated = lastCard();
      await expect(reactivated.getByLabel('Actividad *')).toHaveValue(activity);
      await expect(reactivated.getByLabel('Actividad *')).toBeEnabled();
      await expect(reactivated.getByText('Actividad cancelada')).toHaveCount(0);
      expect(errors).toEqual([]);
    } finally {
      // Restaura el plan de la Empresa Demo aunque la prueba falle a mitad.
      try {
        await openPlan();
        const card = lastCard();
        const value = await card.getByLabel('Actividad *').inputValue();
        if (value === activity) {
          await card.getByRole('button', { name: /Eliminar actividad/ }).click();
          await page
            .getByRole('button', { name: 'Guardar borrador' })
            .first()
            .click();
          await expect(page.getByText(/guardado\. El ciclo queda/i)).toBeVisible({
            timeout: 30_000,
          });
        }
      } catch {
        // La limpieza no debe ocultar el resultado original de la prueba.
      }
    }
  });
});
