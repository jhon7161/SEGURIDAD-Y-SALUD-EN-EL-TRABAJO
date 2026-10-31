import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    include: ['test/integration/**/*.test.ts'],
    // La base es compartida: ejecutar archivos en serie evita bloqueos y
    // limpiezas incompletas por contención entre fixtures.
    fileParallelism: false,
    env: {
      RUN_DB_INTEGRATION: '1',
    },
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
