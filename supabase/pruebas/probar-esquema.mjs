// Prueba el esquema de Supabase en PostgreSQL local (PGlite), simulando
// los usuarios y roles de Supabase. Uso: npm install @electric-sql/pglite && node probar-esquema.mjs
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const aqui = dirname(fileURLToPath(import.meta.url));
const db = await PGlite.create({ extensions: { btree_gist } });

// --- Lo mínimo de Supabase: esquema auth, auth.uid() y roles ---
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  create publication supabase_realtime;
`);
await db.exec(readFileSync(join(aqui, '..', 'schema.sql'), 'utf8'));
await db.exec(readFileSync(join(aqui, '..', 'datos-ejemplo.sql'), 'utf8'));
await db.exec(readFileSync(join(aqui, '..', 'schema.sql'), 'utf8')); // se puede volver a ejecutar

const U = { dir: '11111111-1111-1111-1111-111111111111', ana: '22222222-2222-2222-2222-222222222222', beto: '33333333-3333-3333-3333-333333333333' };
await db.exec(`insert into auth.users values ('${U.dir}','dir@x.cl'),('${U.ana}','ana@x.cl'),('${U.beto}','beto@x.cl')`);

let n = 0, fallas = 0;
const como = async (u, fn) => {
  await db.exec(u ? `set role authenticated; select set_config('request.jwt.claim.sub','${u}',false);` : `set role anon; select set_config('request.jwt.claim.sub','',false);`);
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const ok = (id, desc, cond, extra = '') => { n++; if (!cond) fallas++; console.log(`${cond ? 'APROBADO' : 'FALLA   '}  ${id.padEnd(7)} ${desc}${extra ? '  → ' + extra : ''}`); };
const error = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
const fecha = async (d) => (await db.query(`select (public.hoy_chile() + ${d})::text f`)).rows[0].f;
const f2 = await fecha(2), f3 = await fecha(3), f5 = await fecha(5);

// Perfiles
await como(U.dir, () => db.exec(`insert into perfiles (id,nombre,direccion) values ('${U.dir}','Julio Herrera','Sede social')`));
await db.exec(`update perfiles set rol='directiva' where id='${U.dir}'`); // como en el SQL Editor
await como(U.ana, () => db.exec(`insert into perfiles (id,nombre,direccion) values ('${U.ana}','Ana Torres','Los Olmos 10')`));
let e = await error(() => como(U.beto, () => db.exec(`insert into perfiles (id,nombre,direccion,rol) values ('${U.beto}','Beto','Calle 1','directiva')`)));
ok('RNF-05', 'Un vecino no puede registrarse como directiva', !!e);
await como(U.beto, () => db.exec(`insert into perfiles (id,nombre,direccion) values ('${U.beto}','Beto Rojas','Las Acacias 45')`));
e = await error(() => como(U.ana, () => db.exec(`update perfiles set rol='directiva' where id='${U.ana}'`)));
ok('RNF-05', 'Un vecino no puede cambiarse el rol a directiva', !!e);
const vistos = await como(U.ana, () => db.query(`select id from perfiles`));
ok('RNF-07', 'Un vecino solo ve su propio perfil (y su dirección)', vistos.rows.length === 1);
const vistosDir = await como(U.dir, () => db.query(`select id from perfiles`));
ok('RNF-07', 'La directiva ve los perfiles para revisar solicitudes', vistosDir.rows.length === 3);

// Foro
await como(U.dir, () => db.exec(`insert into noticias (titulo,texto,categoria,firma) values ('Corte de luz','Corte de luz el sábado','seguridad','Directiva')`));
const nid = (await db.query(`select id from noticias where titulo='Corte de luz'`)).rows[0].id;
ok('CP-01', 'La directiva publica un aviso con categoría', !!nid);
e = await error(() => como(U.ana, () => db.exec(`insert into noticias (titulo,texto,categoria) values ('Falso','Aviso falso','eventos')`)));
ok('CP-02', 'Un vecino intenta publicar un aviso y la base de datos lo rechaza', !!e, e || '');
const anonNot = await como(null, () => db.query(`select count(*)::int c from noticias`));
ok('RF-04', 'Cualquier visitante puede leer los avisos', anonNot.rows[0].c === 3);
await como(U.ana, () => db.exec(`insert into comentarios (noticia_id, texto, autor_nombre, de_directiva) values (${nid}, 'Gracias por avisar', 'Otro nombre', true)`));
const c = (await db.query(`select * from comentarios where noticia_id=${nid}`)).rows[0];
ok('CP-03', 'El comentario queda con el nombre real del vecino (no se puede suplantar)', c.autor_nombre === 'Ana Torres' && c.de_directiva === false);
e = await error(() => como(U.ana, () => db.exec(`update comentarios set oculto=true where id=${c.id}`)));
const ocultoTrasVecino = (await db.query(`select oculto from comentarios where id=${c.id}`)).rows[0].oculto;
ok('RF-07', 'Un vecino no puede ocultar comentarios', ocultoTrasVecino === false);
await como(U.dir, () => db.exec(`update comentarios set oculto=true where id=${c.id}`));
const visAna = await como(U.ana, () => db.query(`select count(*)::int c from comentarios where noticia_id=${nid}`));
const visDir = await como(U.dir, () => db.query(`select count(*)::int c from comentarios where noticia_id=${nid}`));
ok('RF-07', 'La directiva oculta un comentario: los vecinos ya no lo ven, la directiva sí', visAna.rows[0].c === 0 && visDir.rows[0].c === 1);

// Reservas
const r1 = await como(U.ana, () => db.query(`select solicitar_reserva('${f2}', 10, 12, 'Cumpleaños') id`));
const s1 = (await db.query(`select * from solicitudes where id=${r1.rows[0].id}`)).rows[0];
ok('CP-06', 'Un vecino pide de 10:00 a 12:00 y queda pendiente', s1.estado === 'pendiente' && s1.hasta - s1.desde === 2);
e = await error(() => como(U.beto, () => db.query(`select solicitar_reserva('${f2}', 11, 13, '')`)));
ok('CP-07', 'Un rango que incluye un bloque ocupado se rechaza e indica cuál', !!e && e.includes('11:00 a 12:00'), e || '');
e = await error(() => como(U.beto, () => db.query(`select solicitar_reserva('${f2}', 10, 12, '')`)));
const activas = (await db.query(`select count(*)::int c from solicitudes where fecha='${f2}' and estado in ('pendiente','aprobada')`)).rows[0].c;
ok('CP-08', 'Dos vecinos piden el mismo bloque: solo una solicitud se registra', !!e && activas === 1, e || '');
e = await error(() => db.exec(`insert into solicitudes (vecino,fecha,desde,hasta) values ('${U.beto}','${f2}',11,12)`));
ok('RNF-06', 'Ni siquiera un insert directo (como superusuario) puede crear un choque', !!e);
e = await error(() => como(U.ana, () => db.exec(`insert into solicitudes (vecino,fecha,desde,hasta) values ('${U.ana}','${f5}',10,11)`)));
ok('RF-12', 'Un vecino no puede saltarse la validación insertando directo en la tabla', !!e);
e = await error(() => como(U.ana, () => db.query(`select bloquear_horario('${f3}', 19, 21, 'clase', 'Zumba')`)));
ok('RF-13', 'Un vecino no puede bloquear horarios', !!e);
await como(U.dir, () => db.query(`select bloquear_horario('${f3}', 19, 21, 'clase', 'Taller de zumba')`));
e = await error(() => como(U.beto, () => db.query(`select solicitar_reserva('${f3}', 18, 20, '')`)));
ok('CP-09', 'Un horario marcado como Clase no se puede solicitar', !!e && e.includes('clase'), e || '');
e = await error(() => como(U.dir, () => db.query(`select bloquear_horario('${f2}', 9, 11, 'bloqueado', 'Limpieza')`)));
ok('RF-13', 'No se puede bloquear un horario con solicitudes activas', !!e, e || '');
const ag = await como(U.beto, () => db.query(`select * from agenda_ocupada(public.hoy_chile(), public.hoy_chile()+13)`));
ok('RNF-07', 'La agenda muestra horas ocupadas sin revelar quién las pidió', ag.rows.length === 1 && ag.rows[0].nombre === null && ag.rows[0].propia === false);
const agDir = await como(U.dir, () => db.query(`select * from agenda_ocupada(public.hoy_chile(), public.hoy_chile()+13)`));
ok('RNF-07', 'La directiva sí ve el nombre en la agenda', agDir.rows[0].nombre === 'Ana Torres');
const solsBeto = await como(U.beto, () => db.query(`select count(*)::int c from solicitudes`));
ok('RNF-07', 'Un vecino no puede leer las solicitudes de otros', solsBeto.rows[0].c === 0);

// Decisiones
e = await error(() => como(U.ana, () => db.query(`select decidir_solicitud(${s1.id}, 'aprobada', '')`)));
ok('RF-11', 'Un vecino no puede aprobar solicitudes (ni la suya)', !!e);
const r2 = await como(U.beto, () => db.query(`select solicitar_reserva('${f5}', 16, 18, 'Once') id`));
e = await error(() => como(U.dir, () => db.query(`select decidir_solicitud(${r2.rows[0].id}, 'rechazada', '')`)));
ok('RF-11', 'Rechazar sin comentario no se permite', !!e, e || '');
await como(U.dir, () => db.query(`select decidir_solicitud(${s1.id}, 'aprobada', 'Aprobada, retira la llave el viernes')`));
await como(U.dir, () => db.query(`select decidir_solicitud(${r2.rows[0].id}, 'rechazada', 'Ese día hay operativo municipal')`));
const est = (await db.query(`select id, estado, comentario from solicitudes order by id`)).rows;
const libreTras = await como(U.ana, () => db.query(`select count(*)::int c from agenda_ocupada('${f5}','${f5}')`));
ok('CP-10', 'Se aprueba una y se rechaza otra; la rechazada vuelve a quedar disponible', est[0].estado === 'aprobada' && est[1].estado === 'rechazada' && libreTras.rows[0].c === 0);
const mias = await como(U.beto, () => db.query(`select estado, comentario from solicitudes`));
ok('RF-14', 'El vecino ve el estado y el comentario de la directiva', mias.rows[0].estado === 'rechazada' && mias.rows[0].comentario.includes('operativo'));
e = await error(() => como(U.dir, () => db.query(`select decidir_solicitud(${s1.id}, 'rechazada', 'cambio')`)));
ok('RF-11', 'Una solicitud ya decidida no se puede volver a decidir', !!e);
const r3 = await como(U.ana, () => db.query(`select solicitar_reserva('${f5}', 9, 10, '') id`));
e = await error(() => como(U.beto, () => db.query(`select cancelar_solicitud(${r3.rows[0].id})`)));
ok('RF-14', 'Un vecino no puede cancelar solicitudes de otro', !!e);
await como(U.ana, () => db.query(`select cancelar_solicitud(${r3.rows[0].id})`));
const r4 = await como(U.beto, () => db.query(`select solicitar_reserva('${f5}', 9, 10, '') id`));
ok('RF-14', 'Al cancelar, el horario queda libre para otro vecino', !!r4.rows[0].id);
e = await error(() => como(U.ana, () => db.query(`select solicitar_reserva(public.hoy_chile() + 20, 10, 11, '')`)));
ok('RF-12', 'No se puede pedir con más de dos semanas de anticipación', !!e);
e = await error(() => como(null, () => db.query(`select solicitar_reserva('${f5}', 12, 13, '')`)));
ok('RF-01', 'Sin ingresar con una cuenta no se puede pedir la sede', !!e);

console.log(`\n${n - fallas} de ${n} pruebas aprobadas`);
process.exit(fallas ? 1 : 0);
