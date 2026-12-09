'use client';
import { useParams } from 'next/navigation';
import { useCarga } from '@/components/Proveedor';
import { FormNoticia } from '@/components/FormNoticia';

export default function EditarNoticia() {
  const { id } = useParams<{ id: string }>();
  const d = useCarga((a) => a.noticia(Number(id)), [id]);
  if (d.cargando) return <p className="mut">Cargando aviso…</p>;
  if (!d.datos) return <div className="card vacio"><h3>Este aviso ya no existe</h3></div>;
  return <FormNoticia key={d.datos.id} inicial={d.datos} />;
}
