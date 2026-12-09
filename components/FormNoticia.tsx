'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useApp } from './Proveedor';
import { Icono } from './Iconos';
import { CATS, FIRMAS, mensajeError } from '@/lib/textos';
import type { Categoria, Firma, Noticia } from '@/lib/tipos';

export function FormNoticia({ inicial }: { inicial?: Noticia }) {
  const { api, esDirectiva, aviso, recargar } = useApp();
  const router = useRouter();
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '');
  const [texto, setTexto] = useState(inicial?.texto ?? '');
  const [categoria, setCategoria] = useState<Categoria>(inicial?.categoria ?? 'seguridad');
  const [firma, setFirma] = useState<Firma>(inicial?.firma ?? 'Directiva');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const volver = inicial ? `/noticias/${inicial.id}` : '/';

  if (!esDirectiva) return <div className="card vacio"><h3>Solo la directiva puede publicar avisos</h3><p><Link className="btn2" href="/">Volver a noticias</Link></p></div>;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const n = { titulo: titulo.trim(), texto: texto.trim(), categoria, firma };
    if (n.titulo.length < 3 || n.texto.length < 3) { setError('Escribe un título y el texto del aviso.'); return; }
    setEnviando(true); setError('');
    try {
      if (inicial) { await api.editarNoticia(inicial.id, n); aviso('Cambios guardados.'); recargar(); router.push(`/noticias/${inicial.id}`); }
      else { const id = await api.crearNoticia(n); aviso('Aviso publicado.'); recargar(); router.push(`/noticias/${id}`); }
    } catch (x) { setError(mensajeError(x)); setEnviando(false); }
  }

  return (
    <>
      <p><Link className="btn2" href={volver}><Icono n="back" />Volver</Link></p>
      <form className="card det" onSubmit={enviar}>
        <h2 style={{ marginTop: 0 }}>{inicial ? 'Editar aviso' : 'Nuevo aviso'}</h2>
        <div className="campo"><label htmlFor="ftit">Título</label><input id="ftit" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Corte de agua el martes" maxLength={140} /></div>
        <div className="dos">
          <div className="campo"><label htmlFor="fcat">Categoría</label>
            <select id="fcat" value={categoria} onChange={(e) => setCategoria(e.target.value as Categoria)}>
              {(Object.entries(CATS) as [Categoria, [string, string]][]).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
            </select></div>
          <div className="campo"><label htmlFor="ffir">Firma</label>
            <select id="ffir" value={firma} onChange={(e) => setFirma(e.target.value as Firma)}>
              {FIRMAS.map((f) => <option key={f}>{f}</option>)}
            </select></div>
        </div>
        <div className="campo"><label htmlFor="ftex">Texto del aviso</label><textarea id="ftex" rows={7} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Explica qué pasa, cuándo y qué deben hacer los vecinos." maxLength={5000} /></div>
        {error && <div className="aviso err" role="alert">{error}</div>}
        <div className="row">
          <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : inicial ? 'Guardar cambios' : 'Publicar aviso'}</button>
          <Link className="btn2" href={volver}>Cancelar</Link>
        </div>
      </form>
    </>
  );
}
