'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp, useCarga } from '@/components/Proveedor';
import { Icono } from '@/components/Iconos';
import { Etiqueta } from '@/components/Etiqueta';
import { BotonConfirmar } from '@/components/BotonConfirmar';
import { CompletarPerfil } from '@/components/CompletarPerfil';
import { fDia, fechaDe, rel } from '@/lib/fechas';
import { mensajeError } from '@/lib/textos';

export default function DetalleNoticia() {
  const { id } = useParams<{ id: string }>();
  const nid = Number(id);
  const { api, perfil, sesion, esDirectiva, aviso, recargar } = useApp();
  const router = useRouter();
  const d = useCarga(async (a) => {
    const [n, cs] = await Promise.all([a.noticia(nid), a.comentarios(nid)]);
    return { n, cs };
  }, [nid]);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [puedeHablar, setPuedeHablar] = useState(false);
  const [hablando, setHablando] = useState(false);

  useEffect(() => {
    setPuedeHablar(typeof window !== 'undefined' && 'speechSynthesis' in window);
    return () => { try { window.speechSynthesis?.cancel(); } catch { /* nada */ } };
  }, []);

  if (d.cargando) return <p className="mut">Cargando aviso…</p>;
  const n = d.datos?.n;
  if (!n) return <div className="card vacio"><h3>Este aviso ya no existe</h3><p><Link className="btn2" href="/">Volver a noticias</Link></p></div>;
  const cs = d.datos!.cs;
  const visibles = cs.filter((c) => !c.oculto).length;

  function leer() {
    const s = window.speechSynthesis;
    if (hablando) { s.cancel(); setHablando(false); return; }
    const u = new SpeechSynthesisUtterance(`${n!.titulo}. ${n!.texto}`);
    u.lang = 'es-CL'; u.rate = 0.95;
    const voz = s.getVoices().find((v) => v.lang.startsWith('es'));
    if (voz) u.voice = voz;
    u.onend = u.onerror = () => setHablando(false);
    s.cancel(); s.speak(u); setHablando(true);
  }
  async function hacer(fn: () => Promise<void>, ok: string) {
    try { await fn(); aviso(ok); recargar(); } catch (x) { aviso(mensajeError(x)); }
  }
  async function comentar(e: React.FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t) { setError('Escribe tu comentario antes de publicarlo.'); return; }
    setEnviando(true); setError('');
    try { await api.comentar(nid, t); setTexto(''); aviso('Comentario publicado.'); recargar(); }
    catch (x) { setError(mensajeError(x)); }
    finally { setEnviando(false); }
  }

  return (
    <>
      <p><Link className="btn2" href="/"><Icono n="back" />Volver a noticias</Link></p>
      <article className="card det">
        <div className="row"><Etiqueta c={n.categoria} />{n.ejemplo && <span className="tag ej">Ejemplo</span>}</div>
        <h2>{n.titulo}</h2>
        <p className="mut">{n.firma} · {fDia(fechaDe(n.creada))} · {rel(n.creada)}{n.editada ? ' · editado' : ''}</p>
        <div className="row" style={{ margin: '14px 0 18px' }}>
          {puedeHablar && <button className="btn2" onClick={leer}><Icono n="spk" />{hablando ? 'Detener lectura' : 'Escuchar noticia'}</button>}
          {esDirectiva && <>
            <Link className="btn2" href={`/noticias/${n.id}/editar`}>Editar</Link>
            <BotonConfirmar texto="Eliminar aviso" alConfirmar={() => hacer(async () => { await api.eliminarNoticia(n.id); router.push('/'); }, 'Aviso eliminado.')} />
          </>}
        </div>
        <div className="txt">{n.texto.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>

        <h3 style={{ fontSize: '1.3rem', margin: '24px 0 4px' }}>Comentarios ({visibles})</h3>
        {cs.length ? cs.map((c) => (
          <div key={c.id} className={`com ${c.oculto ? 'oc' : ''}`}>
            <b>{c.de_directiva && <span className="dirb">Directiva</span>}{c.de_directiva ? '' : c.autor_nombre}</b>
            <span className="mut">{rel(c.creado)}</span>{c.oculto && <span className="mut"> (oculto para los vecinos)</span>}
            <p>{c.texto}</p>
            {esDirectiva ? (
              <div className="row">
                <button className="btn2" onClick={() => hacer(() => api.ocultarComentario(c.id, !c.oculto), c.oculto ? 'Comentario visible otra vez.' : 'Comentario oculto.')}>{c.oculto ? 'Mostrar' : 'Ocultar'}</button>
                <BotonConfirmar texto="Eliminar" alConfirmar={() => hacer(() => api.eliminarComentario(c.id), 'Comentario eliminado.')} />
              </div>
            ) : sesion && c.autor === sesion.uid && (
              <div className="row"><BotonConfirmar texto="Borrar mi comentario" alConfirmar={() => hacer(() => api.eliminarComentario(c.id), 'Comentario eliminado.')} /></div>
            )}
          </div>
        )) : <p className="mut">Nadie ha comentado todavía. ¡Sé el primero!</p>}

        {perfil ? (
          <form onSubmit={comentar} style={{ marginTop: 14 }}>
            <label htmlFor="ctex">Escribe un comentario</label>
            <textarea id="ctex" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Tu comentario" maxLength={1000} />
            {error && <div className="aviso err" role="alert">{error}</div>}
            <p style={{ margin: '10px 0 0' }}><button className="btn" disabled={enviando}>{enviando ? 'Publicando…' : 'Publicar comentario'}</button></p>
          </form>
        ) : <CompletarPerfil accion="comentar" />}
      </article>
    </>
  );
}
