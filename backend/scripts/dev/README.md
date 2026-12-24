# Scripts de desarrollo

Herramientas manuales que no forman parte del build ni del runtime de la API.
Se ejecutan desde `backend/` con `npx tsx scripts/dev/<script>.ts`.

| Script | Uso |
|---|---|
| `apply-db-password.ts` | Rota la contraseña de la base y actualiza `.env.local`. Requiere `backend/.local/new-db-password.txt`. |
| `gen-link.ts` | Genera un enlace de recuperación de Supabase Auth para un correo. |
| `validate-rls.ts` | Ejecuta `supabase/tests/rls-isolation.sql` contra la base real. |
| `validate-doc-requests.ts` | Certifica la regla de documentos solicitados y el cierre de ciclo. |
| `validate-storage-api.ts` | Certifica el aislamiento de Storage por tenant vía API. |

Ninguno se ejecuta automáticamente en CI ni en producción.
