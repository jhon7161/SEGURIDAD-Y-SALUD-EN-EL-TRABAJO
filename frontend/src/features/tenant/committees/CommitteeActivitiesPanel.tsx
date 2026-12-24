import { useState } from 'react';
import type { FormEvent } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly } from '../../../lib/format';
import {
  useCreateCommitteeInspectionMutation,
  useCreateCommitteeMeetingMutation,
  useCreateCommitteeTrainingMutation,
  useCreateUploadUrlMutation,
  useUpdateCommitteeInspectionMutation,
  useUpdateCommitteeMeetingMutation,
  type Committee,
  type CommitteeInspection,
  type CommitteeMeeting,
} from '../../api/tenantApi';
import { uploadFileToSignedUrl } from '../files';
import { OpenFileButton } from '../OpenFileButton';

type ActivityTab = 'meetings' | 'training' | 'inspections';

interface MeetingDraft {
  meeting_date: string;
  start_time: string;
  end_time: string;
  place: string;
  meeting_type: 'ordinary' | 'extraordinary';
  agenda: string;
  topics: string;
  conclusions: string;
  status: 'scheduled' | 'held' | 'cancelled';
  attendee_ids: string[];
}

interface TrainingDraft {
  training_date: string;
  topic: string;
  trainer: string;
  modality: 'presencial' | 'virtual' | 'mixta';
  duration_hours: string;
  participant_count: string;
  notes: string;
}

interface InspectionDraft {
  inspection_date: string;
  scope: string;
  inspector_name: string;
  findings: string;
  risks_identified: string;
  recommendations: string;
  follow_up_date: string;
  status: 'open' | 'closed';
}

const MEETING_STATUS: Record<string, string> = {
  scheduled: 'Programada',
  held: 'Realizada',
  cancelled: 'Cancelada',
};

const MEETING_STATUS_CLASS: Record<string, string> = {
  scheduled: 'badge--committee-nominations',
  held: 'badge--committee-conformed',
  cancelled: 'badge--committee-cancelled',
};

const REQUIREMENT_CLASS: Record<string, string> = {
  complete: 'badge--self-compliant',
  partial: 'badge--self-partial',
  pending: 'badge--self-pending',
};

const REQUIREMENT_LABEL: Record<string, string> = {
  complete: 'Cumple',
  partial: 'En avance',
  pending: 'Pendiente',
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function emptyMeeting(memberIds: string[]): MeetingDraft {
  return {
    meeting_date: todayIso(),
    start_time: '',
    end_time: '',
    place: '',
    meeting_type: 'ordinary',
    agenda: '',
    topics: '',
    conclusions: '',
    status: 'held',
    attendee_ids: memberIds,
  };
}

function emptyTraining(): TrainingDraft {
  return {
    training_date: todayIso(),
    topic: '',
    trainer: '',
    modality: 'presencial',
    duration_hours: '1',
    participant_count: '',
    notes: '',
  };
}

function emptyInspection(): InspectionDraft {
  return {
    inspection_date: todayIso(),
    scope: '',
    inspector_name: '',
    findings: '',
    risks_identified: '',
    recommendations: '',
    follow_up_date: '',
    status: 'open',
  };
}

interface CommitteeActivitiesPanelProps {
  committee: Committee;
  canManage: boolean;
  hideMeetings?: boolean;
  title?: string;
}

export function CommitteeActivitiesPanel({
  committee,
  canManage,
  hideMeetings = false,
  title = 'Reuniones, actas, capacitación e inspecciones',
}: CommitteeActivitiesPanelProps) {
  const memberIds = committee.members.map((member) => member.employee_id);
  const [tab, setTab] = useState<ActivityTab>(
    hideMeetings ? 'training' : 'meetings',
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [meetingOpen, setMeetingOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] =
    useState<CommitteeMeeting | null>(null);
  const [meetingDraft, setMeetingDraft] = useState<MeetingDraft>(
    emptyMeeting(memberIds),
  );

  const [trainingOpen, setTrainingOpen] = useState(false);
  const [trainingDraft, setTrainingDraft] =
    useState<TrainingDraft>(emptyTraining());
  const [trainingFile, setTrainingFile] = useState<File | null>(null);

  const [inspectionOpen, setInspectionOpen] = useState(false);
  const [inspectionDraft, setInspectionDraft] =
    useState<InspectionDraft>(emptyInspection());
  const [inspectionFile, setInspectionFile] = useState<File | null>(null);

  const [createMeeting, createMeetingState] =
    useCreateCommitteeMeetingMutation();
  const [updateMeeting, updateMeetingState] =
    useUpdateCommitteeMeetingMutation();
  const [createTraining, createTrainingState] =
    useCreateCommitteeTrainingMutation();
  const [createInspection, createInspectionState] =
    useCreateCommitteeInspectionMutation();
  const [updateInspection, updateInspectionState] =
    useUpdateCommitteeInspectionMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const compliance = committee.compliance;

  function openNewMeeting() {
    setTab('meetings');
    setEditingMeeting(null);
    setMeetingDraft(emptyMeeting(memberIds));
    setError(null);
    setMeetingOpen(true);
  }

  function openMeeting(meeting: CommitteeMeeting) {
    setEditingMeeting(meeting);
    setMeetingDraft({
      meeting_date: meeting.meeting_date.slice(0, 10),
      start_time: meeting.start_time?.slice(0, 5) ?? '',
      end_time: meeting.end_time?.slice(0, 5) ?? '',
      place: meeting.place ?? '',
      meeting_type: meeting.meeting_type ?? 'ordinary',
      agenda: meeting.agenda,
      topics: meeting.topics ?? '',
      conclusions: meeting.conclusions ?? '',
      status:
        meeting.status === 'cancelled'
          ? 'cancelled'
          : meeting.status === 'scheduled'
            ? 'scheduled'
            : 'held',
      attendee_ids: meeting.attendees.map((attendee) => attendee.employee_id),
    });
    setError(null);
    setMeetingOpen(true);
  }

  function toggleAttendee(employeeId: string) {
    setMeetingDraft((current) => ({
      ...current,
      attendee_ids: current.attendee_ids.includes(employeeId)
        ? current.attendee_ids.filter((id) => id !== employeeId)
        : [...current.attendee_ids, employeeId],
    }));
  }

  async function uploadEvidence(
    purpose: 'committee_training_evidence' | 'committee_inspection_evidence',
    file: File,
  ) {
    const upload = await createUploadUrl({
      purpose,
      committee_id: committee.id,
      file_name: file.name,
      mime_type: 'application/pdf',
      size_bytes: file.size,
    }).unwrap();
    await uploadFileToSignedUrl(upload, file);
    return upload.path;
  }

  async function handleMeetingSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (meetingDraft.agenda.trim().length < 5) {
      setError('Describe el orden del día de la reunión.');
      return;
    }
    try {
      const body = {
        meeting_date: meetingDraft.meeting_date,
        start_time: meetingDraft.start_time || null,
        end_time: meetingDraft.end_time || null,
        place: meetingDraft.place.trim() || null,
        meeting_type: meetingDraft.meeting_type,
        agenda: meetingDraft.agenda.trim(),
        topics: meetingDraft.topics.trim() || null,
        conclusions: meetingDraft.conclusions.trim() || null,
        attendee_employee_ids: meetingDraft.attendee_ids,
      };
      if (editingMeeting) {
        await updateMeeting({
          id: committee.id,
          meetingId: editingMeeting.id,
          body: {
            ...body,
            status: meetingDraft.status,
          },
        }).unwrap();
        setNotice(
          meetingDraft.status === 'held'
            ? 'Reunión actualizada y acta generada.'
            : 'Reunión actualizada.',
        );
      } else {
        await createMeeting({
          id: committee.id,
          body: {
            ...body,
            status:
              meetingDraft.status === 'cancelled'
                ? 'scheduled'
                : meetingDraft.status,
          },
        }).unwrap();
        setNotice(
          meetingDraft.status === 'held'
            ? 'Reunión registrada con su acta.'
            : 'Reunión programada.',
        );
      }
      setMeetingOpen(false);
      setEditingMeeting(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la reunión.'));
    }
  }

  async function handleTrainingSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (trainingDraft.topic.trim().length < 5) {
      setError('Describe el tema de la capacitación.');
      return;
    }
    if (trainingFile && trainingFile.type !== 'application/pdf') {
      setError('El soporte de la capacitación debe ser un PDF.');
      return;
    }
    try {
      let evidencePath: string | null = null;
      if (trainingFile) {
        evidencePath = await uploadEvidence(
          'committee_training_evidence',
          trainingFile,
        );
      }
      await createTraining({
        id: committee.id,
        body: {
          training_date: trainingDraft.training_date,
          topic: trainingDraft.topic.trim(),
          trainer: trainingDraft.trainer.trim() || null,
          modality: trainingDraft.modality,
          duration_hours: Number(trainingDraft.duration_hours) || 0,
          participant_count:
            Number(trainingDraft.participant_count) || 0,
          evidence_path: evidencePath,
          evidence_file_name: trainingFile?.name ?? null,
          notes: trainingDraft.notes.trim() || null,
        },
      }).unwrap();
      setNotice('Capacitación registrada.');
      setTrainingOpen(false);
      setTrainingDraft(emptyTraining());
      setTrainingFile(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la capacitación.'));
    }
  }

  async function handleInspectionSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (inspectionDraft.scope.trim().length < 3) {
      setError('Indica el alcance o lugar de la inspección.');
      return;
    }
    if (inspectionDraft.findings.trim().length < 5) {
      setError('Registra los hallazgos de la inspección.');
      return;
    }
    if (inspectionFile && inspectionFile.type !== 'application/pdf') {
      setError('El soporte de la inspección debe ser un PDF.');
      return;
    }
    try {
      let evidencePath: string | null = null;
      if (inspectionFile) {
        evidencePath = await uploadEvidence(
          'committee_inspection_evidence',
          inspectionFile,
        );
      }
      await createInspection({
        id: committee.id,
        body: {
          inspection_date: inspectionDraft.inspection_date,
          scope: inspectionDraft.scope.trim(),
          inspector_name: inspectionDraft.inspector_name.trim() || null,
          findings: inspectionDraft.findings.trim(),
          risks_identified: inspectionDraft.risks_identified.trim() || null,
          recommendations: inspectionDraft.recommendations.trim() || null,
          follow_up_date: inspectionDraft.follow_up_date || null,
          status: inspectionDraft.status,
          evidence_path: evidencePath,
          evidence_file_name: inspectionFile?.name ?? null,
        },
      }).unwrap();
      setNotice('Inspección registrada.');
      setInspectionOpen(false);
      setInspectionDraft(emptyInspection());
      setInspectionFile(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la inspección.'));
    }
  }

  async function closeInspection(inspection: CommitteeInspection) {
    setError(null);
    try {
      await updateInspection({
        id: committee.id,
        inspectionId: inspection.id,
        body: { status: 'closed' },
      }).unwrap();
      setNotice('Inspección cerrada.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo cerrar la inspección.'));
    }
  }

  const savingMeeting =
    createMeetingState.isLoading || updateMeetingState.isLoading;
  const savingTraining = createTrainingState.isLoading;
  const savingInspection =
    createInspectionState.isLoading || updateInspectionState.isLoading;

  return (
    <section className="committee-section committee-operations">
      <div className="committee-section-heading">
        <div>
          <span className="eyebrow">Operación del comité</span>
          <h3>{title}</h3>
          <p>
            {compliance.meeting_requirement} La frecuencia configurada es{' '}
            <strong>{compliance.meeting_frequency_label}</strong>.
          </p>
        </div>
        <span className="badge badge--none">
          {compliance.meeting_legal_basis}
        </span>
      </div>

      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && !meetingOpen && !trainingOpen && !inspectionOpen && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <div className="committee-operations-top">
        <div
          className="committee-tabs committee-tabs--compact"
          role="tablist"
          aria-label="Actividades del comité"
        >
          {!hideMeetings && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'meetings'}
              className={`committee-tab${tab === 'meetings' ? ' committee-tab--active' : ''}`}
              onClick={() => setTab('meetings')}
            >
              <strong>Reuniones y actas</strong>
              <span>{committee.meetings.length} registrada(s)</span>
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'training'}
            className={`committee-tab${tab === 'training' ? ' committee-tab--active' : ''}`}
            onClick={() => setTab('training')}
          >
            <strong>Capacitación</strong>
            <span>{committee.trainings.length} registrada(s)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'inspections'}
            className={`committee-tab${tab === 'inspections' ? ' committee-tab--active' : ''}`}
            onClick={() => setTab('inspections')}
          >
            <strong>Inspecciones</strong>
            <span>{committee.inspections.length} registrada(s)</span>
          </button>
        </div>
        {canManage && !hideMeetings && (
          <div className="committee-activity-actions">
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openNewMeeting}
            >
              Registrar reunión
            </button>
          </div>
        )}
      </div>

      <div className="committee-compliance">
        <div className="committee-compliance__head">
          <span className="eyebrow">Evaluación</span>
          <h4>Evaluación del funcionamiento del comité</h4>
        </div>
        <div className="committee-compliance-meter">
          <div className="committee-compliance-meter__head">
            <strong>Cumplimiento de reuniones</strong>
            <span>
              {compliance.held_meetings} de {compliance.expected_meetings}{' '}
              ({compliance.meeting_compliance_pct}%)
            </span>
          </div>
          <div
            className="committee-compliance-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={compliance.meeting_compliance_pct}
            aria-label="Cumplimiento de reuniones del comité"
          >
            <span
              style={{
                width: `${Math.min(100, compliance.meeting_compliance_pct)}%`,
              }}
            />
          </div>
          <div className="committee-compliance-facts">
            <span>{compliance.meetings_with_act} acta(s) de reunión</span>
            <span>{compliance.trainings_count} capacitación(es)</span>
            <span>{compliance.inspections_count} inspección(es)</span>
            <span>
              {compliance.period_ended
                ? 'Periodo vencido: programa la renovación.'
                : compliance.next_meeting_date
                  ? `Próxima reunión sugerida: ${formatDateOnly(compliance.next_meeting_date)}`
                  : 'Sin próxima fecha calculada.'}
            </span>
          </div>
        </div>

        <ul className="committee-requirements">
          {compliance.requirements.map((requirement) => (
            <li key={requirement.code}>
              <div>
                <strong>{requirement.label}</strong>
                <span>{requirement.detail}</span>
                <small>{requirement.legal_basis}</small>
              </div>
              <span
                className={`badge ${REQUIREMENT_CLASS[requirement.status] ?? 'badge--none'}`}
              >
                {REQUIREMENT_LABEL[requirement.status] ?? requirement.status}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {tab === 'meetings' && (
        <div className="committee-activity">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Estado</th>
                  <th>Orden del día</th>
                  <th className="table-number">Asistentes</th>
                  <th>Acta</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {committee.meetings.map((meeting) => (
                  <tr key={meeting.id}>
                    <td>
                      <div className="table-primary">
                        {formatDateOnly(meeting.meeting_date)}
                      </div>
                      <div className="table-secondary">
                        {meeting.start_time?.slice(0, 5) ?? 'Sin hora'}
                        {meeting.end_time
                          ? ` - ${meeting.end_time.slice(0, 5)}`
                          : ''}
                        {' · '}
                        {meeting.meeting_type === 'extraordinary'
                          ? 'Extraordinaria'
                          : 'Ordinaria'}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${MEETING_STATUS_CLASS[meeting.status] ?? 'badge--none'}`}
                      >
                        {MEETING_STATUS[meeting.status] ?? meeting.status}
                      </span>
                    </td>
                    <td>
                      <div className="table-primary">{meeting.agenda}</div>
                      <div className="table-secondary">
                        {meeting.place ?? 'Sin lugar registrado'}
                      </div>
                    </td>
                    <td className="table-number">
                      {meeting.attendees.length}
                    </td>
                    <td>
                      {meeting.act_id && meeting.act_number ? (
                        <a
                          className="button button--ghost button--small"
                          href={`#committee-act-${meeting.act_id}`}
                        >
                          {meeting.act_number}
                        </a>
                      ) : (
                        <span className="table-secondary">Sin acta</span>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => openMeeting(meeting)}
                        >
                          Editar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {committee.meetings.length === 0 && (
                  <tr>
                    <td colSpan={canManage ? 6 : 5} className="table-empty">
                      Aún no hay reuniones registradas. Registra la primera
                      reunión para generar su acta.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'training' && (
        <div className="committee-activity">
          {canManage && (
            <div className="committee-activity-actions">
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => {
                  setTrainingDraft(emptyTraining());
                  setTrainingFile(null);
                  setError(null);
                  setTrainingOpen(true);
                }}
              >
                Registrar capacitación
              </button>
            </div>
          )}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tema</th>
                  <th>Facilitador / modalidad</th>
                  <th className="table-number">Horas</th>
                  <th className="table-number">Participantes</th>
                  <th>Soporte</th>
                </tr>
              </thead>
              <tbody>
                {committee.trainings.map((training) => (
                  <tr key={training.id}>
                    <td>{formatDateOnly(training.training_date)}</td>
                    <td>
                      <div className="table-primary">{training.topic}</div>
                      {training.notes && (
                        <div className="table-secondary">{training.notes}</div>
                      )}
                    </td>
                    <td>
                      <div>{training.trainer ?? 'Sin facilitador'}</div>
                      <div className="table-secondary">
                        {training.modality}
                      </div>
                    </td>
                    <td className="table-number">
                      {training.duration_hours}
                    </td>
                    <td className="table-number">
                      {training.participant_count}
                    </td>
                    <td>
                      {training.evidence_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={training.evidence_path}
                          label="Ver soporte"
                          onError={setError}
                        />
                      ) : (
                        <span className="table-secondary">Sin archivo</span>
                      )}
                    </td>
                  </tr>
                ))}
                {committee.trainings.length === 0 && (
                  <tr>
                    <td colSpan={6} className="table-empty">
                      Aún no hay capacitaciones registradas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'inspections' && (
        <div className="committee-activity">
          {canManage && (
            <div className="committee-activity-actions">
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => {
                  setInspectionDraft(emptyInspection());
                  setInspectionFile(null);
                  setError(null);
                  setInspectionOpen(true);
                }}
              >
                Registrar inspección
              </button>
            </div>
          )}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Alcance</th>
                  <th>Hallazgos</th>
                  <th>Estado</th>
                  <th>Seguimiento</th>
                  <th>Soporte</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {committee.inspections.map((inspection) => (
                  <tr key={inspection.id}>
                    <td>{formatDateOnly(inspection.inspection_date)}</td>
                    <td>
                      <div className="table-primary">{inspection.scope}</div>
                      <div className="table-secondary">
                        {inspection.inspector_name ?? 'Sin inspector'}
                      </div>
                    </td>
                    <td>
                      <div className="table-primary">
                        {inspection.findings}
                      </div>
                      {inspection.risks_identified && (
                        <div className="table-secondary">
                          Riesgos: {inspection.risks_identified}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          inspection.status === 'closed'
                            ? 'badge--self-compliant'
                            : 'badge--self-pending'
                        }`}
                      >
                        {inspection.status === 'closed'
                          ? 'Cerrada'
                          : 'Abierta'}
                      </span>
                    </td>
                    <td>
                      {inspection.follow_up_date
                        ? formatDateOnly(inspection.follow_up_date)
                        : 'Sin fecha'}
                    </td>
                    <td>
                      {inspection.evidence_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={inspection.evidence_path}
                          label="Ver soporte"
                          onError={setError}
                        />
                      ) : (
                        <span className="table-secondary">Sin archivo</span>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        {inspection.status === 'open' ? (
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void closeInspection(inspection)}
                            disabled={updateInspectionState.isLoading}
                          >
                            Cerrar
                          </button>
                        ) : (
                          <span className="table-secondary">-</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {committee.inspections.length === 0 && (
                  <tr>
                    <td colSpan={canManage ? 7 : 6} className="table-empty">
                      Aún no hay inspecciones con participación del comité.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <FullScreenView
        open={meetingOpen}
        title={
          editingMeeting ? 'Editar reunión del comité' : 'Registrar reunión'
        }
        eyebrow={committee.type_label}
        wide
        onClose={() => {
          setMeetingOpen(false);
          setEditingMeeting(null);
          setError(null);
        }}
      >
        <form className="form-section" onSubmit={handleMeetingSubmit}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Fecha de la reunión *</span>
              <input
                className="input"
                type="date"
                required
                value={meetingDraft.meeting_date}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    meeting_date: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={meetingDraft.status}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    status: event.target.value as MeetingDraft['status'],
                  })
                }
              >
                <option value="held">Realizada (genera acta)</option>
                <option value="scheduled">Programada</option>
                {editingMeeting && <option value="cancelled">Cancelada</option>}
              </select>
            </label>
            <label className="field">
              <span>Tipo de reunión</span>
              <select
                className="input"
                value={meetingDraft.meeting_type}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    meeting_type: event.target
                      .value as MeetingDraft['meeting_type'],
                  })
                }
              >
                <option value="ordinary">Ordinaria</option>
                <option value="extraordinary">Extraordinaria</option>
              </select>
            </label>
            <label className="field">
              <span>Hora de inicio</span>
              <input
                className="input"
                type="time"
                value={meetingDraft.start_time}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    start_time: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Hora de cierre</span>
              <input
                className="input"
                type="time"
                value={meetingDraft.end_time}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    end_time: event.target.value,
                  })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Lugar o enlace</span>
              <input
                className="input"
                value={meetingDraft.place}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    place: event.target.value,
                  })
                }
                placeholder="Sala de juntas, sede principal o enlace virtual"
              />
            </label>
            <label className="field field--span-2">
              <span>Orden del día *</span>
              <textarea
                className="input"
                rows={4}
                required
                value={meetingDraft.agenda}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    agenda: event.target.value,
                  })
                }
                placeholder="1. Verificación del quórum. 2. Lectura del acta anterior. 3. Temas..."
              />
            </label>
            <label className="field field--span-2">
              <span>Temas tratados</span>
              <textarea
                className="input"
                rows={4}
                value={meetingDraft.topics}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    topics: event.target.value,
                  })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Conclusiones y compromisos</span>
              <textarea
                className="input"
                rows={4}
                value={meetingDraft.conclusions}
                onChange={(event) =>
                  setMeetingDraft({
                    ...meetingDraft,
                    conclusions: event.target.value,
                  })
                }
              />
            </label>
          </div>

          <fieldset className="committee-attendees">
            <legend>Asistentes</legend>
            <p className="committee-help">
              Marca los integrantes que asistieron. El acta se genera con esta
              lista.
            </p>
            <div className="committee-attendee-grid">
              {committee.members.map((member) => (
                <label key={member.id} className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={meetingDraft.attendee_ids.includes(
                      member.employee_id,
                    )}
                    onChange={() => toggleAttendee(member.employee_id)}
                  />
                  <span>
                    {member.employee_name}
                    <small>
                      {member.party === 'employer'
                        ? 'Empleador'
                        : 'Trabajadores'}{' '}
                      · {member.role}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setMeetingOpen(false);
                setEditingMeeting(null);
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={savingMeeting}
            >
              {savingMeeting
                ? 'Guardando...'
                : editingMeeting
                  ? 'Guardar reunión'
                  : 'Registrar reunión'}
            </button>
          </div>
        </form>
      </FullScreenView>

      <FullScreenView
        open={trainingOpen}
        title="Registrar capacitación"
        eyebrow={committee.type_label}
        onClose={() => {
          setTrainingOpen(false);
          setTrainingFile(null);
          setError(null);
        }}
      >
        <form className="form-section" onSubmit={handleTrainingSubmit}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Fecha *</span>
              <input
                className="input"
                type="date"
                required
                value={trainingDraft.training_date}
                onChange={(event) =>
                  setTrainingDraft({
                    ...trainingDraft,
                    training_date: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Modalidad</span>
              <select
                className="input"
                value={trainingDraft.modality}
                onChange={(event) =>
                  setTrainingDraft({
                    ...trainingDraft,
                    modality: event.target.value as TrainingDraft['modality'],
                  })
                }
              >
                <option value="presencial">Presencial</option>
                <option value="virtual">Virtual</option>
                <option value="mixta">Mixta</option>
              </select>
            </label>
            <label className="field field--span-2">
              <span>Tema *</span>
              <input
                className="input"
                required
                value={trainingDraft.topic}
                onChange={(event) =>
                  setTrainingDraft({
                    ...trainingDraft,
                    topic: event.target.value,
                  })
                }
                placeholder="Funciones del comité, prevención de acoso, investigación de accidentes..."
              />
            </label>
            <label className="field">
              <span>Facilitador</span>
              <input
                className="input"
                value={trainingDraft.trainer}
                onChange={(event) =>
                  setTrainingDraft({
                    ...trainingDraft,
                    trainer: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Duración en horas</span>
              <input
                className="input"
                type="number"
                min="0"
                step="0.25"
                value={trainingDraft.duration_hours}
                onChange={(event) =>
                  setTrainingDraft({
                    ...trainingDraft,
                    duration_hours: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Participantes</span>
              <input
                className="input"
                type="number"
                min="0"
                value={trainingDraft.participant_count}
                onChange={(event) =>
                  setTrainingDraft({
                    ...trainingDraft,
                    participant_count: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Soporte en PDF</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setTrainingFile(event.target.files?.[0] ?? null)
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Observaciones</span>
              <textarea
                className="input"
                rows={3}
                value={trainingDraft.notes}
                onChange={(event) =>
                  setTrainingDraft({
                    ...trainingDraft,
                    notes: event.target.value,
                  })
                }
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setTrainingOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={savingTraining}
            >
              {savingTraining ? 'Guardando...' : 'Guardar capacitación'}
            </button>
          </div>
        </form>
      </FullScreenView>

      <FullScreenView
        open={inspectionOpen}
        title="Registrar inspección"
        eyebrow={committee.type_label}
        onClose={() => {
          setInspectionOpen(false);
          setInspectionFile(null);
          setError(null);
        }}
      >
        <form className="form-section" onSubmit={handleInspectionSubmit}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Fecha *</span>
              <input
                className="input"
                type="date"
                required
                value={inspectionDraft.inspection_date}
                onChange={(event) =>
                  setInspectionDraft({
                    ...inspectionDraft,
                    inspection_date: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={inspectionDraft.status}
                onChange={(event) =>
                  setInspectionDraft({
                    ...inspectionDraft,
                    status: event.target.value as InspectionDraft['status'],
                  })
                }
              >
                <option value="open">Abierta</option>
                <option value="closed">Cerrada</option>
              </select>
            </label>
            <label className="field field--span-2">
              <span>Alcance o lugar *</span>
              <input
                className="input"
                required
                value={inspectionDraft.scope}
                onChange={(event) =>
                  setInspectionDraft({
                    ...inspectionDraft,
                    scope: event.target.value,
                  })
                }
                placeholder="Sede, área, puesto de trabajo o proceso inspeccionado"
              />
            </label>
            <label className="field">
              <span>Inspector o acompañante</span>
              <input
                className="input"
                value={inspectionDraft.inspector_name}
                onChange={(event) =>
                  setInspectionDraft({
                    ...inspectionDraft,
                    inspector_name: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Fecha de seguimiento</span>
              <input
                className="input"
                type="date"
                value={inspectionDraft.follow_up_date}
                onChange={(event) =>
                  setInspectionDraft({
                    ...inspectionDraft,
                    follow_up_date: event.target.value,
                  })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Hallazgos *</span>
              <textarea
                className="input"
                rows={4}
                required
                value={inspectionDraft.findings}
                onChange={(event) =>
                  setInspectionDraft({
                    ...inspectionDraft,
                    findings: event.target.value,
                  })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Riesgos identificados</span>
              <textarea
                className="input"
                rows={3}
                value={inspectionDraft.risks_identified}
                onChange={(event) =>
                  setInspectionDraft({
                    ...inspectionDraft,
                    risks_identified: event.target.value,
                  })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Recomendaciones</span>
              <textarea
                className="input"
                rows={3}
                value={inspectionDraft.recommendations}
                onChange={(event) =>
                  setInspectionDraft({
                    ...inspectionDraft,
                    recommendations: event.target.value,
                  })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Soporte en PDF</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setInspectionFile(event.target.files?.[0] ?? null)
                }
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setInspectionOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={savingInspection}
            >
              {savingInspection ? 'Guardando...' : 'Guardar inspección'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}
