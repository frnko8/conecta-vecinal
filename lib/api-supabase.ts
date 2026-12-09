import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Api, Comentario, Noticia, NoticiaNueva, Ocupado, Perfil, Solicitud, Bloqueo } from './tipos';

/** Lanza el error de Supabase para que la interfaz muestre el mensaje. */
function ok<R extends { data: unknown; error: unknown }>(r: R): NonNullable<R['data']> {
  if (r.error) throw r.error;
  return r.data as NonNullable<R['data']>;
}

export function crearApiSupabase(url: string, clave: string): Api {
  const sb: SupabaseClient = createClient(url, clave, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    // Con mala señal, mejor avisar a los 15 s que dejar la pantalla "cargando" para siempre.
    global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(15000) }) },
  });

  async function uid(): Promise<string | null> {
    const { data } = await sb.auth.getSession();
    return data.session?.user.id ?? null;
  }

  return {
    modo: 'supabase',

    async sesion() {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      return u ? { uid: u.id, email: u.email ?? '' } : null;
    },
    alCambiarSesion(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb());
      return () => data.subscription.unsubscribe();
    },
    async ingresar(email, clave) {
      ok(await sb.auth.signInWithPassword({ email, password: clave }));
    },
    async registrar(email, clave, nombre, direccion) {
      const r = ok(await sb.auth.signUp({
        email, password: clave,
        options: {
          data: { nombre, direccion },
          emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/ingresar` : undefined,
        },
      }));
      // Con "confirmar correo" activo, Supabase no avisa si el correo ya existía: devuelve identities vacío.
      if (r.user && Array.isArray(r.user.identities) && r.user.identities.length === 0) {
        throw { message: 'User already registered' };
      }
      if (r.session) {
        ok(await sb.from('perfiles').insert({ id: r.user!.id, nombre, direccion }));
        return { necesitaConfirmar: false };
      }
      return { necesitaConfirmar: true };
    },
    async recuperarClave(email) {
      ok(await sb.auth.resetPasswordForEmail(email, {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/ingresar?nueva=1` : undefined,
      }));
    },
    async cambiarClave(clave) { ok(await sb.auth.updateUser({ password: clave })); },
    async salir() { await sb.auth.signOut(); },

    async miPerfil() {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      if (!u) return null;
      const p = ok(await sb.from('perfiles').select('id,nombre,direccion,rol').eq('id', u.id).maybeSingle()) as Perfil | null;
      if (p) return p;
      // Primera vez que entra después de confirmar el correo: crear el perfil con lo que escribió al registrarse.
      const m = u.user_metadata as { nombre?: string; direccion?: string };
      if (m?.nombre && m?.direccion) {
        const r = await sb.from('perfiles').insert({ id: u.id, nombre: m.nombre, direccion: m.direccion });
        if (!r.error) return { id: u.id, nombre: m.nombre, direccion: m.direccion, rol: 'vecino' };
      }
      return null;
    },
    async guardarPerfil(nombre, direccion) {
      const id = await uid();
      if (!id) throw { message: 'Debes ingresar con tu cuenta.' };
      const existe = ok(await sb.from('perfiles').select('id').eq('id', id).maybeSingle());
      if (existe) ok(await sb.from('perfiles').update({ nombre, direccion }).eq('id', id));
      else ok(await sb.from('perfiles').insert({ id, nombre, direccion }));
    },

    async noticias() {
      return ok(await sb.from('noticias').select('id,titulo,texto,categoria,firma,ejemplo,creada,editada').order('creada', { ascending: false })) as Noticia[];
    },
    async conteoComentarios() {
      const filas = ok(await sb.from('comentarios').select('noticia_id').eq('oculto', false)) as { noticia_id: number }[];
      const c: Record<number, number> = {};
      for (const f of filas) c[f.noticia_id] = (c[f.noticia_id] ?? 0) + 1;
      return c;
    },
    async noticia(id) {
      return ok(await sb.from('noticias').select('id,titulo,texto,categoria,firma,ejemplo,creada,editada').eq('id', id).maybeSingle()) as Noticia | null;
    },
    async crearNoticia(n: NoticiaNueva) {
      const r = ok(await sb.from('noticias').insert(n).select('id').single()) as { id: number };
      return r.id;
    },
    async editarNoticia(id, n) { ok(await sb.from('noticias').update(n).eq('id', id)); },
    async eliminarNoticia(id) { ok(await sb.from('noticias').delete().eq('id', id)); },

    async comentarios(noticiaId) {
      return ok(await sb.from('comentarios').select('*').eq('noticia_id', noticiaId).order('creado')) as Comentario[];
    },
    async comentar(noticiaId, texto) {
      // autor, autor_nombre y de_directiva los completa el servidor (trigger antes_de_comentar).
      ok(await sb.from('comentarios').insert({ noticia_id: noticiaId, texto }));
    },
    async ocultarComentario(id, oculto) { ok(await sb.from('comentarios').update({ oculto }).eq('id', id)); },
    async eliminarComentario(id) { ok(await sb.from('comentarios').delete().eq('id', id)); },

    async bloqueos(desde, hasta) {
      return ok(await sb.from('bloqueos').select('*').gte('fecha', desde).lte('fecha', hasta)) as Bloqueo[];
    },
    async agenda(desde, hasta) {
      return ok(await sb.rpc('agenda_ocupada', { p_desde: desde, p_hasta: hasta })) as Ocupado[];
    },
    async solicitar(fecha, desde, hasta, motivo) {
      return ok(await sb.rpc('solicitar_reserva', { p_fecha: fecha, p_desde: desde, p_hasta: hasta, p_motivo: motivo })) as number;
    },
    async misSolicitudes() {
      const id = await uid();
      if (!id) return [];
      return ok(await sb.from('solicitudes').select('*').eq('vecino', id).neq('estado', 'cancelada').order('fecha').order('desde')) as Solicitud[];
    },
    async cancelarSolicitud(id) { ok(await sb.rpc('cancelar_solicitud', { p_id: id })); },
    async solicitudesDirectiva(desde) {
      const filas = ok(await sb.from('solicitudes').select('*, perfiles(nombre,direccion)')
        .gte('fecha', desde).neq('estado', 'cancelada').order('fecha').order('desde')) as (Solicitud & { perfiles: { nombre: string; direccion: string } | null })[];
      return filas.map(({ perfiles, ...s }) => ({ ...s, nombre: perfiles?.nombre, direccion: perfiles?.direccion }));
    },
    async decidir(id, estado, comentario) {
      ok(await sb.rpc('decidir_solicitud', { p_id: id, p_estado: estado, p_comentario: comentario }));
    },
    async bloquear(fecha, desde, hasta, tipo, motivo) {
      ok(await sb.rpc('bloquear_horario', { p_fecha: fecha, p_desde: desde, p_hasta: hasta, p_tipo: tipo, p_motivo: motivo }));
    },
    async liberar(fecha, desde, hasta) {
      ok(await sb.rpc('liberar_horario', { p_fecha: fecha, p_desde: desde, p_hasta: hasta }));
    },

    suscribir(cb) {
      const canal = sb.channel('conecta-vecinal');
      for (const tabla of ['noticias', 'comentarios', 'bloqueos', 'solicitudes']) {
        canal.on('postgres_changes', { event: '*', schema: 'public', table: tabla }, () => cb());
      }
      canal.subscribe();
      return () => { void sb.removeChannel(canal); };
    },
  };
}
