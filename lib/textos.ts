import type { Categoria, Firma } from './tipos';
export const CATS: Record<Categoria, [string, string]> = {
  seguridad: ['Seguridad', 'c-seg'], eventos: ['Eventos', 'c-eve'], beneficios: ['Beneficios', 'c-ben'],
  mantencion: ['Mantención', 'c-man'], generales: ['Noticias generales', 'c-gen'],
};
export const FIRMAS: Firma[] = ['Directiva', 'Presidente', 'Secretaría', 'Tesorería'];
export const EST = {
  disp: ['○', 'Disponible'], ocup: ['●', 'Ocupado'], clase: ['▲', 'Clase o taller'],
  bloq: ['✕', 'Bloqueado'], pasado: ['–', 'Ya pasó'],
} as const;
export const ESOL = { pendiente: '◷ Pendiente', aprobada: '✓ Aprobada', rechazada: '✕ Rechazada', cancelada: '– Cancelada' } as const;

/** Convierte errores de Supabase/PostgreSQL en mensajes claros para vecinos. */
export function mensajeError(e: unknown): string {
  const err = e as { message?: string; code?: string; status?: number } | null;
  const m = err?.message ?? '';
  if (/Invalid login credentials/i.test(m)) return 'El correo o la contraseña no coinciden. Revísalos e inténtalo otra vez.';
  if (/Email not confirmed/i.test(m)) return 'Aún no confirmas tu correo. Revisa tu bandeja de entrada (y la carpeta de spam).';
  if (/already registered|already been registered/i.test(m)) return 'Ya existe una cuenta con ese correo. Usa “Ingresar”.';
  if (/Password should be at least/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres.';
  if (/row-level security|permission denied/i.test(m) || err?.code === '42501') return 'No tienes permiso para hacer esto.';
  if (/Failed to fetch|NetworkError|network|timed out|abort/i.test(m)) return 'No se pudo conectar. Revisa tu internet e inténtalo otra vez.';
  if (/check constraint|violates/i.test(m)) return 'Revisa los datos: algún campo es muy corto o muy largo.';
  // Los mensajes que escribimos en las funciones SQL ya están en español claro.
  if (m && /[áéíóúñ¿]|Elige|Debes|Solo|Escribe|Antes|Ese|Esta|No se puede|La /.test(m)) return m;
  return 'No se pudo guardar. Revisa tu conexión e inténtalo otra vez.';
}
