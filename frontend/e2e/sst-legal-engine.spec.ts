import { expect, test } from './fixtures';

test.describe('Motor normativo configurable', () => {
  test('el normograma aplica reglas y permite ajustar la aplicabilidad de una norma', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const url =
      '/app/sst?seccion=estandares&estandar=2.7.1&tab=registro&year=2027';
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    let normTitle = '';

    try {
      await page.goto(url);
      await expect(
        page.getByRole('heading', { name: 'Agrega normas a la matriz legal' }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('.legal-catalog__applicability').first())
        .toBeVisible({ timeout: 30_000 });
      await expect(page.getByText('Motor normativo', { exact: true }))
        .toBeVisible();
      await expect(
        page.getByText(/requisitos aplican según el perfil de la empresa/),
      ).toBeVisible();

      const card = page
        .locator('.legal-catalog__item')
        .filter({ has: page.getByRole('button', { name: 'Excluir de mi empresa' }) })
        .first();
      normTitle = (await card
        .locator('.legal-catalog__item-title strong')
        .innerText()).trim();
      await card.getByRole('button', { name: 'Excluir de mi empresa' }).click();
      await expect(
        page.getByText(`${normTitle} quedó excluida para tu empresa.`),
      ).toBeVisible({ timeout: 30_000 });
      const excluded = page
        .locator('.legal-catalog__item')
        .filter({ hasText: normTitle })
        .first();
      await expect(excluded.getByText('Excluida por la empresa')).toBeVisible();
      await expect(excluded.getByText(/Ajuste de la empresa/)).toBeVisible();

      await excluded.getByRole('button', { name: 'Quitar ajuste' }).click();
      await expect(
        page.getByText(`Se quitó el ajuste de aplicabilidad de ${normTitle}.`),
      ).toBeVisible({ timeout: 30_000 });
      const restored = page
        .locator('.legal-catalog__item')
        .filter({ hasText: normTitle })
        .first();
      await expect(
        restored.getByRole('button', { name: 'Excluir de mi empresa' }),
      ).toBeVisible();
      expect(errors).toEqual([]);
    } finally {
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 });
        if (normTitle) {
          const card = page
            .locator('.legal-catalog__item')
            .filter({ hasText: normTitle })
            .first();
          await expect(card).toBeVisible({ timeout: 30_000 });
          const remove = card.getByRole('button', { name: 'Quitar ajuste' });
          if (await remove.count()) await remove.click();
        }
      } catch {
        // No ocultar el resultado original de la prueba.
      }
    }
  });

  test('la matriz legal usa el catálogo y las reglas del motor normativo', { tag: '@ecosistema-demo' }, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto('/app/sst?seccion=revision&year=2027');
    await expect(page.getByRole('heading', { name: 'Matriz legal' }))
      .toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Crear desde el catálogo/)).toBeVisible({
      timeout: 30_000,
    });
    await page.getByText(/Crear desde el catálogo/).click();
    await expect(
      page.getByRole('region', { name: 'Perfil de revisión legal' }),
    ).toBeVisible();
    await expect(page.getByText('Buscar en 89 requisitos')).toBeVisible();
    await expect(
      page.getByText('Última revisión del catálogo · 2026-12-21'),
    ).toBeVisible();
    await page
      .getByRole('button', { name: /Por actividad/ })
      .click();
    const items = page.locator('.ar-catalog section');
    await expect(items.first()).toBeVisible();
    await expect(page.locator('.ar-catalog')).toContainText(
      /Motivo · (Actividad seleccionada|Módulo habilitado)/,
    );
  });
});
