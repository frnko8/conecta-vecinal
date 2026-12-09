// Modo demostración: mismos datos y reglas que el servidor, pero en memoria.
// Sirve para mostrar la página sin conectar Supabase; al recargar, todo vuelve al inicio.
import type { Api, Bloqueo, Comentario, Noticia, Perfil, Rol, Solicitud } from './tipos';
import { ahoraChile, diaSemana, hh, hoyK, sumarDias } from './fechas';

const H = 36e5;
const hace = (ms: number) => new Date(Date.now() - ms).toISOString();
const err = (message: string) => ({ message });
const espera = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 60));
const copia = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

interface Estado {
  rol: Rol; perfiles: Perfil[]; noticias: Noticia[]; comentarios: Comentario[];
  bloqueos: Bloqueo[]; solicitudes: Solicitud[]; seq: number;
}

function semilla(): Estado {
  const t = hoyK(), di = (i: number) => sumarDias(t, i);
  const perfiles: Perfil[] = [
    { id: 'yo', nombre: 'María González', direccion: 'Los Aromos 123', rol: 'vecino' },
    { id: 'dir', nombre: 'Julio Herrera', direccion: 'Sede social', rol: 'directiva' },
    { id: 'v2', nombre: 'Juan Pérez', direccion: 'Las Acacias 45', rol: 'vecino' },
    { id: 'v3', nombre: 'Rosa Muñoz', direccion: 'Pasaje 3, casa 12', rol: 'vecino' },
  ];
  const n = (id: number, titulo: string, categoria: Noticia['categoria'], firma: Noticia['firma'], ms: number, texto: string, ejemplo = false): Noticia =>
    ({ id, titulo, categoria, firma, creada: hace(ms), editada: null, texto, ejemplo });
  const noticias = [
    n(1, 'Corte de luz programado este sábado', 'seguridad', 'Directiva', 2 * H, 'La empresa eléctrica informó un corte de luz entre las 10:00 y las 14:00 horas en todo el sector, por trabajos en el tendido.\nLes pedimos desconectar los aparatos eléctricos antes del corte y tener a mano una linterna. Si conoce a un vecino que use equipos médicos con electricidad, avísele con tiempo.'),
    n(2, 'Asamblea general de vecinos: martes a las 19:00', 'eventos', 'Presidente', 26 * H, 'Invitamos a todos los vecinos a la asamblea general en la sede social. Revisaremos el presupuesto anual de la junta y las ideas para mejorar la plaza.'),
    n(3, 'Poda de árboles en calle Los Aromos', 'mantencion', 'Directiva', 72 * H, 'La municipalidad realizará la poda de árboles el miércoles en la mañana. Por favor, no estacionen autos bajo los árboles entre las 8:00 y las 13:00.'),
    n(4, 'Inscripciones abiertas para el taller de zumba', 'beneficios', 'Secretaría', 120 * H, 'El taller de zumba es gratuito para los vecinos y se realiza martes y jueves de 19:00 a 21:00 en la sede social.'),
    n(5, 'Nuevo horario de atención de la directiva', 'generales', 'Directiva', 192 * H, 'Desde este mes, la directiva atenderá en la sede los lunes de 18:00 a 20:00 y los sábados de 10:00 a 12:00.'),
    n(6, 'Reunión con Carabineros por la seguridad del sector', 'seguridad', 'Presidente', 288 * H, 'Se coordinaron rondas preventivas en las noches. Si ve algo sospechoso, llame al plan cuadrante y avise a la directiva.'),
  ];
  const c = (id: number, noticia_id: number, autor: string, texto: string, ms: number, dir = false): Comentario => ({
    id, noticia_id, autor, texto, creado: hace(ms), oculto: false, de_directiva: dir,
    autor_nombre: perfiles.find((p) => p.id === autor)!.nombre,
  });
  const comentarios = [
    c(1, 2, 'v2', '¿Se podrá participar por videollamada?', 20 * H),
    c(2, 3, 'v3', 'Gracias por avisar, sacaremos los autos temprano.', 48 * H),
    c(3, 1, 'yo', 'Gracias por avisar. ¿Se sabe si también cortarán el agua?', 1.5 * H),
    c(4, 1, 'dir', 'No, solo la luz. Si hay cambios lo avisaremos aquí mismo.', 1.2 * H, true),
    c(5, 1, 'v2', 'Yo tengo una linterna extra si alguien necesita.', 0.7 * H),
  ];
  const s = (id: number, vecino: string, fecha: string, desde: number, hasta: number, motivo: string, estado: Solicitud['estado'], comentario: string, ms: number): Solicitud =>
    ({ id, vecino, fecha, desde, hasta, motivo, estado, comentario, creada: hace(ms), decidida_en: estado === 'pendiente' ? null : hace(ms / 2) });
  const solicitudes = [
    s(1, 'v2', di(2), 18, 20, 'Cumpleaños de mi hija', 'pendiente', '', 5 * H),
    s(2, 'v3', di(3), 10, 13, 'Reunión del club de adulto mayor', 'aprobada', 'Aprobada. Recuerden dejar la sede limpia.', 30 * H),
    s(3, 'yo', di(5), 16, 18, 'Once familiar', 'pendiente', '', 3 * H),
    s(4, 'yo', di(6), 10, 12, 'Reunión de apoderados', 'rechazada', 'Ese día la sede se usará para un operativo municipal. Te sugerimos pedir el domingo.', 40 * H),
    s(5, 'yo', di(4), 15, 18, 'Bingo solidario', 'aprobada', 'Aprobada. Retira la llave el viernes en la secretaría.', 50 * H),
  ];
  const bloqueos: Bloqueo[] = [];
  for (let i = 0; i < 14; i++) {
    const k = di(i), w = diaSemana(k);
    if (w === 2 || w === 4) for (const h of [19, 20]) bloqueos.push({ fecha: k, hora: h, tipo: 'clase', motivo: 'Taller de zumba' });
  }
  for (const h of [9, 10]) bloqueos.push({ fecha: di(2), hora: h, tipo: 'bloqueado', motivo: 'Limpieza de la sede' });
  return { rol: 'vecino', perfiles, noticias, comentarios, bloqueos, solicitudes, seq: 100 };
}

let st: Estado | null = null;
const S = () => (st ??= semilla());
const oyentes = new Set<() => void>();
const sesionOyentes = new Set<() => void>();
const avisar = () => setTimeout(() => oyentes.forEach((f) => f()), 0);
const yo = () => (S().rol === 'directiva' ? 'dir' : 'yo');
const perfilDe = (id: string) => S().perfiles.find((p) => p.id === id)!;
const esDir = () => S().rol === 'directiva';
const activa = (x: Solicitud) => x.estado === 'pendiente' || x.estado === 'aprobada';

export function cambiarRolDemo(rol: Rol) { S().rol = rol; sesionOyentes.forEach((f) => f()); }
export function rolDemo(): Rol { return S().rol; }

export function crearApiDemo(): Api {
  return {
    modo: 'demo',
    async sesion() { return { uid: yo(), email: yo() === 'dir' ? 'directiva@ejemplo.cl' : 'maria@ejemplo.cl' }; },
    alCambiarSesion(cb) { sesionOyentes.add(cb); return () => { sesionOyentes.delete(cb); }; },
    async ingresar() { /* en demo siempre hay sesión */ },
    async registrar() { return { necesitaConfirmar: false }; },
    async recuperarClave() { /* nada que enviar en demo */ },
    async cambiarClave() { /* nada que cambiar en demo */ },
    async salir() { /* en demo no se cierra sesión */ },
    async miPerfil() { return espera(copia(perfilDe(yo()))); },
    async guardarPerfil(nombre, direccion) { Object.assign(perfilDe(yo()), { nombre, direccion }); avisar(); },

    async noticias() { return espera(copia([...S().noticias].sort((a, b) => b.creada.localeCompare(a.creada)))); },
    async conteoComentarios() {
      const c: Record<number, number> = {};
      for (const x of S().comentarios) if (!x.oculto) c[x.noticia_id] = (c[x.noticia_id] ?? 0) + 1;
      return espera(c);
    },
    async noticia(id) { return espera(copia(S().noticias.find((n) => n.id === id) ?? null)); },
    async crearNoticia(n) {
      if (!esDir()) throw err('No tienes permiso para hacer esto.');
      const id = ++S().seq;
      S().noticias.push({ ...n, id, ejemplo: false, creada: new Date().toISOString(), editada: null });
      avisar(); return id;
    },
    async editarNoticia(id, n) {
      if (!esDir()) throw err('No tienes permiso para hacer esto.');
      Object.assign(S().noticias.find((x) => x.id === id)!, n, { editada: new Date().toISOString() }); avisar();
    },
    async eliminarNoticia(id) {
      if (!esDir()) throw err('No tienes permiso para hacer esto.');
      S().noticias = S().noticias.filter((x) => x.id !== id);
      S().comentarios = S().comentarios.filter((x) => x.noticia_id !== id); avisar();
    },

    async comentarios(noticiaId) {
      return espera(copia(S().comentarios.filter((c) => c.noticia_id === noticiaId && (esDir() || !c.oculto)).sort((a, b) => a.creado.localeCompare(b.creado))));
    },
    async comentar(noticiaId, texto) {
      const t = texto.trim();
      if (!t || t.length > 1000) throw err('Escribe un comentario de hasta 1000 caracteres.');
      const p = perfilDe(yo());
      S().comentarios.push({ id: ++S().seq, noticia_id: noticiaId, autor: p.id, autor_nombre: p.nombre, texto: t, de_directiva: p.rol === 'directiva', oculto: false, creado: new Date().toISOString() });
      avisar();
    },
    async ocultarComentario(id, oculto) {
      if (!esDir()) throw err('No tienes permiso para hacer esto.');
      S().comentarios.find((c) => c.id === id)!.oculto = oculto; avisar();
    },
    async eliminarComentario(id) {
      const c = S().comentarios.find((x) => x.id === id);
      if (!c || (!esDir() && c.autor !== yo())) throw err('No tienes permiso para hacer esto.');
      S().comentarios = S().comentarios.filter((x) => x.id !== id); avisar();
    },

    async bloqueos(desde, hasta) { return espera(copia(S().bloqueos.filter((b) => b.fecha >= desde && b.fecha <= hasta))); },
    async agenda(desde, hasta) {
      return espera(S().solicitudes.filter((s) => activa(s) && s.fecha >= desde && s.fecha <= hasta).map((s) => ({
        id: s.id, fecha: s.fecha, desde: s.desde, hasta: s.hasta, estado: s.estado as 'pendiente' | 'aprobada',
        propia: s.vecino === yo(), nombre: esDir() ? perfilDe(s.vecino).nombre : null,
      })));
    },
    // Mismas reglas que la función solicitar_reserva() de schema.sql.
    async solicitar(fecha, desde, hasta, motivo) {
      const n = ahoraChile();
      if (!(desde >= 9 && hasta <= 22 && desde < hasta)) throw err('Elige una hora de inicio y una de término entre las 09:00 y las 22:00.');
      if (fecha < n.fecha || fecha > sumarDias(n.fecha, 13)) throw err('Solo se puede pedir la sede desde hoy y hasta dos semanas más.');
      if (fecha === n.fecha && desde <= n.hora) throw err('Ese horario ya pasó. Elige una hora más tarde.');
      const b = S().bloqueos.filter((x) => x.fecha === fecha && x.hora >= desde && x.hora < hasta).sort((a, z) => a.hora - z.hora)[0];
      if (b) throw err(`El bloque de ${hh(b.hora)} a ${hh(b.hora + 1)} está ${b.tipo === 'clase' ? 'reservado para una clase o taller' : 'bloqueado'}. Elige un horario disponible.`);
      const ch = S().solicitudes.filter((x) => activa(x) && x.fecha === fecha && x.desde < hasta && desde < x.hasta).sort((a, z) => a.desde - z.desde)[0];
      if (ch) { const h = Math.max(ch.desde, desde); throw err(`El bloque de ${hh(h)} a ${hh(h + 1)} ya está ocupado. Elige un horario disponible.`); }
      const id = ++S().seq;
      S().solicitudes.push({ id, vecino: yo(), fecha, desde, hasta, motivo: motivo.trim().slice(0, 200), estado: 'pendiente', comentario: '', creada: new Date().toISOString(), decidida_en: null });
      avisar(); return id;
    },
    async misSolicitudes() {
      return espera(copia(S().solicitudes.filter((s) => s.vecino === yo() && s.estado !== 'cancelada')));
    },
    async cancelarSolicitud(id) {
      const s = S().solicitudes.find((x) => x.id === id);
      if (!s || s.vecino !== yo() || s.estado !== 'pendiente') throw err('Solo puedes cancelar tus solicitudes pendientes.');
      s.estado = 'cancelada'; avisar();
    },
    async solicitudesDirectiva(desde) {
      if (!esDir()) return [];
      return espera(S().solicitudes.filter((s) => s.fecha >= desde && s.estado !== 'cancelada')
        .map((s) => ({ ...copia(s), nombre: perfilDe(s.vecino).nombre, direccion: perfilDe(s.vecino).direccion })));
    },
    async decidir(id, estado, comentario) {
      if (!esDir()) throw err('Solo la directiva puede aprobar o rechazar solicitudes.');
      const com = comentario.trim().slice(0, 300);
      if (estado === 'rechazada' && !com) throw err('Escribe el motivo del rechazo para que el vecino entienda la decisión.');
      const s = S().solicitudes.find((x) => x.id === id);
      if (!s || s.estado !== 'pendiente') throw err('Esta solicitud ya no está pendiente.');
      if (estado === 'aprobada' && S().bloqueos.some((b) => b.fecha === s.fecha && b.hora >= s.desde && b.hora < s.hasta))
        throw err('No se puede aprobar: parte de ese horario está bloqueado por la directiva.');
      Object.assign(s, { estado, comentario: com, decidida_en: new Date().toISOString() }); avisar();
    },
    async bloquear(fecha, desde, hasta, tipo, motivo) {
      if (!esDir()) throw err('Solo la directiva puede bloquear horarios.');
      if (!(desde >= 9 && hasta <= 22 && desde < hasta)) throw err('La hora de término debe ser después de la hora de inicio.');
      const n = S().solicitudes.filter((x) => activa(x) && x.fecha === fecha && x.desde < hasta && desde < x.hasta).length;
      if (n) throw err(`Ese horario tiene ${n} solicitud(es) pendientes o aprobadas. Recházalas primero o elige otro horario.`);
      S().bloqueos = S().bloqueos.filter((b) => !(b.fecha === fecha && b.hora >= desde && b.hora < hasta));
      for (let h = desde; h < hasta; h++) S().bloqueos.push({ fecha, hora: h, tipo, motivo: motivo.trim().slice(0, 80) });
      avisar();
    },
    async liberar(fecha, desde, hasta) {
      if (!esDir()) throw err('Solo la directiva puede liberar horarios.');
      S().bloqueos = S().bloqueos.filter((b) => !(b.fecha === fecha && b.hora >= desde && b.hora < hasta)); avisar();
    },
    suscribir(cb) { oyentes.add(cb); return () => { oyentes.delete(cb); }; },
  };
}
