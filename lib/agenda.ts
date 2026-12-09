import type { Bloqueo, Ocupado } from './tipos';
import { ahoraChile, hh, HORAS } from './fechas';
import { EST } from './textos';

export type EstadoHora =
  | { s: 'disp' } | { s: 'pasado' }
  | { s: 'clase' | 'bloq'; motivo: string }
  | { s: 'ocup'; oc: Ocupado };

export function estadoHora(d: string, h: number, bloqueos: Bloqueo[], ocupados: Ocupado[]): EstadoHora {
  const n = ahoraChile();
  if (d < n.fecha || (d === n.fecha && h <= n.hora)) return { s: 'pasado' };
  const b = bloqueos.find((x) => x.fecha === d && x.hora === h);
  if (b) return { s: b.tipo === 'clase' ? 'clase' : 'bloq', motivo: b.motivo };
  const o = ocupados.find((x) => x.fecha === d && x.desde <= h && h < x.hasta);
  if (o) return { s: 'ocup', oc: o };
  return { s: 'disp' };
}
export const libres = (d: string, b: Bloqueo[], o: Ocupado[]) => HORAS.filter((h) => estadoHora(d, h, b, o).s === 'disp');

/** Aviso previo en pantalla. La validación que manda es la del servidor (solicitar_reserva). */
export function problemaRango(d: string, a: number, z: number, b: Bloqueo[], o: Ocupado[]): string {
  for (let h = a; h < z; h++) {
    const e = estadoHora(d, h, b, o);
    if (e.s !== 'disp') return `El bloque de ${hh(h)} a ${hh(h + 1)} está ${EST[e.s][1].toLowerCase()}. Elige un horario disponible.`;
  }
  return '';
}

export interface Rango { fecha: string; tipo: 'clase' | 'bloqueado'; motivo: string; a: number; b: number }
export function rangos(bloqueos: Bloqueo[]): Rango[] {
  const bs = [...bloqueos].sort((x, y) => (x.fecha + String(x.hora).padStart(2, '0')).localeCompare(y.fecha + String(y.hora).padStart(2, '0')));
  const out: Rango[] = [];
  for (const b of bs) {
    const l = out[out.length - 1];
    if (l && l.fecha === b.fecha && l.tipo === b.tipo && l.motivo === b.motivo && l.b === b.hora) l.b++;
    else out.push({ fecha: b.fecha, tipo: b.tipo, motivo: b.motivo, a: b.hora, b: b.hora + 1 });
  }
  return out;
}
