import { test as base, expect } from '@playwright/test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

interface StoredSession {
  key: string;
  value: string;
}

const sessionFile = fileURLToPath(
  new URL('.auth/supabase-session.json', import.meta.url),
);

function readSession(): StoredSession | null {
  try {
    const raw = fs.readFileSync(sessionFile, 'utf8');
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed.key || !parsed.value) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Restaura la sesión de Supabase en sessionStorage antes de que cargue la
 * aplicación. `storageState` solo persiste cookies y localStorage, y este
 * cliente guarda la sesión por pestaña en sessionStorage.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const session = readSession();
    if (session) {
      await page.addInitScript((stored: StoredSession) => {
        window.sessionStorage.setItem(stored.key, stored.value);
      }, session);
    }
    // `use` es el callback del fixture de Playwright, no un hook de React.
    // oxlint-disable-next-line react/rules-of-hooks
    await use(page);
  },
});

export { expect };
