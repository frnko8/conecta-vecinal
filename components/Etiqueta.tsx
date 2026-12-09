import { CATS } from '@/lib/textos';
import type { Categoria } from '@/lib/tipos';
export function Etiqueta({ c }: { c: Categoria }) {
  const [t, cls] = CATS[c] ?? CATS.generales;
  return <span className={`tag ${cls}`}>{t}</span>;
}
