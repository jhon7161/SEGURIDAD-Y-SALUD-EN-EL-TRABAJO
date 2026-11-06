-- ============================================================================
-- Perfiles sectoriales SST y catálogo de actividades críticas
-- ============================================================================
-- Los perfiles son sugerencias configurables. No son una afirmación de
-- obligación legal ni sustituyen la evaluación de riesgos, la clasificación
-- de la ARL o la revisión del responsable del SG-SST.
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS sst.critical_activity_catalog (
  code             text PRIMARY KEY CHECK (code ~ '^[A-Z0-9_]+$'),
  name             text NOT NULL,
  measurement_type text,
  frequency        text NOT NULL DEFAULT 'not_defined'
                   CHECK (frequency IN ('monthly','quarterly','semiannual','annual','per_event','not_defined')),
  unit             text,
  description      text,
  source           text NOT NULL DEFAULT 'Catálogo interno configurable',
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sst.activity_profiles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_key text NOT NULL UNIQUE CHECK (profile_key ~ '^[A-Z0-9_]+$'),
  name        text NOT NULL,
  description text NOT NULL,
  source      text NOT NULL DEFAULT 'Perfil sectorial configurable VAMOSTIO',
  source_url  text,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sst.activity_profile_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id  uuid NOT NULL REFERENCES sst.activity_profiles(id) ON DELETE CASCADE,
  match_type  text NOT NULL CHECK (match_type IN ('section','division','class','activity')),
  match_value text NOT NULL,
  priority    smallint NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_type, match_value)
);

CREATE INDEX IF NOT EXISTS idx_activity_profile_rules_lookup
  ON sst.activity_profile_rules (match_type, match_value) WHERE is_active;

CREATE TABLE IF NOT EXISTS sst.activity_profile_hazards (
  profile_id   uuid NOT NULL REFERENCES sst.activity_profiles(id) ON DELETE CASCADE,
  hazard_code  text NOT NULL REFERENCES sst.hazard_catalog(code) ON DELETE CASCADE,
  is_primary   boolean NOT NULL DEFAULT false,
  notes        text,
  PRIMARY KEY (profile_id, hazard_code)
);

CREATE TABLE IF NOT EXISTS sst.activity_profile_epp (
  profile_id uuid NOT NULL REFERENCES sst.activity_profiles(id) ON DELETE CASCADE,
  epp_code   text NOT NULL,
  notes      text,
  PRIMARY KEY (profile_id, epp_code)
);

CREATE TABLE IF NOT EXISTS sst.activity_profile_exams (
  profile_id       uuid NOT NULL REFERENCES sst.activity_profiles(id) ON DELETE CASCADE,
  exam_code        text NOT NULL REFERENCES sst.paraclinical_catalog(code) ON DELETE CASCADE,
  frequency_months integer CHECK (frequency_months IS NULL OR frequency_months > 0),
  notes            text,
  PRIMARY KEY (profile_id, exam_code)
);

CREATE TABLE IF NOT EXISTS sst.activity_profile_critical_activities (
  profile_id    uuid NOT NULL REFERENCES sst.activity_profiles(id) ON DELETE CASCADE,
  activity_code text NOT NULL REFERENCES sst.critical_activity_catalog(code) ON DELETE CASCADE,
  notes         text,
  PRIMARY KEY (profile_id, activity_code)
);

CREATE TABLE IF NOT EXISTS sst.activity_profile_standards (
  profile_id    uuid NOT NULL REFERENCES sst.activity_profiles(id) ON DELETE CASCADE,
  standard_code text NOT NULL REFERENCES sst.standards_catalog(code) ON DELETE CASCADE,
  priority      smallint NOT NULL DEFAULT 0,
  notes         text,
  PRIMARY KEY (profile_id, standard_code)
);

COMMENT ON TABLE sst.activity_profiles IS
  'Perfiles sectoriales configurables que traducen una actividad CIIU en sugerencias SST.';
COMMENT ON TABLE sst.activity_profile_rules IS
  'Regla única por sección, división, clase o actividad; la más específica gana en la resolución.';

-- Catálogo configurable de actividades críticas
INSERT INTO sst.critical_activity_catalog
  (code, name, measurement_type, frequency, unit, description, source)
VALUES
  ('HEIGHTS', 'Trabajo en alturas', 'Inspección del sistema de acceso y protección contra caídas', 'annual', 'null', 'Trabajo a 1,50 m o más, o con riesgo de caída.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('CONFINED_SPACES', 'Espacios confinados', 'Medición de atmósfera antes y durante el ingreso', 'per_event', '%LEL / %O2 / ppm', 'Ingreso a espacios con ventilación limitada.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('IONIZING_RADIATION', 'Radiaciones ionizantes', 'Dosimetría personal', 'monthly', 'mSv', 'Exposición a rayos X, gamma u otras fuentes ionizantes.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('HAZARDOUS_CHEMICALS', 'Sustancias químicas peligrosas', 'Monitoreo ambiental y vigilancia médica', 'annual', 'ppm / mg/m3', 'Sustancias carcinógenas, corrosivas o de toxicidad aguda.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('NOISE', 'Ruido ocupacional', 'Sonometría y audiometría', 'annual', 'dB(A)', 'Ruido continuo, intermitente o de impacto.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('VIBRATION', 'Vibración ocupacional', 'Medición mano-brazo o cuerpo completo', 'annual', 'm/s2', 'Vibración transmitida al cuerpo o a las extremidades.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('HEAT', 'Estrés térmico por calor', 'Medición WBGT', 'annual', '°C', 'Trabajo con calor, hornos, fundición o intemperie.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('BIOLOGICAL', 'Riesgo biológico', 'Vigilancia epidemiológica', 'annual', 'null', 'Exposición a virus, bacterias, hongos, parásitos o fluidos.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('ELECTRICAL', 'Riesgo eléctrico', 'Inspección, termografía y pruebas de aislamiento', 'annual', 'null', 'Contacto con energía eléctrica o arcos eléctricos.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('DRIVING', 'Conducción de vehículos', 'Revisión técnico-mecánica y aptitud psicofísica', 'annual', 'null', 'Operación de vehículos en vía pública o interna.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('UNDERGROUND_MINING', 'Minería subterránea', 'Ventilación, gases y sostenimiento', 'monthly', 'null', 'Trabajo bajo tierra con atmósferas y sostenimiento.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('DIVING', 'Buceo', 'Aptitud y control de presión', 'annual', 'null', 'Trabajo sumergido con presión ambiental.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('PSYCHOSOCIAL', 'Riesgo psicosocial', 'Evaluación de factores psicosociales', 'annual', 'null', 'Carga mental, violencia, acoso o jornadas.', 'Catálogo interno configurable; validar con el responsable SST.'),
  ('ERGONOMIC', 'Carga biomecánica', 'Evaluación ergonómica del puesto', 'annual', 'null', 'Posturas, movimientos repetitivos o manipulación de cargas.', 'Catálogo interno configurable; validar con el responsable SST.')
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name, measurement_type = EXCLUDED.measurement_type,
  frequency = EXCLUDED.frequency, unit = EXCLUDED.unit,
  description = EXCLUDED.description, source = EXCLUDED.source,
  is_active = true, updated_at = now();

-- Perfiles sectoriales
INSERT INTO sst.activity_profiles (profile_key, name, description, source) VALUES
  ('A_AGRO', 'Agricultura, ganadería, silvicultura y pesca', 'Perfil sugerido para actividades agropecuarias y forestales. Prioriza riesgo biológico, químico, biomecánico, maquinaria y trabajo a la intemperie.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('B_MINING', 'Minería y canteras', 'Perfil sugerido para minería y canteras. Prioriza atmósferas peligrosas, sílice, ruido, vibración, sostenimiento, explosivos y espacios confinados.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('C_MANUFACTURING', 'Industrias manufactureras', 'Perfil sugerido para manufactura. Prioriza maquinaria, ruido, vibración, químicos, ergonomía, incendio y electricidad.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('C_CHEMICAL', 'Fabricación de sustancias y productos químicos', 'Perfil sugerido para la división 20. Prioriza exposición química, incendio, explosión, ventilación y vigilancia médica.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('D_ENERGY', 'Suministro de electricidad, gas, vapor y aire acondicionado', 'Perfil sugerido para energía y servicios públicos. Prioriza riesgo eléctrico, alturas, espacios confinados, calor y emergencias.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('E_WATER_WASTE', 'Agua, saneamiento y gestión de residuos', 'Perfil sugerido para agua, alcantarillado, residuos y saneamiento. Prioriza riesgo biológico, químico, espacios confinados y atmósferas peligrosas.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('F_CONSTRUCTION', 'Construcción', 'Perfil sugerido para construcción y obras civiles. Prioriza alturas, espacios confinados, eléctrico, ruido, sílice, maquinaria y ergonomía.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('G_TRADE', 'Comercio al por mayor y al por menor', 'Perfil sugerido para comercio y almacenamiento. Prioriza ergonomía, manipulación de cargas, locativo, ruido y trabajo en bodega.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('H_TRANSPORT', 'Transporte y almacenamiento', 'Perfil sugerido para transporte. Prioriza tránsito, fatiga, ruido, vibración, cargue, químicos y emergencias viales.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('I_HOSPITALITY', 'Alojamiento y servicios de comida', 'Perfil sugerido para hotelería y alimentos. Prioriza calor, cortes, quemaduras, químicos de limpieza, biológico y ergonomía.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('I_FOOD', 'Preparación y servicio de alimentos', 'Perfil sugerido para la división 56. Prioriza calor, cortes, quemaduras, biológico, químicos de limpieza y ergonomía.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('J_INFO', 'Información y comunicaciones', 'Perfil sugerido para oficinas, medios y comunicaciones. Prioriza ergonomía, carga mental, visual y pausas activas.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('J_IT', 'Tecnología y servicios de información', 'Perfil sugerido para la división 62. Prioriza ergonomía, carga mental, trabajo remoto, visual y pausas activas.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('K_FINANCE', 'Actividades financieras y de seguros', 'Perfil sugerido para servicios financieros. Prioriza ergonomía, carga mental, atención al público y seguridad locativa.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('L_REAL_ESTATE', 'Actividades inmobiliarias', 'Perfil sugerido para actividades inmobiliarias. Prioriza ergonomía, visits a inmuebles, alturas y seguridad locativa.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('M_PROFESSIONAL', 'Actividades profesionales, científicas y técnicas', 'Perfil sugerido para servicios profesionales y técnicos. Prioriza ergonomía, trabajo de campo, químicos de laboratorio y desplazamientos.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('N_ADMIN_SUPPORT', 'Servicios administrativos y de apoyo', 'Perfil sugerido para servicios administrativos, limpieza y apoyo. Prioriza ergonomía, químicos, biológico y trabajo repetitivo.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('O_PUBLIC', 'Administración pública y defensa', 'Perfil sugerido para administración pública. Prioriza ergonomía, carga mental, atención al público, desplazamientos y emergencias.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('P_EDUCATION', 'Educación', 'Perfil sugerido para instituciones educativas. Prioriza carga mental, biológico, laboratorios, talleres, deportes y emergencias.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('Q_HEALTH', 'Atención de la salud humana y asistencia social', 'Perfil sugerido para salud. Prioriza biológico, radiaciones ionizantes, químicos, ergonomía, turnos y emergencias.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('R_ARTS', 'Actividades artísticas, de entretenimiento y recreación', 'Perfil sugerido para artes y recreación. Prioriza alturas, ruido, eléctrico, espacios confinados, público y emergencias.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('S_OTHER_SERVICES', 'Otras actividades de servicios', 'Perfil sugerido para servicios personales y reparaciones. Prioriza químicos, biológico, ergonomía, herramientas y locativo.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('T_HOUSEHOLDS', 'Hogares empleadores', 'Perfil sugerido para personal doméstico y hogares empleadores. Prioriza químicos, biológico, ergonomía, caídas y electrodomésticos.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.'),
  ('U_EXTRATERRITORIAL', 'Organizaciones y entidades extraterritoriales', 'Perfil sugerido para oficinas y representaciones. Prioriza ergonomía, carga mental, visual y seguridad locativa.', 'Perfil sectorial configurable VAMOSTIO; validar con el responsable SST y la ARL.')
ON CONFLICT (profile_key) DO UPDATE SET
  name = EXCLUDED.name, description = EXCLUDED.description,
  source = EXCLUDED.source, is_active = true, updated_at = now();

INSERT INTO sst.activity_profile_rules (profile_id, match_type, match_value, priority)
SELECT p.id, v.match_type, v.match_value, v.priority
FROM sst.activity_profiles p
JOIN (VALUES
  ('A_AGRO', 'section', 'A', 10),
  ('B_MINING', 'section', 'B', 10),
  ('C_MANUFACTURING', 'section', 'C', 10),
  ('D_ENERGY', 'section', 'D', 10),
  ('E_WATER_WASTE', 'section', 'E', 10),
  ('F_CONSTRUCTION', 'section', 'F', 10),
  ('G_TRADE', 'section', 'G', 10),
  ('H_TRANSPORT', 'section', 'H', 10),
  ('I_HOSPITALITY', 'section', 'I', 10),
  ('J_INFO', 'section', 'J', 10),
  ('K_FINANCE', 'section', 'K', 10),
  ('L_REAL_ESTATE', 'section', 'L', 10),
  ('M_PROFESSIONAL', 'section', 'M', 10),
  ('N_ADMIN_SUPPORT', 'section', 'N', 10),
  ('O_PUBLIC', 'section', 'O', 10),
  ('P_EDUCATION', 'section', 'P', 10),
  ('Q_HEALTH', 'section', 'Q', 10),
  ('R_ARTS', 'section', 'R', 10),
  ('S_OTHER_SERVICES', 'section', 'S', 10),
  ('T_HOUSEHOLDS', 'section', 'T', 10),
  ('U_EXTRATERRITORIAL', 'section', 'U', 10),
  ('C_CHEMICAL', 'division', '20', 20),
  ('I_FOOD', 'division', '56', 20),
  ('J_IT', 'division', '62', 20),
  ('Q_HEALTH', 'division', '86', 20),
  ('F_CONSTRUCTION', 'division', '41', 20),
  ('F_CONSTRUCTION', 'division', '42', 20),
  ('F_CONSTRUCTION', 'division', '43', 20),
  ('B_MINING', 'division', '05', 20),
  ('B_MINING', 'division', '06', 20),
  ('B_MINING', 'division', '07', 20),
  ('B_MINING', 'division', '08', 20),
  ('B_MINING', 'division', '09', 20),
  ('H_TRANSPORT', 'division', '49', 20),
  ('P_EDUCATION', 'division', '85', 20),
  ('A_AGRO', 'division', '01', 20),
  ('A_AGRO', 'division', '02', 20),
  ('A_AGRO', 'division', '03', 20)
) AS v(profile_key, match_type, match_value, priority) ON v.profile_key = p.profile_key
ON CONFLICT (match_type, match_value) DO UPDATE SET
  profile_id = EXCLUDED.profile_id, priority = EXCLUDED.priority, is_active = true;

INSERT INTO sst.activity_profile_hazards (profile_id, hazard_code, is_primary, notes)
SELECT p.id, v.hazard_code, v.is_primary, v.notes
FROM sst.activity_profiles p
JOIN (VALUES
  ('A_AGRO', 'BIO-01', true, null),
  ('A_AGRO', 'BIO-03', false, null),
  ('A_AGRO', 'FIS-01', false, null),
  ('A_AGRO', 'FIS-03', false, null),
  ('A_AGRO', 'FIS-04', false, null),
  ('A_AGRO', 'QUI-01', false, null),
  ('A_AGRO', 'QUI-02', false, null),
  ('A_AGRO', 'QUI-06', false, null),
  ('A_AGRO', 'BIO-M01', false, null),
  ('A_AGRO', 'BIO-M03', false, null),
  ('A_AGRO', 'SEG-01', false, null),
  ('A_AGRO', 'SEG-06', false, null),
  ('A_AGRO', 'PSI-03', false, null),
  ('B_MINING', 'FIS-01', true, null),
  ('B_MINING', 'FIS-03', false, null),
  ('B_MINING', 'FIS-04', false, null),
  ('B_MINING', 'FIS-07', false, null),
  ('B_MINING', 'QUI-01', true, null),
  ('B_MINING', 'QUI-03', false, null),
  ('B_MINING', 'QUI-07', false, null),
  ('B_MINING', 'SEG-01', false, null),
  ('B_MINING', 'SEG-02', false, null),
  ('B_MINING', 'SEG-05', true, null),
  ('B_MINING', 'SEG-07', false, null),
  ('B_MINING', 'BIO-M01', false, null),
  ('B_MINING', 'PSI-03', false, null),
  ('C_MANUFACTURING', 'FIS-01', true, null),
  ('C_MANUFACTURING', 'FIS-03', false, null),
  ('C_MANUFACTURING', 'FIS-04', false, null),
  ('C_MANUFACTURING', 'QUI-01', false, null),
  ('C_MANUFACTURING', 'QUI-02', false, null),
  ('C_MANUFACTURING', 'QUI-04', false, null),
  ('C_MANUFACTURING', 'QUI-06', false, null),
  ('C_MANUFACTURING', 'QUI-07', false, null),
  ('C_MANUFACTURING', 'BIO-M01', false, null),
  ('C_MANUFACTURING', 'BIO-M02', false, null),
  ('C_MANUFACTURING', 'BIO-M03', false, null),
  ('C_MANUFACTURING', 'SEG-01', true, null),
  ('C_MANUFACTURING', 'SEG-02', false, null),
  ('C_MANUFACTURING', 'SEG-07', false, null),
  ('C_MANUFACTURING', 'PSI-03', false, null),
  ('C_CHEMICAL', 'QUI-01', true, null),
  ('C_CHEMICAL', 'QUI-02', true, null),
  ('C_CHEMICAL', 'QUI-03', true, null),
  ('C_CHEMICAL', 'QUI-04', true, null),
  ('C_CHEMICAL', 'QUI-05', true, null),
  ('C_CHEMICAL', 'QUI-06', true, null),
  ('C_CHEMICAL', 'QUI-07', true, null),
  ('C_CHEMICAL', 'FIS-01', false, null),
  ('C_CHEMICAL', 'FIS-03', false, null),
  ('C_CHEMICAL', 'SEG-07', true, null),
  ('C_CHEMICAL', 'BIO-M01', false, null),
  ('C_CHEMICAL', 'PSI-03', false, null),
  ('D_ENERGY', 'SEG-02', true, null),
  ('D_ENERGY', 'SEG-04', true, null),
  ('D_ENERGY', 'SEG-05', true, null),
  ('D_ENERGY', 'SEG-07', false, null),
  ('D_ENERGY', 'FIS-01', false, null),
  ('D_ENERGY', 'FIS-03', false, null),
  ('D_ENERGY', 'QUI-03', false, null),
  ('D_ENERGY', 'PSI-03', false, null),
  ('D_ENERGY', 'BIO-M01', false, null),
  ('E_WATER_WASTE', 'BIO-01', true, null),
  ('E_WATER_WASTE', 'BIO-02', false, null),
  ('E_WATER_WASTE', 'BIO-03', false, null),
  ('E_WATER_WASTE', 'BIO-04', false, null),
  ('E_WATER_WASTE', 'BIO-05', true, null),
  ('E_WATER_WASTE', 'QUI-01', false, null),
  ('E_WATER_WASTE', 'QUI-02', false, null),
  ('E_WATER_WASTE', 'QUI-03', false, null),
  ('E_WATER_WASTE', 'QUI-06', false, null),
  ('E_WATER_WASTE', 'FIS-01', false, null),
  ('E_WATER_WASTE', 'FIS-03', false, null),
  ('E_WATER_WASTE', 'SEG-05', true, null),
  ('E_WATER_WASTE', 'SEG-03', false, null),
  ('E_WATER_WASTE', 'BIO-M01', false, null),
  ('E_WATER_WASTE', 'BIO-M03', false, null),
  ('E_WATER_WASTE', 'PSI-03', false, null),
  ('F_CONSTRUCTION', 'SEG-01', true, null),
  ('F_CONSTRUCTION', 'SEG-02', true, null),
  ('F_CONSTRUCTION', 'SEG-03', false, null),
  ('F_CONSTRUCTION', 'SEG-04', true, null),
  ('F_CONSTRUCTION', 'SEG-05', true, null),
  ('F_CONSTRUCTION', 'SEG-07', false, null),
  ('F_CONSTRUCTION', 'FIS-01', false, null),
  ('F_CONSTRUCTION', 'FIS-03', false, null),
  ('F_CONSTRUCTION', 'FIS-04', false, null),
  ('F_CONSTRUCTION', 'QUI-01', true, null),
  ('F_CONSTRUCTION', 'QUI-07', false, null),
  ('F_CONSTRUCTION', 'BIO-M01', false, null),
  ('F_CONSTRUCTION', 'BIO-M03', false, null),
  ('F_CONSTRUCTION', 'PSI-03', false, null),
  ('G_TRADE', 'BIO-M01', true, null),
  ('G_TRADE', 'BIO-M02', false, null),
  ('G_TRADE', 'BIO-M03', true, null),
  ('G_TRADE', 'SEG-01', false, null),
  ('G_TRADE', 'SEG-03', false, null),
  ('G_TRADE', 'FIS-01', false, null),
  ('G_TRADE', 'FIS-02', false, null),
  ('G_TRADE', 'PSI-01', false, null),
  ('G_TRADE', 'PSI-04', false, null),
  ('H_TRANSPORT', 'SEG-06', true, null),
  ('H_TRANSPORT', 'SEG-01', false, null),
  ('H_TRANSPORT', 'SEG-03', false, null),
  ('H_TRANSPORT', 'FIS-01', false, null),
  ('H_TRANSPORT', 'FIS-04', false, null),
  ('H_TRANSPORT', 'QUI-02', false, null),
  ('H_TRANSPORT', 'QUI-03', false, null),
  ('H_TRANSPORT', 'BIO-M01', false, null),
  ('H_TRANSPORT', 'BIO-M02', false, null),
  ('H_TRANSPORT', 'PSI-03', true, null),
  ('I_HOSPITALITY', 'BIO-01', false, null),
  ('I_HOSPITALITY', 'BIO-02', false, null),
  ('I_HOSPITALITY', 'QUI-06', true, null),
  ('I_HOSPITALITY', 'FIS-01', false, null),
  ('I_HOSPITALITY', 'FIS-03', true, null),
  ('I_HOSPITALITY', 'BIO-M01', false, null),
  ('I_HOSPITALITY', 'BIO-M02', false, null),
  ('I_HOSPITALITY', 'BIO-M03', false, null),
  ('I_HOSPITALITY', 'SEG-01', true, null),
  ('I_HOSPITALITY', 'SEG-03', false, null),
  ('I_HOSPITALITY', 'PSI-03', false, null),
  ('I_FOOD', 'BIO-01', false, null),
  ('I_FOOD', 'BIO-02', false, null),
  ('I_FOOD', 'BIO-03', false, null),
  ('I_FOOD', 'QUI-06', true, null),
  ('I_FOOD', 'FIS-01', false, null),
  ('I_FOOD', 'FIS-03', true, null),
  ('I_FOOD', 'BIO-M01', false, null),
  ('I_FOOD', 'BIO-M02', false, null),
  ('I_FOOD', 'BIO-M03', false, null),
  ('I_FOOD', 'SEG-01', true, null),
  ('I_FOOD', 'SEG-03', false, null),
  ('I_FOOD', 'PSI-03', false, null),
  ('J_INFO', 'PSI-01', true, null),
  ('J_INFO', 'PSI-04', false, null),
  ('J_INFO', 'BIO-M01', true, null),
  ('J_INFO', 'BIO-M02', false, null),
  ('J_INFO', 'FIS-02', false, null),
  ('J_IT', 'PSI-01', true, null),
  ('J_IT', 'PSI-03', false, null),
  ('J_IT', 'PSI-04', false, null),
  ('J_IT', 'BIO-M01', true, null),
  ('J_IT', 'BIO-M02', false, null),
  ('J_IT', 'FIS-02', false, null),
  ('K_FINANCE', 'PSI-01', true, null),
  ('K_FINANCE', 'PSI-02', false, null),
  ('K_FINANCE', 'PSI-04', false, null),
  ('K_FINANCE', 'BIO-M01', true, null),
  ('K_FINANCE', 'FIS-02', false, null),
  ('K_FINANCE', 'SEG-03', false, null),
  ('L_REAL_ESTATE', 'PSI-01', false, null),
  ('L_REAL_ESTATE', 'PSI-04', false, null),
  ('L_REAL_ESTATE', 'BIO-M01', true, null),
  ('L_REAL_ESTATE', 'FIS-02', false, null),
  ('L_REAL_ESTATE', 'SEG-03', false, null),
  ('L_REAL_ESTATE', 'SEG-04', true, null),
  ('M_PROFESSIONAL', 'PSI-01', true, null),
  ('M_PROFESSIONAL', 'BIO-M01', true, null),
  ('M_PROFESSIONAL', 'BIO-M02', false, null),
  ('M_PROFESSIONAL', 'FIS-02', false, null),
  ('M_PROFESSIONAL', 'SEG-06', false, null),
  ('M_PROFESSIONAL', 'QUI-06', false, null),
  ('M_PROFESSIONAL', 'BIO-01', false, null),
  ('N_ADMIN_SUPPORT', 'PSI-01', false, null),
  ('N_ADMIN_SUPPORT', 'PSI-04', false, null),
  ('N_ADMIN_SUPPORT', 'BIO-M01', true, null),
  ('N_ADMIN_SUPPORT', 'BIO-M02', false, null),
  ('N_ADMIN_SUPPORT', 'BIO-M03', false, null),
  ('N_ADMIN_SUPPORT', 'QUI-06', true, null),
  ('N_ADMIN_SUPPORT', 'BIO-01', false, null),
  ('N_ADMIN_SUPPORT', 'BIO-02', false, null),
  ('N_ADMIN_SUPPORT', 'BIO-03', false, null),
  ('N_ADMIN_SUPPORT', 'SEG-03', false, null),
  ('O_PUBLIC', 'PSI-01', true, null),
  ('O_PUBLIC', 'PSI-02', false, null),
  ('O_PUBLIC', 'PSI-04', false, null),
  ('O_PUBLIC', 'BIO-M01', true, null),
  ('O_PUBLIC', 'FIS-02', false, null),
  ('O_PUBLIC', 'SEG-03', false, null),
  ('O_PUBLIC', 'SEG-06', false, null),
  ('P_EDUCATION', 'PSI-01', true, null),
  ('P_EDUCATION', 'PSI-02', false, null),
  ('P_EDUCATION', 'PSI-04', false, null),
  ('P_EDUCATION', 'FIS-01', false, null),
  ('P_EDUCATION', 'FIS-02', false, null),
  ('P_EDUCATION', 'BIO-01', false, null),
  ('P_EDUCATION', 'BIO-02', false, null),
  ('P_EDUCATION', 'BIO-03', false, null),
  ('P_EDUCATION', 'BIO-M01', false, null),
  ('P_EDUCATION', 'SEG-03', false, null),
  ('P_EDUCATION', 'SEG-04', false, null),
  ('Q_HEALTH', 'BIO-01', true, null),
  ('Q_HEALTH', 'BIO-02', true, null),
  ('Q_HEALTH', 'BIO-03', false, null),
  ('Q_HEALTH', 'BIO-04', false, null),
  ('Q_HEALTH', 'BIO-05', true, null),
  ('Q_HEALTH', 'FIS-05', true, null),
  ('Q_HEALTH', 'FIS-06', false, null),
  ('Q_HEALTH', 'QUI-02', false, null),
  ('Q_HEALTH', 'QUI-03', false, null),
  ('Q_HEALTH', 'QUI-06', false, null),
  ('Q_HEALTH', 'QUI-07', false, null),
  ('Q_HEALTH', 'BIO-M01', false, null),
  ('Q_HEALTH', 'BIO-M02', false, null),
  ('Q_HEALTH', 'BIO-M03', false, null),
  ('Q_HEALTH', 'PSI-01', false, null),
  ('Q_HEALTH', 'PSI-02', false, null),
  ('Q_HEALTH', 'PSI-03', true, null),
  ('Q_HEALTH', 'SEG-01', false, null),
  ('Q_HEALTH', 'SEG-03', false, null),
  ('R_ARTS', 'FIS-01', true, null),
  ('R_ARTS', 'FIS-02', false, null),
  ('R_ARTS', 'SEG-01', false, null),
  ('R_ARTS', 'SEG-04', true, null),
  ('R_ARTS', 'SEG-05', false, null),
  ('R_ARTS', 'SEG-07', false, null),
  ('R_ARTS', 'BIO-M01', false, null),
  ('R_ARTS', 'PSI-01', false, null),
  ('R_ARTS', 'PSI-03', false, null),
  ('S_OTHER_SERVICES', 'QUI-06', true, null),
  ('S_OTHER_SERVICES', 'BIO-01', false, null),
  ('S_OTHER_SERVICES', 'BIO-02', false, null),
  ('S_OTHER_SERVICES', 'BIO-03', false, null),
  ('S_OTHER_SERVICES', 'BIO-M01', true, null),
  ('S_OTHER_SERVICES', 'BIO-M02', false, null),
  ('S_OTHER_SERVICES', 'SEG-01', false, null),
  ('S_OTHER_SERVICES', 'SEG-03', false, null),
  ('S_OTHER_SERVICES', 'PSI-01', false, null),
  ('T_HOUSEHOLDS', 'QUI-06', true, null),
  ('T_HOUSEHOLDS', 'BIO-01', false, null),
  ('T_HOUSEHOLDS', 'BIO-02', false, null),
  ('T_HOUSEHOLDS', 'BIO-03', false, null),
  ('T_HOUSEHOLDS', 'BIO-M01', true, null),
  ('T_HOUSEHOLDS', 'BIO-M02', false, null),
  ('T_HOUSEHOLDS', 'BIO-M03', false, null),
  ('T_HOUSEHOLDS', 'SEG-01', false, null),
  ('T_HOUSEHOLDS', 'SEG-03', false, null),
  ('T_HOUSEHOLDS', 'PSI-03', false, null),
  ('U_EXTRATERRITORIAL', 'PSI-01', true, null),
  ('U_EXTRATERRITORIAL', 'PSI-04', false, null),
  ('U_EXTRATERRITORIAL', 'BIO-M01', true, null),
  ('U_EXTRATERRITORIAL', 'BIO-M02', false, null),
  ('U_EXTRATERRITORIAL', 'FIS-02', false, null),
  ('U_EXTRATERRITORIAL', 'SEG-03', false, null)
) AS v(profile_key, hazard_code, is_primary, notes) ON v.profile_key = p.profile_key
ON CONFLICT (profile_id, hazard_code) DO UPDATE SET
  is_primary = EXCLUDED.is_primary, notes = EXCLUDED.notes;

INSERT INTO sst.activity_profile_epp (profile_id, epp_code, notes)
SELECT p.id, v.epp_code, v.notes
FROM sst.activity_profiles p
JOIN (VALUES
  ('A_AGRO', 'EPP-BOTAS', null),
  ('A_AGRO', 'EPP-GUANTES', null),
  ('A_AGRO', 'EPP-GAFAS', null),
  ('A_AGRO', 'EPP-RESPIRADOR', null),
  ('A_AGRO', 'EPP-AUDITIVO', null),
  ('A_AGRO', 'EPP-CASCO', null),
  ('A_AGRO', 'EPP-CHALECO', null),
  ('B_MINING', 'EPP-CASCO', null),
  ('B_MINING', 'EPP-GAFAS', null),
  ('B_MINING', 'EPP-AUDITIVO', null),
  ('B_MINING', 'EPP-RESPIRADOR', null),
  ('B_MINING', 'EPP-GUANTES', null),
  ('B_MINING', 'EPP-BOTAS', null),
  ('B_MINING', 'EPP-CHALECO', null),
  ('B_MINING', 'EPP-ARNES', null),
  ('B_MINING', 'EPP-DIELECTRICO', null),
  ('C_MANUFACTURING', 'EPP-CASCO', null),
  ('C_MANUFACTURING', 'EPP-GAFAS', null),
  ('C_MANUFACTURING', 'EPP-AUDITIVO', null),
  ('C_MANUFACTURING', 'EPP-RESPIRADOR', null),
  ('C_MANUFACTURING', 'EPP-GUANTES', null),
  ('C_MANUFACTURING', 'EPP-BOTAS', null),
  ('C_MANUFACTURING', 'EPP-CHALECO', null),
  ('C_CHEMICAL', 'EPP-GAFAS', null),
  ('C_CHEMICAL', 'EPP-RESPIRADOR', null),
  ('C_CHEMICAL', 'EPP-GUANTES', null),
  ('C_CHEMICAL', 'EPP-BOTAS', null),
  ('C_CHEMICAL', 'EPP-CHALECO', null),
  ('C_CHEMICAL', 'EPP-AUDITIVO', null),
  ('D_ENERGY', 'EPP-DIELECTRICO', null),
  ('D_ENERGY', 'EPP-CASCO', null),
  ('D_ENERGY', 'EPP-GAFAS', null),
  ('D_ENERGY', 'EPP-GUANTES', null),
  ('D_ENERGY', 'EPP-BOTAS', null),
  ('D_ENERGY', 'EPP-ARNES', null),
  ('D_ENERGY', 'EPP-AUDITIVO', null),
  ('D_ENERGY', 'EPP-CHALECO', null),
  ('E_WATER_WASTE', 'EPP-GUANTES', null),
  ('E_WATER_WASTE', 'EPP-BOTAS', null),
  ('E_WATER_WASTE', 'EPP-RESPIRADOR', null),
  ('E_WATER_WASTE', 'EPP-GAFAS', null),
  ('E_WATER_WASTE', 'EPP-CHALECO', null),
  ('E_WATER_WASTE', 'EPP-CASCO', null),
  ('E_WATER_WASTE', 'EPP-AUDITIVO', null),
  ('F_CONSTRUCTION', 'EPP-CASCO', null),
  ('F_CONSTRUCTION', 'EPP-ARNES', null),
  ('F_CONSTRUCTION', 'EPP-BOTAS', null),
  ('F_CONSTRUCTION', 'EPP-GUANTES', null),
  ('F_CONSTRUCTION', 'EPP-GAFAS', null),
  ('F_CONSTRUCTION', 'EPP-AUDITIVO', null),
  ('F_CONSTRUCTION', 'EPP-RESPIRADOR', null),
  ('F_CONSTRUCTION', 'EPP-CHALECO', null),
  ('G_TRADE', 'EPP-BOTAS', null),
  ('G_TRADE', 'EPP-GUANTES', null),
  ('G_TRADE', 'EPP-CHALECO', null),
  ('G_TRADE', 'EPP-CASCO', null),
  ('G_TRADE', 'EPP-GAFAS', null),
  ('H_TRANSPORT', 'EPP-CHALECO', null),
  ('H_TRANSPORT', 'EPP-BOTAS', null),
  ('H_TRANSPORT', 'EPP-GUANTES', null),
  ('H_TRANSPORT', 'EPP-AUDITIVO', null),
  ('H_TRANSPORT', 'EPP-GAFAS', null),
  ('H_TRANSPORT', 'EPP-CASCO', null),
  ('I_HOSPITALITY', 'EPP-GUANTES', null),
  ('I_HOSPITALITY', 'EPP-BOTAS', null),
  ('I_HOSPITALITY', 'EPP-GAFAS', null),
  ('I_HOSPITALITY', 'EPP-CHALECO', null),
  ('I_HOSPITALITY', 'EPP-AUDITIVO', null),
  ('I_FOOD', 'EPP-GUANTES', null),
  ('I_FOOD', 'EPP-BOTAS', null),
  ('I_FOOD', 'EPP-GAFAS', null),
  ('I_FOOD', 'EPP-CHALECO', null),
  ('J_INFO', 'EPP-GAFAS', null),
  ('J_IT', 'EPP-GAFAS', null),
  ('K_FINANCE', 'EPP-GAFAS', null),
  ('L_REAL_ESTATE', 'EPP-CASCO', null),
  ('L_REAL_ESTATE', 'EPP-BOTAS', null),
  ('L_REAL_ESTATE', 'EPP-CHALECO', null),
  ('M_PROFESSIONAL', 'EPP-GAFAS', null),
  ('M_PROFESSIONAL', 'EPP-GUANTES', null),
  ('M_PROFESSIONAL', 'EPP-BOTAS', null),
  ('N_ADMIN_SUPPORT', 'EPP-GUANTES', null),
  ('N_ADMIN_SUPPORT', 'EPP-BOTAS', null),
  ('N_ADMIN_SUPPORT', 'EPP-GAFAS', null),
  ('O_PUBLIC', 'EPP-GAFAS', null),
  ('O_PUBLIC', 'EPP-CHALECO', null),
  ('P_EDUCATION', 'EPP-GAFAS', null),
  ('P_EDUCATION', 'EPP-GUANTES', null),
  ('P_EDUCATION', 'EPP-BOTAS', null),
  ('Q_HEALTH', 'EPP-GUANTES', null),
  ('Q_HEALTH', 'EPP-RESPIRADOR', null),
  ('Q_HEALTH', 'EPP-GAFAS', null),
  ('Q_HEALTH', 'EPP-BOTAS', null),
  ('Q_HEALTH', 'EPP-PLOMADO', null),
  ('Q_HEALTH', 'EPP-CHALECO', null),
  ('R_ARTS', 'EPP-CASCO', null),
  ('R_ARTS', 'EPP-ARNES', null),
  ('R_ARTS', 'EPP-BOTAS', null),
  ('R_ARTS', 'EPP-GUANTES', null),
  ('R_ARTS', 'EPP-AUDITIVO', null),
  ('R_ARTS', 'EPP-GAFAS', null),
  ('S_OTHER_SERVICES', 'EPP-GUANTES', null),
  ('S_OTHER_SERVICES', 'EPP-BOTAS', null),
  ('S_OTHER_SERVICES', 'EPP-GAFAS', null),
  ('S_OTHER_SERVICES', 'EPP-RESPIRADOR', null),
  ('T_HOUSEHOLDS', 'EPP-GUANTES', null),
  ('T_HOUSEHOLDS', 'EPP-BOTAS', null),
  ('T_HOUSEHOLDS', 'EPP-GAFAS', null),
  ('U_EXTRATERRITORIAL', 'EPP-GAFAS', null)
) AS v(profile_key, epp_code, notes) ON v.profile_key = p.profile_key
ON CONFLICT (profile_id, epp_code) DO UPDATE SET notes = EXCLUDED.notes;

INSERT INTO sst.activity_profile_exams (profile_id, exam_code, frequency_months, notes)
SELECT p.id, v.exam_code, v.frequency_months, v.notes
FROM sst.activity_profiles p
JOIN (VALUES
  ('A_AGRO', 'AUDIO', 12, null),
  ('A_AGRO', 'ESPIRO', 12, null),
  ('A_AGRO', 'VISIO', 12, null),
  ('A_AGRO', 'CUADRO', 12, null),
  ('A_AGRO', 'ORINA', 12, null),
  ('B_MINING', 'AUDIO', 12, null),
  ('B_MINING', 'ESPIRO', 12, null),
  ('B_MINING', 'VISIO', 12, null),
  ('B_MINING', 'CUADRO', 12, null),
  ('B_MINING', 'ORINA', 12, null),
  ('B_MINING', 'EKG', 12, null),
  ('C_MANUFACTURING', 'AUDIO', 12, null),
  ('C_MANUFACTURING', 'ESPIRO', 12, null),
  ('C_MANUFACTURING', 'VISIO', 12, null),
  ('C_MANUFACTURING', 'CUADRO', 12, null),
  ('C_MANUFACTURING', 'ORINA', 12, null),
  ('C_CHEMICAL', 'ESPIRO', 12, null),
  ('C_CHEMICAL', 'CUADRO', 12, null),
  ('C_CHEMICAL', 'ORINA', 12, null),
  ('C_CHEMICAL', 'VISIO', 12, null),
  ('C_CHEMICAL', 'AUDIO', 12, null),
  ('D_ENERGY', 'AUDIO', 12, null),
  ('D_ENERGY', 'VISIO', 12, null),
  ('D_ENERGY', 'CUADRO', 12, null),
  ('D_ENERGY', 'EKG', 12, null),
  ('D_ENERGY', 'ESPIRO', 12, null),
  ('E_WATER_WASTE', 'CUADRO', 12, null),
  ('E_WATER_WASTE', 'ORINA', 12, null),
  ('E_WATER_WASTE', 'ESPIRO', 12, null),
  ('E_WATER_WASTE', 'AUDIO', 12, null),
  ('E_WATER_WASTE', 'VISIO', 12, null),
  ('F_CONSTRUCTION', 'AUDIO', 12, null),
  ('F_CONSTRUCTION', 'ESPIRO', 12, null),
  ('F_CONSTRUCTION', 'VISIO', 12, null),
  ('F_CONSTRUCTION', 'CUADRO', 12, null),
  ('F_CONSTRUCTION', 'ORINA', 12, null),
  ('F_CONSTRUCTION', 'EKG', 12, null),
  ('G_TRADE', 'VISIO', 12, null),
  ('G_TRADE', 'AUDIO', 12, null),
  ('G_TRADE', 'CUADRO', 12, null),
  ('H_TRANSPORT', 'VISIO', 12, null),
  ('H_TRANSPORT', 'AUDIO', 12, null),
  ('H_TRANSPORT', 'CUADRO', 12, null),
  ('H_TRANSPORT', 'EKG', 12, null),
  ('I_HOSPITALITY', 'CUADRO', 12, null),
  ('I_HOSPITALITY', 'ORINA', 12, null),
  ('I_HOSPITALITY', 'VISIO', 12, null),
  ('I_HOSPITALITY', 'AUDIO', 12, null),
  ('I_FOOD', 'CUADRO', 12, null),
  ('I_FOOD', 'ORINA', 12, null),
  ('I_FOOD', 'VISIO', 12, null),
  ('J_INFO', 'VISIO', 12, null),
  ('J_INFO', 'PSICOSOCIAL', 24, null),
  ('J_INFO', 'CUADRO', 12, null),
  ('J_IT', 'VISIO', 12, null),
  ('J_IT', 'PSICOSOCIAL', 24, null),
  ('K_FINANCE', 'VISIO', 12, null),
  ('K_FINANCE', 'PSICOSOCIAL', 24, null),
  ('L_REAL_ESTATE', 'VISIO', 12, null),
  ('L_REAL_ESTATE', 'PSICOSOCIAL', 24, null),
  ('M_PROFESSIONAL', 'VISIO', 12, null),
  ('M_PROFESSIONAL', 'PSICOSOCIAL', 24, null),
  ('M_PROFESSIONAL', 'CUADRO', 12, null),
  ('N_ADMIN_SUPPORT', 'VISIO', 12, null),
  ('N_ADMIN_SUPPORT', 'CUADRO', 12, null),
  ('N_ADMIN_SUPPORT', 'ORINA', 12, null),
  ('O_PUBLIC', 'VISIO', 12, null),
  ('O_PUBLIC', 'PSICOSOCIAL', 24, null),
  ('P_EDUCATION', 'VISIO', 12, null),
  ('P_EDUCATION', 'PSICOSOCIAL', 24, null),
  ('P_EDUCATION', 'CUADRO', 12, null),
  ('Q_HEALTH', 'CUADRO', 12, null),
  ('Q_HEALTH', 'ORINA', 12, null),
  ('Q_HEALTH', 'ESPIRO', 12, null),
  ('Q_HEALTH', 'AUDIO', 12, null),
  ('Q_HEALTH', 'VISIO', 12, null),
  ('Q_HEALTH', 'PSICOSOCIAL', 24, null),
  ('Q_HEALTH', 'EKG', 12, null),
  ('R_ARTS', 'AUDIO', 12, null),
  ('R_ARTS', 'VISIO', 12, null),
  ('R_ARTS', 'PSICOSOCIAL', 24, null),
  ('S_OTHER_SERVICES', 'CUADRO', 12, null),
  ('S_OTHER_SERVICES', 'ORINA', 12, null),
  ('S_OTHER_SERVICES', 'VISIO', 12, null),
  ('T_HOUSEHOLDS', 'CUADRO', 12, null),
  ('T_HOUSEHOLDS', 'ORINA', 12, null),
  ('T_HOUSEHOLDS', 'VISIO', 12, null),
  ('U_EXTRATERRITORIAL', 'VISIO', 12, null),
  ('U_EXTRATERRITORIAL', 'PSICOSOCIAL', 24, null)
) AS v(profile_key, exam_code, frequency_months, notes) ON v.profile_key = p.profile_key
ON CONFLICT (profile_id, exam_code) DO UPDATE SET
  frequency_months = EXCLUDED.frequency_months, notes = EXCLUDED.notes;

INSERT INTO sst.activity_profile_critical_activities (profile_id, activity_code, notes)
SELECT p.id, v.activity_code, v.notes
FROM sst.activity_profiles p
JOIN (VALUES
  ('A_AGRO', 'HAZARDOUS_CHEMICALS', null),
  ('A_AGRO', 'NOISE', null),
  ('A_AGRO', 'HEAT', null),
  ('A_AGRO', 'DRIVING', null),
  ('B_MINING', 'UNDERGROUND_MINING', null),
  ('B_MINING', 'HEIGHTS', null),
  ('B_MINING', 'CONFINED_SPACES', null),
  ('B_MINING', 'NOISE', null),
  ('B_MINING', 'VIBRATION', null),
  ('B_MINING', 'HAZARDOUS_CHEMICALS', null),
  ('B_MINING', 'ELECTRICAL', null),
  ('C_MANUFACTURING', 'NOISE', null),
  ('C_MANUFACTURING', 'VIBRATION', null),
  ('C_MANUFACTURING', 'HAZARDOUS_CHEMICALS', null),
  ('C_MANUFACTURING', 'HEIGHTS', null),
  ('C_MANUFACTURING', 'ELECTRICAL', null),
  ('C_MANUFACTURING', 'ERGONOMIC', null),
  ('C_CHEMICAL', 'HAZARDOUS_CHEMICALS', null),
  ('C_CHEMICAL', 'NOISE', null),
  ('C_CHEMICAL', 'HEAT', null),
  ('C_CHEMICAL', 'ELECTRICAL', null),
  ('D_ENERGY', 'ELECTRICAL', null),
  ('D_ENERGY', 'HEIGHTS', null),
  ('D_ENERGY', 'CONFINED_SPACES', null),
  ('D_ENERGY', 'HEAT', null),
  ('D_ENERGY', 'NOISE', null),
  ('E_WATER_WASTE', 'CONFINED_SPACES', null),
  ('E_WATER_WASTE', 'BIOLOGICAL', null),
  ('E_WATER_WASTE', 'HAZARDOUS_CHEMICALS', null),
  ('E_WATER_WASTE', 'HEIGHTS', null),
  ('F_CONSTRUCTION', 'HEIGHTS', null),
  ('F_CONSTRUCTION', 'CONFINED_SPACES', null),
  ('F_CONSTRUCTION', 'ELECTRICAL', null),
  ('F_CONSTRUCTION', 'NOISE', null),
  ('F_CONSTRUCTION', 'HAZARDOUS_CHEMICALS', null),
  ('F_CONSTRUCTION', 'ERGONOMIC', null),
  ('G_TRADE', 'ERGONOMIC', null),
  ('G_TRADE', 'HEIGHTS', null),
  ('G_TRADE', 'DRIVING', null),
  ('H_TRANSPORT', 'DRIVING', null),
  ('H_TRANSPORT', 'HEIGHTS', null),
  ('H_TRANSPORT', 'HAZARDOUS_CHEMICALS', null),
  ('H_TRANSPORT', 'ERGONOMIC', null),
  ('I_HOSPITALITY', 'HEAT', null),
  ('I_HOSPITALITY', 'BIOLOGICAL', null),
  ('I_HOSPITALITY', 'HAZARDOUS_CHEMICALS', null),
  ('I_HOSPITALITY', 'ERGONOMIC', null),
  ('I_FOOD', 'HEAT', null),
  ('I_FOOD', 'BIOLOGICAL', null),
  ('I_FOOD', 'ERGONOMIC', null),
  ('J_INFO', 'ERGONOMIC', null),
  ('J_IT', 'ERGONOMIC', null),
  ('K_FINANCE', 'ERGONOMIC', null),
  ('L_REAL_ESTATE', 'HEIGHTS', null),
  ('L_REAL_ESTATE', 'ERGONOMIC', null),
  ('M_PROFESSIONAL', 'ERGONOMIC', null),
  ('M_PROFESSIONAL', 'DRIVING', null),
  ('N_ADMIN_SUPPORT', 'BIOLOGICAL', null),
  ('N_ADMIN_SUPPORT', 'HAZARDOUS_CHEMICALS', null),
  ('N_ADMIN_SUPPORT', 'ERGONOMIC', null),
  ('O_PUBLIC', 'DRIVING', null),
  ('O_PUBLIC', 'ERGONOMIC', null),
  ('P_EDUCATION', 'ERGONOMIC', null),
  ('P_EDUCATION', 'BIOLOGICAL', null),
  ('P_EDUCATION', 'HAZARDOUS_CHEMICALS', null),
  ('P_EDUCATION', 'HEIGHTS', null),
  ('Q_HEALTH', 'IONIZING_RADIATION', null),
  ('Q_HEALTH', 'BIOLOGICAL', null),
  ('Q_HEALTH', 'HAZARDOUS_CHEMICALS', null),
  ('Q_HEALTH', 'ERGONOMIC', null),
  ('R_ARTS', 'HEIGHTS', null),
  ('R_ARTS', 'NOISE', null),
  ('R_ARTS', 'ELECTRICAL', null),
  ('S_OTHER_SERVICES', 'HAZARDOUS_CHEMICALS', null),
  ('S_OTHER_SERVICES', 'BIOLOGICAL', null),
  ('S_OTHER_SERVICES', 'ERGONOMIC', null),
  ('T_HOUSEHOLDS', 'HAZARDOUS_CHEMICALS', null),
  ('T_HOUSEHOLDS', 'BIOLOGICAL', null),
  ('T_HOUSEHOLDS', 'ERGONOMIC', null),
  ('U_EXTRATERRITORIAL', 'ERGONOMIC', null)
) AS v(profile_key, activity_code, notes) ON v.profile_key = p.profile_key
ON CONFLICT (profile_id, activity_code) DO UPDATE SET notes = EXCLUDED.notes;

INSERT INTO sst.activity_profile_standards (profile_id, standard_code, priority, notes)
SELECT p.id, v.standard_code, v.priority, v.notes
FROM sst.activity_profiles p
JOIN (VALUES
  ('A_AGRO', '3.1.8', 10, null),
  ('A_AGRO', '3.1.9', 10, null),
  ('A_AGRO', '4.1.2', 10, null),
  ('A_AGRO', '4.1.3', 10, null),
  ('A_AGRO', '4.1.4', 10, null),
  ('A_AGRO', '4.2.5', 10, null),
  ('A_AGRO', '4.2.6', 10, null),
  ('A_AGRO', '5.1.1', 10, null),
  ('B_MINING', '4.1.2', 10, null),
  ('B_MINING', '4.1.3', 10, null),
  ('B_MINING', '4.1.4', 10, null),
  ('B_MINING', '4.2.4', 10, null),
  ('B_MINING', '4.2.5', 10, null),
  ('B_MINING', '4.2.6', 10, null),
  ('B_MINING', '5.1.1', 10, null),
  ('B_MINING', '5.1.2', 10, null),
  ('B_MINING', '6.1.1', 10, null),
  ('C_MANUFACTURING', '4.1.2', 10, null),
  ('C_MANUFACTURING', '4.1.3', 10, null),
  ('C_MANUFACTURING', '4.1.4', 10, null),
  ('C_MANUFACTURING', '4.2.4', 10, null),
  ('C_MANUFACTURING', '4.2.5', 10, null),
  ('C_MANUFACTURING', '4.2.6', 10, null),
  ('C_MANUFACTURING', '5.1.1', 10, null),
  ('C_CHEMICAL', '4.1.2', 10, null),
  ('C_CHEMICAL', '4.1.3', 10, null),
  ('C_CHEMICAL', '4.1.4', 10, null),
  ('C_CHEMICAL', '4.2.4', 10, null),
  ('C_CHEMICAL', '4.2.5', 10, null),
  ('C_CHEMICAL', '4.2.6', 10, null),
  ('C_CHEMICAL', '5.1.1', 10, null),
  ('C_CHEMICAL', '5.1.2', 10, null),
  ('D_ENERGY', '4.1.2', 10, null),
  ('D_ENERGY', '4.1.4', 10, null),
  ('D_ENERGY', '4.2.4', 10, null),
  ('D_ENERGY', '4.2.5', 10, null),
  ('D_ENERGY', '4.2.6', 10, null),
  ('D_ENERGY', '5.1.1', 10, null),
  ('D_ENERGY', '5.1.2', 10, null),
  ('E_WATER_WASTE', '3.1.8', 10, null),
  ('E_WATER_WASTE', '3.1.9', 10, null),
  ('E_WATER_WASTE', '4.1.2', 10, null),
  ('E_WATER_WASTE', '4.1.3', 10, null),
  ('E_WATER_WASTE', '4.1.4', 10, null),
  ('E_WATER_WASTE', '4.2.4', 10, null),
  ('E_WATER_WASTE', '4.2.5', 10, null),
  ('E_WATER_WASTE', '4.2.6', 10, null),
  ('E_WATER_WASTE', '5.1.1', 10, null),
  ('F_CONSTRUCTION', '4.1.2', 10, null),
  ('F_CONSTRUCTION', '4.1.3', 10, null),
  ('F_CONSTRUCTION', '4.1.4', 10, null),
  ('F_CONSTRUCTION', '4.2.4', 10, null),
  ('F_CONSTRUCTION', '4.2.5', 10, null),
  ('F_CONSTRUCTION', '4.2.6', 10, null),
  ('F_CONSTRUCTION', '5.1.1', 10, null),
  ('F_CONSTRUCTION', '5.1.2', 10, null),
  ('G_TRADE', '3.1.8', 10, null),
  ('G_TRADE', '4.2.4', 10, null),
  ('G_TRADE', '4.2.5', 10, null),
  ('G_TRADE', '4.2.6', 10, null),
  ('G_TRADE', '5.1.1', 10, null),
  ('H_TRANSPORT', '4.2.4', 10, null),
  ('H_TRANSPORT', '4.2.5', 10, null),
  ('H_TRANSPORT', '4.2.6', 10, null),
  ('H_TRANSPORT', '5.1.1', 10, null),
  ('I_HOSPITALITY', '3.1.8', 10, null),
  ('I_HOSPITALITY', '3.1.9', 10, null),
  ('I_HOSPITALITY', '4.1.2', 10, null),
  ('I_HOSPITALITY', '4.1.3', 10, null),
  ('I_HOSPITALITY', '4.2.4', 10, null),
  ('I_HOSPITALITY', '4.2.5', 10, null),
  ('I_HOSPITALITY', '4.2.6', 10, null),
  ('I_HOSPITALITY', '5.1.1', 10, null),
  ('I_FOOD', '3.1.8', 10, null),
  ('I_FOOD', '3.1.9', 10, null),
  ('I_FOOD', '4.1.3', 10, null),
  ('I_FOOD', '4.2.4', 10, null),
  ('I_FOOD', '4.2.5', 10, null),
  ('I_FOOD', '4.2.6', 10, null),
  ('J_INFO', '1.2.1', 10, null),
  ('J_INFO', '2.1.1', 10, null),
  ('J_INFO', '2.4.1', 10, null),
  ('J_INFO', '3.1.1', 10, null),
  ('J_INFO', '3.1.4', 10, null),
  ('J_INFO', '4.1.1', 10, null),
  ('J_INFO', '4.1.2', 10, null),
  ('J_INFO', '6.1.1', 10, null),
  ('J_IT', '1.2.1', 10, null),
  ('J_IT', '2.1.1', 10, null),
  ('J_IT', '2.4.1', 10, null),
  ('J_IT', '3.1.1', 10, null),
  ('J_IT', '3.1.4', 10, null),
  ('J_IT', '4.1.1', 10, null),
  ('J_IT', '4.1.2', 10, null),
  ('J_IT', '6.1.1', 10, null),
  ('K_FINANCE', '2.1.1', 10, null),
  ('K_FINANCE', '2.4.1', 10, null),
  ('K_FINANCE', '3.1.1', 10, null),
  ('K_FINANCE', '3.1.4', 10, null),
  ('K_FINANCE', '4.1.1', 10, null),
  ('K_FINANCE', '4.1.2', 10, null),
  ('K_FINANCE', '5.1.1', 10, null),
  ('K_FINANCE', '6.1.1', 10, null),
  ('L_REAL_ESTATE', '4.1.2', 10, null),
  ('L_REAL_ESTATE', '4.2.4', 10, null),
  ('L_REAL_ESTATE', '5.1.1', 10, null),
  ('M_PROFESSIONAL', '1.2.1', 10, null),
  ('M_PROFESSIONAL', '2.1.1', 10, null),
  ('M_PROFESSIONAL', '2.4.1', 10, null),
  ('M_PROFESSIONAL', '3.1.1', 10, null),
  ('M_PROFESSIONAL', '3.1.4', 10, null),
  ('M_PROFESSIONAL', '4.1.1', 10, null),
  ('M_PROFESSIONAL', '4.1.2', 10, null),
  ('M_PROFESSIONAL', '6.1.1', 10, null),
  ('N_ADMIN_SUPPORT', '3.1.8', 10, null),
  ('N_ADMIN_SUPPORT', '3.1.9', 10, null),
  ('N_ADMIN_SUPPORT', '4.1.2', 10, null),
  ('N_ADMIN_SUPPORT', '4.1.3', 10, null),
  ('N_ADMIN_SUPPORT', '4.2.4', 10, null),
  ('N_ADMIN_SUPPORT', '4.2.6', 10, null),
  ('O_PUBLIC', '1.2.1', 10, null),
  ('O_PUBLIC', '2.1.1', 10, null),
  ('O_PUBLIC', '2.4.1', 10, null),
  ('O_PUBLIC', '3.1.1', 10, null),
  ('O_PUBLIC', '3.1.4', 10, null),
  ('O_PUBLIC', '4.1.1', 10, null),
  ('O_PUBLIC', '4.1.2', 10, null),
  ('O_PUBLIC', '5.1.1', 10, null),
  ('O_PUBLIC', '6.1.1', 10, null),
  ('P_EDUCATION', '1.2.1', 10, null),
  ('P_EDUCATION', '2.1.1', 10, null),
  ('P_EDUCATION', '2.4.1', 10, null),
  ('P_EDUCATION', '3.1.1', 10, null),
  ('P_EDUCATION', '3.1.4', 10, null),
  ('P_EDUCATION', '4.1.2', 10, null),
  ('P_EDUCATION', '4.2.4', 10, null),
  ('P_EDUCATION', '5.1.1', 10, null),
  ('P_EDUCATION', '5.1.2', 10, null),
  ('Q_HEALTH', '3.1.1', 10, null),
  ('Q_HEALTH', '3.1.2', 10, null),
  ('Q_HEALTH', '3.1.3', 10, null),
  ('Q_HEALTH', '3.1.4', 10, null),
  ('Q_HEALTH', '3.1.5', 10, null),
  ('Q_HEALTH', '3.1.6', 10, null),
  ('Q_HEALTH', '4.1.2', 10, null),
  ('Q_HEALTH', '4.1.3', 10, null),
  ('Q_HEALTH', '4.1.4', 10, null),
  ('Q_HEALTH', '4.2.4', 10, null),
  ('Q_HEALTH', '4.2.6', 10, null),
  ('Q_HEALTH', '5.1.1', 10, null),
  ('Q_HEALTH', '5.1.2', 10, null),
  ('R_ARTS', '4.1.2', 10, null),
  ('R_ARTS', '4.1.4', 10, null),
  ('R_ARTS', '4.2.4', 10, null),
  ('R_ARTS', '4.2.5', 10, null),
  ('R_ARTS', '4.2.6', 10, null),
  ('R_ARTS', '5.1.1', 10, null),
  ('R_ARTS', '5.1.2', 10, null),
  ('S_OTHER_SERVICES', '3.1.8', 10, null),
  ('S_OTHER_SERVICES', '3.1.9', 10, null),
  ('S_OTHER_SERVICES', '4.1.3', 10, null),
  ('S_OTHER_SERVICES', '4.2.4', 10, null),
  ('S_OTHER_SERVICES', '4.2.5', 10, null),
  ('S_OTHER_SERVICES', '4.2.6', 10, null),
  ('T_HOUSEHOLDS', '1.1.4', 10, null),
  ('T_HOUSEHOLDS', '1.1.5', 10, null),
  ('T_HOUSEHOLDS', '1.2.1', 10, null),
  ('T_HOUSEHOLDS', '3.1.4', 10, null),
  ('T_HOUSEHOLDS', '4.1.2', 10, null),
  ('T_HOUSEHOLDS', '4.2.4', 10, null),
  ('T_HOUSEHOLDS', '4.2.6', 10, null),
  ('T_HOUSEHOLDS', '5.1.1', 10, null),
  ('U_EXTRATERRITORIAL', '1.2.1', 10, null),
  ('U_EXTRATERRITORIAL', '2.1.1', 10, null),
  ('U_EXTRATERRITORIAL', '2.4.1', 10, null),
  ('U_EXTRATERRITORIAL', '3.1.1', 10, null),
  ('U_EXTRATERRITORIAL', '3.1.4', 10, null),
  ('U_EXTRATERRITORIAL', '4.1.1', 10, null),
  ('U_EXTRATERRITORIAL', '4.1.2', 10, null),
  ('U_EXTRATERRITORIAL', '6.1.1', 10, null)
) AS v(profile_key, standard_code, priority, notes) ON v.profile_key = p.profile_key
ON CONFLICT (profile_id, standard_code) DO UPDATE SET
  priority = EXCLUDED.priority, notes = EXCLUDED.notes;

-- Verificación de contenido
DO $$
BEGIN
  IF (SELECT count(*) FROM sst.activity_profiles WHERE is_active) < 21 THEN
    RAISE EXCEPTION 'Perfiles SST insuficientes';
  END IF;
  IF EXISTS (SELECT 1 FROM sst.activity_profile_hazards h LEFT JOIN sst.hazard_catalog c ON c.code = h.hazard_code WHERE c.code IS null) THEN
    RAISE EXCEPTION 'Perfil con peligro inexistente';
  END IF;
  IF EXISTS (SELECT 1 FROM sst.activity_profile_exams e LEFT JOIN sst.paraclinical_catalog c ON c.code = e.exam_code WHERE c.code IS null) THEN
    RAISE EXCEPTION 'Perfil con examen inexistente';
  END IF;
  IF EXISTS (SELECT 1 FROM sst.activity_profile_standards s LEFT JOIN sst.standards_catalog c ON c.code = s.standard_code WHERE c.code IS null) THEN
    RAISE EXCEPTION 'Perfil con estándar inexistente';
  END IF;
  IF EXISTS (SELECT 1 FROM sst.activity_profile_critical_activities a LEFT JOIN sst.critical_activity_catalog c ON c.code = a.activity_code WHERE c.code IS null) THEN
    RAISE EXCEPTION 'Perfil con actividad crítica inexistente';
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- RLS: catálogo global de lectura; perfiles editables solo por plataforma
-- ----------------------------------------------------------------------------
ALTER TABLE sst.critical_activity_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.activity_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.activity_profile_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.activity_profile_hazards ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.activity_profile_epp ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.activity_profile_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.activity_profile_critical_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.activity_profile_standards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS critical_activity_catalog_read ON sst.critical_activity_catalog;
CREATE POLICY critical_activity_catalog_read ON sst.critical_activity_catalog
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS critical_activity_catalog_platform_write ON sst.critical_activity_catalog;
CREATE POLICY critical_activity_catalog_platform_write ON sst.critical_activity_catalog
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

DROP POLICY IF EXISTS activity_profiles_read ON sst.activity_profiles;
CREATE POLICY activity_profiles_read ON sst.activity_profiles
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS activity_profiles_platform_write ON sst.activity_profiles;
CREATE POLICY activity_profiles_platform_write ON sst.activity_profiles
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

DROP POLICY IF EXISTS activity_profile_rules_read ON sst.activity_profile_rules;
CREATE POLICY activity_profile_rules_read ON sst.activity_profile_rules
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS activity_profile_rules_platform_write ON sst.activity_profile_rules;
CREATE POLICY activity_profile_rules_platform_write ON sst.activity_profile_rules
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

DROP POLICY IF EXISTS activity_profile_hazards_read ON sst.activity_profile_hazards;
CREATE POLICY activity_profile_hazards_read ON sst.activity_profile_hazards
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS activity_profile_hazards_platform_write ON sst.activity_profile_hazards;
CREATE POLICY activity_profile_hazards_platform_write ON sst.activity_profile_hazards
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

DROP POLICY IF EXISTS activity_profile_epp_read ON sst.activity_profile_epp;
CREATE POLICY activity_profile_epp_read ON sst.activity_profile_epp
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS activity_profile_epp_platform_write ON sst.activity_profile_epp;
CREATE POLICY activity_profile_epp_platform_write ON sst.activity_profile_epp
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

DROP POLICY IF EXISTS activity_profile_exams_read ON sst.activity_profile_exams;
CREATE POLICY activity_profile_exams_read ON sst.activity_profile_exams
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS activity_profile_exams_platform_write ON sst.activity_profile_exams;
CREATE POLICY activity_profile_exams_platform_write ON sst.activity_profile_exams
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

DROP POLICY IF EXISTS activity_profile_critical_read ON sst.activity_profile_critical_activities;
CREATE POLICY activity_profile_critical_read ON sst.activity_profile_critical_activities
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS activity_profile_critical_platform_write ON sst.activity_profile_critical_activities;
CREATE POLICY activity_profile_critical_platform_write ON sst.activity_profile_critical_activities
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

DROP POLICY IF EXISTS activity_profile_standards_read ON sst.activity_profile_standards;
CREATE POLICY activity_profile_standards_read ON sst.activity_profile_standards
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS activity_profile_standards_platform_write ON sst.activity_profile_standards;
CREATE POLICY activity_profile_standards_platform_write ON sst.activity_profile_standards
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

GRANT SELECT ON sst.critical_activity_catalog, sst.activity_profiles,
  sst.activity_profile_rules, sst.activity_profile_hazards,
  sst.activity_profile_epp, sst.activity_profile_exams,
  sst.activity_profile_critical_activities, sst.activity_profile_standards
  TO app_backend;

COMMIT;
