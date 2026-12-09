export type Categoria = 'seguridad' | 'eventos' | 'beneficios' | 'mantencion' | 'generales';
export type Firma = 'Directiva' | 'Presidente' | 'Secretaría' | 'Tesorería';
export type Rol = 'vecino' | 'directiva';
export type EstadoSolicitud = 'pendiente' | 'aprobada' | 'rechazada' | 'cancelada';
export type TipoBloqueo = 'clase' | 'bloqueado';

export interface Perfil { id: string; nombre: string; direccion: string; rol: Rol }
export interface Noticia {
  id: number; titulo: string; texto: string; categoria: Categoria; firma: Firma;
  ejemplo: boolean; creada: string; editada: string | null;
}
export interface NoticiaNueva { titulo: string; texto: string; categoria: Categoria; firma: Firma }
export interface Comentario {
  id: number; noticia_id: number; autor: string | null; autor_nombre: string; texto: string;
  de_directiva: boolean; oculto: boolean; creado: string;
}
export interface Bloqueo { fecha: string; hora: number; tipo: TipoBloqueo; motivo: string }
/** Fila de agenda_ocupada(): horas tomadas por solicitudes pendientes o aprobadas. */
export interface Ocupado {
  id: number; fecha: string; desde: number; hasta: number;
  estado: 'pendiente' | 'aprobada'; propia: boolean; nombre: string | null;
}
export interface Solicitud {
  id: number; vecino: string; fecha: string; desde: number; hasta: number; motivo: string;
  estado: EstadoSolicitud; comentario: string; creada: string; decidida_en: string | null;
  nombre?: string; direccion?: string;
}
export interface Sesion { uid: string; email: string }

export interface ResultadoRegistro { necesitaConfirmar: boolean }

/** Todo lo que la interfaz necesita de la base de datos. Hay dos implementaciones:
 *  Supabase (real) y Demo (en memoria, para mostrar sin guardar datos). */
export interface Api {
  modo: 'supabase' | 'demo';
  sesion(): Promise<Sesion | null>;
  alCambiarSesion(cb: () => void): () => void;
  ingresar(email: string, clave: string): Promise<void>;
  registrar(email: string, clave: string, nombre: string, direccion: string): Promise<ResultadoRegistro>;
  recuperarClave(email: string): Promise<void>;
  cambiarClave(clave: string): Promise<void>;
  salir(): Promise<void>;
  miPerfil(): Promise<Perfil | null>;
  guardarPerfil(nombre: string, direccion: string): Promise<void>;

  noticias(): Promise<Noticia[]>;
  conteoComentarios(): Promise<Record<number, number>>;
  noticia(id: number): Promise<Noticia | null>;
  crearNoticia(n: NoticiaNueva): Promise<number>;
  editarNoticia(id: number, n: NoticiaNueva): Promise<void>;
  eliminarNoticia(id: number): Promise<void>;

  comentarios(noticiaId: number): Promise<Comentario[]>;
  comentar(noticiaId: number, texto: string): Promise<void>;
  ocultarComentario(id: number, oculto: boolean): Promise<void>;
  eliminarComentario(id: number): Promise<void>;

  bloqueos(desde: string, hasta: string): Promise<Bloqueo[]>;
  agenda(desde: string, hasta: string): Promise<Ocupado[]>;
  solicitar(fecha: string, desde: number, hasta: number, motivo: string): Promise<number>;
  misSolicitudes(): Promise<Solicitud[]>;
  cancelarSolicitud(id: number): Promise<void>;
  solicitudesDirectiva(desde: string): Promise<Solicitud[]>;
  decidir(id: number, estado: 'aprobada' | 'rechazada', comentario: string): Promise<void>;
  bloquear(fecha: string, desde: number, hasta: number, tipo: TipoBloqueo, motivo: string): Promise<void>;
  liberar(fecha: string, desde: number, hasta: number): Promise<void>;

  /** Avisa cuando cambian datos (tiempo real). Devuelve la función para dejar de escuchar. */
  suscribir(cb: () => void): () => void;
}
