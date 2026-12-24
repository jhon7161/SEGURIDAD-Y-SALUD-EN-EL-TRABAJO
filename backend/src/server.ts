import { buildApp } from './app.js';
import { env } from './config/env.js';
import { syncComplianceAlerts } from './modules/tenant/compliance-annual/service.js';

const app = await buildApp();

if (env.COMPLIANCE_EMAIL_ALERTS_ENABLED) {
  app.log.warn(
    'COMPLIANCE_EMAIL_ALERTS_ENABLED=true, pero el proveedor de correo aún no está configurado; las alertas quedan solo en la app.',
  );
}

async function runComplianceAlerts(): Promise<void> {
  try {
    const result = await syncComplianceAlerts(app.db);
    if (result.inserted > 0) {
      app.log.info(
        { inserted: result.inserted },
        'alertas de cumplimiento anual sincronizadas',
      );
    }
  } catch (error) {
    app.log.error({ err: error }, 'no se pudieron sincronizar las alertas de cumplimiento');
  }
}

// Respaldo del job pg_cron cuando la extensión no está disponible o el entorno
// no programa tareas SQL. La función es idempotente por alerta/día/destinatario.
void runComplianceAlerts();
const complianceAlertTimer = setInterval(() => {
  void runComplianceAlerts();
}, 60 * 60 * 1000);
complianceAlertTimer.unref();

async function shutdown(signal: string): Promise<void> {
  app.log.info({ signal }, 'shutting down');
  await app.close();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

try {
  await app.listen({ port: env.PORT, host: env.HOST });
  console.log(app.printRoutes());
} catch (error) {
  app.log.error({ err: error }, 'failed to start server');
  process.exit(1);
}
