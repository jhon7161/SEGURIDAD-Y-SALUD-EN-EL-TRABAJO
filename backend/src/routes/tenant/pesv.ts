import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import {
  createDriver,
  createIncident,
  createInspection,
  createMaintenance,
  createPlanActivity,
  createRoute,
  createRouteAssignment,
  createTraining,
  createTrip,
  createVehicle,
  createVehicleDocument,
  deleteDriver,
  deleteIncident,
  deleteInspection,
  deleteMaintenance,
  deletePlanActivity,
  deleteRoute,
  deleteRouteAssignment,
  deleteTraining,
  deleteTrip,
  deleteVehicle,
  deleteVehicleDocument,
  getPesvOverview,
  getPesvPlan,
  listDrivers,
  listIncidents,
  listInspections,
  listMaintenance,
  listRoutes,
  listTrainings,
  listTrips,
  listVehicleDocuments,
  listVehicles,
  savePesvPlan,
  updateDriver,
  updateIncident,
  updateInspection,
  updateMaintenance,
  updatePlanActivity,
  updateRoute,
  updateTraining,
  updateTrip,
  updateVehicle,
  updateVehicleDocument,
} from '../../modules/tenant/pesv/service.js';
import {
  createDriverSchema,
  createIncidentSchema,
  createInspectionSchema,
  createMaintenanceSchema,
  createPlanActivitySchema,
  createRouteAssignmentSchema,
  createRouteSchema,
  createTrainingSchema,
  createTripSchema,
  createVehicleDocumentSchema,
  createVehicleSchema,
  pesvIdParamsSchema,
  pesvPlanSchema,
  pesvYearQuerySchema,
  updateDriverSchema,
  updateIncidentSchema,
  updateInspectionSchema,
  updateMaintenanceSchema,
  updatePlanActivitySchema,
  updateRouteSchema,
  updateTrainingSchema,
  updateTripSchema,
  updateVehicleDocumentSchema,
  updateVehicleSchema,
} from '../../modules/tenant/pesv/schemas.js';
import {
  tenantContext,
  tenantDbAnyGuard,
  tenantFeatureGuard,
} from './guards.js';

function actorFrom(request: Parameters<typeof tenantContext>[0]) {
  const ctx = tenantContext(request);
  return {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    requestId: ctx.requestId,
  };
}

function guards(permissions: string[]) {
  const permissionGuard = tenantDbAnyGuard(permissions);
  const featureGuard = tenantFeatureGuard('pesv');
  return {
    preHandler: [permissionGuard.preHandler, featureGuard.preHandler],
  };
}

const readGuards = guards(['sst.read', 'pesv.manage', 'sst.manage']);
const writeGuards = guards(['pesv.manage', 'sst.manage']);

function noStore(reply: FastifyReply) {
  return reply.header('Cache-Control', 'no-store');
}

const pesvRoutes: FastifyPluginAsync = async (app) => {
  app.get('/pesv/overview', readGuards, async (request, reply) => {
    const query = pesvYearQuerySchema.parse(request.query);
    const result = await getPesvOverview(app.db, actorFrom(request), query.year);
    return noStore(reply).send(result);
  });

  /* Plan PESV ------------------------------------------------------------- */
  app.get('/pesv/plan', readGuards, async (request, reply) => {
    const query = pesvYearQuerySchema.parse(request.query);
    const result = await getPesvPlan(app.db, actorFrom(request), query.year);
    return noStore(reply).send(result);
  });

  app.put('/pesv/plan', writeGuards, async (request, reply) => {
    const input = pesvPlanSchema.parse(request.body);
    const result = await savePesvPlan(app.db, actorFrom(request), input);
    return noStore(reply).send(result);
  });

  app.post('/pesv/plan/activities', writeGuards, async (request, reply) => {
    const input = createPlanActivitySchema.parse(request.body);
    const result = await createPlanActivity(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/plan/activities/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updatePlanActivitySchema.parse(request.body);
    const result = await updatePlanActivity(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/plan/activities/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deletePlanActivity(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Conductores ----------------------------------------------------------- */
  app.get('/pesv/drivers', readGuards, async (request, reply) => {
    const items = await listDrivers(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/drivers', writeGuards, async (request, reply) => {
    const input = createDriverSchema.parse(request.body);
    const result = await createDriver(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/drivers/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateDriverSchema.parse(request.body);
    const result = await updateDriver(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/drivers/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteDriver(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Vehículos ------------------------------------------------------------- */
  app.get('/pesv/vehicles', readGuards, async (request, reply) => {
    const items = await listVehicles(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/vehicles', writeGuards, async (request, reply) => {
    const input = createVehicleSchema.parse(request.body);
    const result = await createVehicle(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/vehicles/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateVehicleSchema.parse(request.body);
    const result = await updateVehicle(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/vehicles/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteVehicle(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Documentos vehiculares ------------------------------------------------ */
  app.get('/pesv/vehicle-documents', readGuards, async (request, reply) => {
    const items = await listVehicleDocuments(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/vehicle-documents', writeGuards, async (request, reply) => {
    const input = createVehicleDocumentSchema.parse(request.body);
    const result = await createVehicleDocument(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/vehicle-documents/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateVehicleDocumentSchema.parse(request.body);
    const result = await updateVehicleDocument(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/vehicle-documents/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteVehicleDocument(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Mantenimientos -------------------------------------------------------- */
  app.get('/pesv/maintenance', readGuards, async (request, reply) => {
    const items = await listMaintenance(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/maintenance', writeGuards, async (request, reply) => {
    const input = createMaintenanceSchema.parse(request.body);
    const result = await createMaintenance(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/maintenance/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateMaintenanceSchema.parse(request.body);
    const result = await updateMaintenance(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/maintenance/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteMaintenance(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Inspecciones ---------------------------------------------------------- */
  app.get('/pesv/inspections', readGuards, async (request, reply) => {
    const items = await listInspections(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/inspections', writeGuards, async (request, reply) => {
    const input = createInspectionSchema.parse(request.body);
    const result = await createInspection(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/inspections/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateInspectionSchema.parse(request.body);
    const result = await updateInspection(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/inspections/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteInspection(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Rutas y asignaciones -------------------------------------------------- */
  app.get('/pesv/routes', readGuards, async (request, reply) => {
    const items = await listRoutes(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/routes', writeGuards, async (request, reply) => {
    const input = createRouteSchema.parse(request.body);
    const result = await createRoute(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/routes/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateRouteSchema.parse(request.body);
    const result = await updateRoute(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/routes/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteRoute(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  app.post('/pesv/routes/:id/assignments', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = createRouteAssignmentSchema.parse({
      ...(request.body as Record<string, unknown>),
      route_id: params.id,
    });
    const result = await createRouteAssignment(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.delete('/pesv/route-assignments/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteRouteAssignment(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Viajes ---------------------------------------------------------------- */
  app.get('/pesv/trips', readGuards, async (request, reply) => {
    const items = await listTrips(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/trips', writeGuards, async (request, reply) => {
    const input = createTripSchema.parse(request.body);
    const result = await createTrip(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/trips/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateTripSchema.parse(request.body);
    const result = await updateTrip(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/trips/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteTrip(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Capacitaciones -------------------------------------------------------- */
  app.get('/pesv/trainings', readGuards, async (request, reply) => {
    const items = await listTrainings(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/trainings', writeGuards, async (request, reply) => {
    const input = createTrainingSchema.parse(request.body);
    const result = await createTraining(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/trainings/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateTrainingSchema.parse(request.body);
    const result = await updateTraining(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/trainings/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteTraining(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });

  /* Siniestros viales ----------------------------------------------------- */
  app.get('/pesv/road-incidents', readGuards, async (request, reply) => {
    const items = await listIncidents(app.db, actorFrom(request));
    return noStore(reply).send({ items });
  });

  app.post('/pesv/road-incidents', writeGuards, async (request, reply) => {
    const input = createIncidentSchema.parse(request.body);
    const result = await createIncident(app.db, actorFrom(request), input);
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.patch('/pesv/road-incidents/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const input = updateIncidentSchema.parse(request.body);
    const result = await updateIncident(app.db, actorFrom(request), params.id, input);
    return noStore(reply).send(result);
  });

  app.delete('/pesv/road-incidents/:id', writeGuards, async (request, reply) => {
    const params = pesvIdParamsSchema.parse(request.params);
    const result = await deleteIncident(app.db, actorFrom(request), params.id);
    return noStore(reply).send(result);
  });
};

export default pesvRoutes;
