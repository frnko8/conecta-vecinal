# Conecta Vecinal

Foro de noticias y arriendo de la sede social de la **Junta de Vecinos Nueva René Schneider**.
Proyecto del Taller Integrador (Universidad Central de Chile, sección 20). Equipo: Franko Lara, Cristian Mautz y Diego Riquelme.

## Tecnologías

| Parte | Tecnología |
|---|---|
| Interfaz | Next.js 16 (App Router), React 19, TypeScript |
| Base de datos | Supabase: PostgreSQL con reglas RLS y funciones SQL |
| Cuentas | Supabase Auth (correo y contraseña; las contraseñas se guardan cifradas) |
| Tiempo real | Supabase Realtime, más una revisión cada 30 segundos |
| Publicación | Vercel |
| App instalable | PWA (manifiesto `app/manifest.ts` y `public/sw.js`) |
| Pruebas | PGlite (PostgreSQL local) para la base de datos y Playwright para la interfaz |

## Estructura

```
app/                  Páginas: / (noticias), /noticias/[id], /noticias/nueva, /noticias/[id]/editar,
                      /sede, /mis-solicitudes, /directiva, /ingresar
components/           Cabecera, Proveedor (sesión y datos), formularios y botones
lib/api-supabase.ts   Conexión con Supabase (consultas y funciones SQL)
lib/api-demo.ts       Modo demostración: mismos datos y reglas, en memoria
lib/agenda.ts         Estados de la agenda (Disponible, Ocupado, Clase, Bloqueado)
supabase/schema.sql   Tablas, reglas de seguridad (RLS) y funciones de reservas
supabase/datos-ejemplo.sql   Avisos iniciales y cómo dar el rol de directiva
supabase/pruebas/     Prueba del esquema en PostgreSQL local (30 casos)
pruebas/interfaz.py   Prueba de la interfaz con Playwright (15 casos)
```

La regla más importante está en la base de datos: la restricción `solicitudes_sin_choque` impide que dos solicitudes pendientes o aprobadas cubran la misma hora del mismo día, incluso si dos vecinos envían la solicitud al mismo tiempo. Las reservas, decisiones y bloqueos pasan por funciones SQL (`solicitar_reserva`, `decidir_solicitud`, `bloquear_horario`, etc.) que vuelven a revisar todo en el servidor.

## Probar en el computador

```bash
npm install
npm run dev        # http://localhost:3000
```

Sin variables de entorno, la página arranca en **modo demostración**: tiene datos de ejemplo, no guarda nada y trae botones para cambiar entre “Vecino/a” y “Directiva”.

## Publicar con Supabase y Vercel

1. **Crear el proyecto en Supabase** (supabase.com → New project; conviene elegir la región São Paulo).
2. En **SQL Editor**, pegar y ejecutar `supabase/schema.sql`. Después ejecutar `supabase/datos-ejemplo.sql` (opcional).
3. En **Authentication → URL Configuration**, poner en *Site URL* la dirección que dará Vercel (por ejemplo `https://conecta-vecinal.vercel.app`) y agregarla también en *Redirect URLs*.
   - Si no quieren que los vecinos confirmen su correo, desactivar *Confirm email* en Authentication → Providers → Email.
4. En **Project Settings → API**, copiar la *Project URL* y la *anon public key*.
5. Subir esta carpeta a un repositorio de GitHub (el `.gitignore` deja fuera `node_modules`, `.next` y `.env`).
6. En **vercel.com → Add New → Project**, importar el repositorio. Vercel detecta Next.js solo. En *Environment Variables* agregar:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon public key
   
   Luego pulsar **Deploy**.
7. **Dar el rol de directiva:** la persona crea su cuenta en la página. Después, en el SQL Editor se ejecuta:
   ```sql
   update public.perfiles set rol = 'directiva'
    where id = (select id from auth.users where email = 'correo@ejemplo.cl');
   ```

Nunca se debe poner la *service_role key* en Vercel ni en el código: la página solo necesita la *anon key*, y la seguridad la dan las reglas RLS.

### Revisión después de publicar

- [ ] Crear una cuenta de vecino, completar el perfil y comentar un aviso.
- [ ] Pedir la sede de 10:00 a 12:00 y verla como “tu solicitud (pendiente)”.
- [ ] Con otra cuenta, intentar pedir 11:00 a 13:00 el mismo día: debe aparecer “El bloque de 11:00 a 12:00 ya está ocupado”.
- [ ] Con la cuenta de directiva: aprobar, rechazar (exige comentario), bloquear y liberar un horario, y publicar un aviso.
- [ ] Con una cuenta de vecino, abrir `/directiva`: debe decir que es solo para la directiva.
- [ ] En el celular: instalar la app con “Instalar app” (Android) o Compartir → Agregar a inicio (iPhone).

## Pruebas

```bash
# Base de datos (PostgreSQL local con PGlite)
cd supabase/pruebas && npm install @electric-sql/pglite && node probar-esquema.mjs

# Interfaz (con la página corriendo en modo demostración)
npm run build && npm start -- -p 3100
pip install playwright && python pruebas/interfaz.py http://localhost:3100
```
