import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGetPublicTenantPageQuery, useGetPublicVacanciesQuery, useApplyToVacancyMutation, useUploadResumeMutation } from '../api/tenantApi';
import { Brand } from '../../components/Brand';
import { Modal } from '../../components/Modal';
import { queryErrorMessage } from '../../lib/api';

export function TenantPublicPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading, isError } = useGetPublicTenantPageQuery(slug ?? '', { skip: !slug });
  const { data: vacData } = useGetPublicVacanciesQuery(slug ?? '', { skip: !slug });
  const [apply] = useApplyToVacancyMutation();
  const [uploadResume] = useUploadResumeMutation();

  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedVacancy, setSelectedVacancy] = useState<string | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [documentType, setDocumentType] = useState('CC');
  const [documentNumber, setDocumentNumber] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (isLoading) {
    return <main className="auth-shell"><div className="table-loading">Cargando empresa…</div></main>;
  }
  if (isError || !data) {
    return (
      <main className="auth-shell">
        <div className="panel empty-state">
          <h1>Empresa no encontrada</h1>
          <p>No encontramos una página pública para <strong>{slug}</strong>.</p>
          <Link className="button button--primary" to="/">Ir al inicio</Link>
        </div>
      </main>
    );
  }

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVacancy || !slug) return;
    setError(null);
    setSuccess(null);
    try {
      let resumePath: string | null = null;
      if (resumeFile) {
        const up = await uploadResume({ slug }).unwrap();
        const putRes = await fetch(up.signed_url, { method: 'PUT', body: resumeFile, headers: { 'Content-Type': 'application/pdf' } });
        if (!putRes.ok) throw new Error('No se pudo subir el archivo');
        resumePath = up.path;
      }
      await apply({
        slug,
        vacancySlug: selectedVacancy,
        document_type: documentType,
        document_number: documentNumber,
        first_name: firstName,
        last_name: lastName,
        email,
        phone: phone || null,
        resume_path: resumePath,
      }).unwrap();
      setSuccess('Postulación enviada correctamente.');
      setApplyOpen(false);
      setFirstName(''); setLastName(''); setDocumentNumber('');
      setEmail(''); setPhone(''); setResumeFile(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo enviar la postulación.'));
    }
  }

  const vacancies = (vacData?.items ?? []) as { slug: string; title: string; description?: string }[];

  return (
    <main className="auth-shell">
      <section className="auth-hero">
        <Brand />
        <div className="auth-hero-copy">
          <span className="eyebrow">Empresa</span>
          <h1>{data.display_name}</h1>
          {data.description && <p>{data.description}</p>}
          {data.city && <p className="auth-subtitle">{data.city}{data.department ? `, ${data.department}` : ''}</p>}
          {data.login_message && <p className="auth-subtitle">{data.login_message}</p>}
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">Acceso</span>
          <h2>Iniciar sesión</h2>
          <p className="auth-subtitle">Accede con tu cuenta de esta empresa.</p>
          <Link className="button button--primary button--block" to="/login">Iniciar sesión</Link>
        </div>
      </section>

      <section className="panel" style={{ marginTop: '2rem' }}>
        <div className="panel-header"><h2>Vacantes disponibles</h2></div>
        {success && <p className="alert alert--success" role="status">{success}</p>}
        {error && <p className="alert alert--error" role="alert">{error}</p>}
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Vacante</th><th>Acciones</th></tr></thead>
            <tbody>
              {vacancies.map((v) => (
                <tr key={v.slug}>
                  <td>{v.title}</td>
                  <td className="table-actions">
                    <button className="button button--primary button--small" onClick={() => { setSelectedVacancy(v.slug); setApplyOpen(true); }}>
                      Postularse
                    </button>
                  </td>
                </tr>
              ))}
              {vacancies.length === 0 && <tr><td colSpan={2} className="table-empty">No hay vacantes publicadas.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={applyOpen} title="Postularse a la vacante" onClose={() => setApplyOpen(false)}>
        <form className="form-section" onSubmit={handleApply}>
          <div className="form-grid form-grid--two">
            <label className="field"><span>Tipo de documento</span>
              <select className="input" value={documentType} onChange={(e) => setDocumentType(e.target.value)} required>
                <option value="CC">Cédula de ciudadanía</option>
                <option value="CE">Cédula de extranjería</option>
                <option value="NIT">NIT</option>
                <option value="PASSPORT">Pasaporte</option>
                <option value="OTHER">Otro</option>
              </select>
            </label>
            <label className="field"><span>Número de documento</span>
              <input className="input" value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} required />
            </label>
            <label className="field"><span>Nombres</span>
              <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </label>
            <label className="field"><span>Apellidos</span>
              <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            </label>
            <label className="field"><span>Correo</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="field"><span>Teléfono</span>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label className="field field--span-2"><span>Hoja de vida (PDF)</span>
              <input className="input" type="file" accept="application/pdf" onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => setApplyOpen(false)}>Cancelar</button>
            <button type="submit" className="button button--primary">Enviar postulación</button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
