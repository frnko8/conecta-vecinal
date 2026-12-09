// Todas las fechas se calculan con la hora de Chile, igual que en la base de datos.
const TZ = 'America/Santiago';
export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DC = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MC = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const HORAS = Array.from({ length: 13 }, (_, i) => 9 + i); // 09:00 … 21:00 (último bloque termina 22:00)

const pad = (n: number) => String(n).padStart(2, '0');
export const hh = (h: number) => pad(h) + ':00';
export const horas = (n: number) => (n === 1 ? '1 hora' : `${n} horas`);

function partes(d: Date) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '00';
  return { fecha: `${g('year')}-${g('month')}-${g('day')}`, hora: Number(g('hour')) % 24 };
}
export const ahoraChile = () => partes(new Date());
export const hoyK = () => ahoraChile().fecha;
export const fechaDe = (iso: string) => partes(new Date(iso)).fecha;

const utc = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const sumarDias = (k: string, n: number) => { const d = utc(k); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const diasAgenda = () => { const h = hoyK(); return Array.from({ length: 14 }, (_, i) => sumarDias(h, i)); };
export const diaSemana = (k: string) => utc(k).getUTCDay();
export const numDia = (k: string) => utc(k).getUTCDate();
export const mesCorto = (k: string) => MC[utc(k).getUTCMonth()];
export const fDia = (k: string) => { const d = utc(k); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MES[d.getUTCMonth()]}`; };

export function rel(iso: string): string {
  const ms = new Date(iso).getTime();
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'Hace un momento';
  if (s < 3600) return `Hace ${Math.floor(s / 60)} min`;
  if (s < 86400) { const h = Math.floor(s / 3600); return h === 1 ? 'Hace 1 hora' : `Hace ${h} horas`; }
  const dd = Math.round((utc(hoyK()).getTime() - utc(fechaDe(iso)).getTime()) / 864e5);
  if (dd <= 1) return 'Ayer';
  if (dd < 7) return `Hace ${dd} días`;
  const k = fechaDe(iso);
  return `${numDia(k)} de ${mesCorto(k)}.`;
}
