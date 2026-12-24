# Comités: conformación, elecciones y próxima renovación

Este documento explica cómo la plataforma presenta el proceso de conformación
del COPASST y del Comité de Convivencia Laboral, qué evidencia queda guardada y
cómo se calcula la fecha de la próxima elección.

La misma ficha se muestra en:

- **1.1.6** y **1.1.8**, dentro de la pestaña **Registro y evidencias**.
- **`/app/sst/personas/comites`**, en el módulo de comités y elecciones.

## 1. Fuente única de datos

No hay una copia de los comités en los estándares. La ficha lee el registro
existente en:

| Tabla | Contenido |
|---|---|
| `sst.committees` | Tipo, año, periodo, estado, composición y fecha de creación. |
| `sst.committee_elections` | Fechas de postulación y votación, padrón, votos y resultados. |
| `sst.committee_candidates` | Candidaturas, aprobación y votos por candidato. |
| `sst.committee_members` | Integrantes, parte, tipo de asiento y rol. |
| `sst.committee_acts` | Acta de escrutinio y acta de conformación. |

La API `GET /v1/tenant/committees?year=...` devuelve el comité cuya vigencia
cubre el año consultado. Por eso un comité creado en 2026 con periodo
2026-2027 sigue visible al abrir el estándar en 2027. Si hay varios registros
del mismo tipo, prioriza el del año consultado y, después, el periodo más
reciente.

## 2. Cómo se conforma

1. **Creación.** La empresa define el periodo y la composición según el número
   de trabajadores activos.
2. **Postulación.** Los trabajadores se postulan. La empresa revisa y aprueba
   las candidaturas.
3. **Votación.** Cada trabajador con cuenta vota una sola vez. El voto es
   secreto.
4. **Escrutinio.** Al cerrar la votación, el sistema cuenta los votos y genera
   el acta de escrutinio con la huella de integridad.
5. **Conformación.** La empresa designa a sus representantes, se eligen
   presidente y secretario, y se genera el acta de conformación.
6. **Renovación.** Antes de que termine el periodo se repite el proceso.

En el COPASST el sistema exige que el presidente sea representante del
empleador. El empleador designa directamente a sus representantes; los
trabajadores eligen a los suyos por votación.

El **Comité de Convivencia Laboral** se rige por la **Resolución 3461 de 2025**,
que derogó las Resoluciones 652 y 1356 de 2012. La composición cambia según el
número de trabajadores (1 representante por parte con suplente hasta 20
trabajadores; 2 principales y 2 suplentes por parte en empresas de más de 20).
El período es de dos años, las reuniones ordinarias son mensuales y el
presidente y el secretario tienen funciones propias (arts. 7 y 8). El comité no
es competente en acoso sexual; esa ruta la lidera la alta dirección o Talento
Humano. En 1.1.2 las responsabilidades del comité se generan con estos textos y
las filas antiguas que citan la Resolución 652 se reemplazan automáticamente al
abrir la matriz, sin botón manual.

## 3. Cómo se lee la ficha

La ficha muestra:

- **Estado:** borrador, postulación, votación, escrutinio, conformado o
  cancelado, con una explicación en lenguaje claro.
- **Próxima elección:** fecha límite del periodo vigente y días restantes.
- **Periodo:** inicio y fin del comité.
- **Integrantes:** cuántos representan al empleador y cuántos a los
  trabajadores.
- **Participación:** votos emitidos sobre el padrón y porcentaje.
- **Actas:** número de actas y acta de conformación vigente.
- **Indicador 1.1.6 de proceso:** la participación del COPASST compara las
  reuniones realizadas (`held`) con las esperadas del periodo (12 mensuales) y
  se muestra en el Dashboard, Mediciones y 6.1.1; la fila del indicador abre el
  estándar 1.1.6.
- **Ruta de conformación:** fechas reales de creación, postulación, votación,
  escrutinio, conformación y nueva elección.
- **Cómo se conformó:** origen de cada parte, presidente, secretario y
  evidencia.
- **Quién hace qué:** responsabilidades del empleador, los trabajadores, el
  responsable SST y el Ministerio o auditor.
- **Responsabilidades 1.1.2:** el presidente y el secretario tienen funciones
  propias (Resolución 2013 de 1986, arts. 12 y 13). Los miembros principales y
  suplentes se agrupan en una sola fila con la lista de personas, para no repetir
  el mismo texto por cada integrante.
- **Si cambia el responsable SST:** qué debe revisar la persona que recibe el
  proceso.

La tabla de integrantes agrega la columna **Origen**:

- **Designado por el empleador** para los representantes del empleador.
- **Elegido · N voto(s)** cuando el integrante tiene votos registrados.
- **Postulado · sin votos** cuando tiene candidatura pero no votos.
- **Registrado en el acta** cuando no hay votación digital registrada.

## 4. Fecha de la próxima elección

La fecha límite es `period_end`, el último día del periodo del comité. La ficha
la presenta como **"antes del ..."** y calcula los días restantes.

Estados de la fecha:

| Situación | Lectura |
|---|---|
| Periodo vigente y faltan más de 90 días | Periodo vigente. |
| Faltan 90 días o menos | La próxima elección está cerca. |
| El periodo terminó | Periodo vencido: programa la nueva elección. |
| El comité no está conformado y el periodo terminó | Periodo vencido sin conformar. |
| El comité está en proceso | Conformación en curso. |

La ficha sugiere abrir la postulación **30 días antes** del cierre del periodo.
Es una recomendación operativa de la plataforma, no una fecha legal. La fecha
vinculante es la del periodo registrado en el acta.

## 5. Datos incompletos o históricos

Un comité puede estar marcado como conformado y no tener votación digital
registrada, por ejemplo si se migró un acta firmada de una elección anterior.
En ese caso la ficha:

- muestra la votación como no registrada;
- no inventa votos ni resultados;
- indica que la evidencia disponible es el acta de conformación y su PDF;
- mantiene la fecha de próxima elección calculada desde el periodo.

La empresa demo fue corregida para que el **Comité de Convivencia** tenga una
elección completa: 4 candidaturas aprobadas, 10 votos, escrutinio, acta de
conformación y 8 integrantes (2+2 por parte). El script
`backend/scripts/fix-demo-convivencia-election.ts` es idempotente y se puede
volver a ejecutar sobre la demo.

Esto permite que un nuevo responsable o el Ministerio entienda qué existe y qué
falta, sin reconstruir el proceso.

## 6. Evidencia para el Ministerio

La ficha se consulta directamente en 1.1.6, 1.1.8 y en el módulo de comités, sin
mostrar identificadores internos. El paquete Ministerio y el historial conservan
la ficha legible de cada registro y las evidencias cargadas. Para comités, la
evidencia principal es:

- acta de escrutinio con votos y huella de integridad;
- acta de conformación con integrantes, presidente y secretario;
- PDF firmado del acta, cuando se carga;
- registro de participación de la votación.

## 7. Implementación

- `frontend/src/features/tenant/committees/committeeProcess.ts`: cálculos de
  fechas, estados, origen de integrantes y pasos de la ruta.
- `frontend/src/features/tenant/committees/CommitteeProcessPanel.tsx`: ficha
  compartida.
- `frontend/src/features/tenant/sst/components/StandardCommitteeRecord.tsx`:
  ficha y tabla de conformación en 1.1.6 y 1.1.8.
- `frontend/src/features/tenant/TenantCommitteesPage.tsx`: ficha en el módulo de
  comités.
- `backend/src/modules/tenant/committees/service.ts`: fecha de creación y
  consulta por vigencia del periodo.

## 8. Pruebas

```powershell
cd frontend
npm run typecheck
npx playwright test e2e/standard-workspaces.spec.ts -g "comités explican"
```

La prueba verifica la ficha en 1.1.6, la advertencia de votación no registrada
en 1.1.8, la continuidad de 2027 al abrir el módulo de comités y la ficha del
módulo de comités.
