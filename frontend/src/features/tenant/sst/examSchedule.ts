import type { EmoExam, SstHighRiskCandidate } from '../../api/tenantApi';

function suggestedDate(date: string, months: number) {
  const start = new Date(date + 'T00:00:00Z');
  const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months + 1, 0));
  last.setUTCDate(Math.min(last.getUTCDate(), start.getUTCDate()));
  return last.toISOString().slice(0, 10);
}

export function examSchedule(candidates: SstHighRiskCandidate[], exams: EmoExam[], today: string) {
  const people = new Map<string, SstHighRiskCandidate[]>();
  const history = new Map<string, EmoExam[]>();
  for (const item of candidates) {
    const list = people.get(item.employee_id) ?? [];
    list.push(item);
    people.set(item.employee_id, list);
  }
  for (const exam of exams) {
    if (!exam.employee_id || !people.has(exam.employee_id)) continue;
    const list = history.get(exam.employee_id) ?? [];
    list.push(exam);
    history.set(exam.employee_id, list);
  }
  return [...people.entries()].map(([id, activities]) => {
    const candidate = activities[0]!;
    const records = history.get(id) ?? [];
    const latestPerformed = records.filter(x =>
      x.status === 'finished' && x.performed_date && x.performed_date <= today,
    ).sort((a,b) => b.performed_date!.localeCompare(a.performed_date!) ||
      Date.parse(b.created_at) - Date.parse(a.created_at) || b.id.localeCompare(a.id))[0];
    const open = records.filter(x => x.exam_type === 'periodica' &&
      ['pending','scheduled','performed','pending_result'].includes(x.status));
    const appointment = open.filter(x => ['pending','scheduled'].includes(x.status) &&
      x.scheduled_date && x.scheduled_date >= today)
      .sort((a,b) => a.scheduled_date!.localeCompare(b.scheduled_date!))[0]?.scheduled_date;
    const exit = latestPerformed?.exam_type === 'egreso';
    const months = candidate.periodic_months;
    const recorded = !exit && latestPerformed?.next_exam_date;
    const dueDate = recorded || (!exit && latestPerformed?.performed_date && months && months > 0
      ? suggestedDate(latestPerformed.performed_date, months) : null);
    const canSchedule = !open.length && !!dueDate && dueDate <= today;
    const statusLabel = exit ? 'Revisar egreso' :
      open.some(x => ['performed','pending_result'].includes(x.status)) ? 'Resultado pendiente' :
      appointment ? (dueDate && appointment > dueDate ? 'Cita posterior al plazo' : 'Programado') :
      open.length ? 'Revisar cita abierta' :
      !latestPerformed ? 'Sin examen finalizado' : !dueDate ? 'Revisar periodicidad' :
      canSchedule ? 'Requiere programación' : 'Próximo control';
    return {candidate, activities, latestPerformed, dueDate, appointment, statusLabel, canSchedule,
      source: recorded ? 'Fecha registrada' : dueDate ? 'Sugerencia del profesiograma · ' + months + ' meses' : ''};
  }).sort((a,b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
}
