'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApp, useCarga } from '@/components/Proveedor';
import { Icono } from '@/components/Iconos';
import { Etiqueta } from '@/components/Etiqueta';
import { CATS } from '@/lib/textos';
import { diasAgenda, fDia, hh, hoyK, rel } from '@/lib/fechas';
import { rangos } from '@/lib/agenda';
import type { Categoria } from '@/lib/tipos';

function Semana() {
  const hoy = hoyK(), lim = diasAgenda()[6];
  const d = useCarga(async (a) => {
    const [b, o] = await Promise.all([a.bloqueos(hoy, lim), a.agenda(hoy, lim)]);
    return { ev: rangos(b).slice(0, 5), ap: o.filter((x) => x.estado === 'aprobada').length };
  }, [hoy, lim]);
  const ev = d.datos?.ev ?? [], ap = d.datos?.ap ?? 0;
  return (
    <aside className="card semana">
      <h3>Esta semana en la sede</h3>
      {ev.length ? (
        <ul>{ev.map((r) => (
          <li key={r.fecha + r.a} className={r.tipo === 'clase' ? 'clase' : 'bloq'}>
            <b>{fDia(r.fecha)}</b><span>{hh(r.a)} a {hh(r.b)} · {r.motivo || (r.tipo === 'clase' ? 'Clase o taller' : 'Bloqueado')}</span>
          </li>))}
        </ul>
      ) : <p className="mut">{d.error ? 'No se pudo cargar la agenda.' : d.cargando ? 'Cargando…' : 'No hay clases ni bloqueos esta semana.'}</p>}
      <p className="mut" style={{ margin: '0 0 12px' }}>{ap === 1 ? '1 reserva aprobada' : `${ap} reservas aprobadas`} en los próximos 7 días.</p>
      <Link className="btn" href="/sede" style={{ width: '100%' }}><Icono n="cal" />Ver horarios libres</Link>
    </aside>
  );
}

export default function Noticias() {
  const { esDirectiva } = useApp();
  const [cat, setCat] = useState<'todas' | Categoria>('todas');
  const [mostrar, setMostrar] = useState(5);
  const d = useCarga(async (a) => {
    const [ns, cs] = await Promise.all([a.noticias(), a.conteoComentarios()]);
    return { ns, cs };
  });
  const ls = (d.datos?.ns ?? []).filter((n) => cat === 'todas' || n.categoria === cat);
  const chips: ['todas' | Categoria, string][] = [['todas', 'Todas'], ...(Object.entries(CATS) as [Categoria, [string, string]][]).map(([k, v]) => [k, v[0]] as [Categoria, string])];
  const resto = ls.length - mostrar;

  return (
    <>
      <div className="head">
        <div><h2>Noticias del sector</h2><p className="mut">Avisos oficiales de la directiva. Toca “Ver más” para leer completo y comentar.</p></div>
        {esDirectiva && <Link className="btn" href="/noticias/nueva"><Icono n="plus" />Nuevo aviso</Link>}
      </div>
      <div className="chips" role="group" aria-label="Filtrar por categoría">
        {chips.map(([k, t]) => <button key={k} className="chip" aria-pressed={cat === k} onClick={() => { setCat(k); setMostrar(5); }}>{t}</button>)}
      </div>
      <div className="cols">
        <div>
          {d.error ? <div className="aviso err" role="alert">No se pudieron cargar los avisos. Revisa tu conexión.</div>
            : d.cargando ? <p className="mut">Cargando avisos…</p>
            : ls.length ? (
              <>
                <div className="lista">
                  {ls.slice(0, mostrar).map((n) => {
                    const nc = d.datos!.cs[n.id] ?? 0;
                    const ex = n.texto.length > 170 ? n.texto.slice(0, 170).replace(/\s+\S*$/, '') + '…' : n.texto;
                    return (
                      <article key={n.id} className="nt card">
                        <div className="nt-top"><span className="row"><Etiqueta c={n.categoria} />{n.ejemplo && <span className="tag ej">Ejemplo</span>}</span><span className="mut">{rel(n.creada)}</span></div>
                        <h3>{n.titulo}</h3><p>{ex}</p>
                        <div className="nt-foot">
                          <span className="mut">{n.firma} · {nc === 1 ? '1 comentario' : `${nc} comentarios`}</span>
                          <Link className="btn2" href={`/noticias/${n.id}`} aria-label={`Ver más: ${n.titulo}`}>Ver más</Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {resto > 0 && <p style={{ textAlign: 'center', marginTop: 18 }}><button className="btn2" onClick={() => setMostrar(mostrar + 5)}>Ver más noticias ({resto === 1 ? '1 anterior' : `${resto} anteriores`})</button></p>}
              </>
            ) : (
              <div className="card vacio"><h3>Aún no hay avisos{cat !== 'todas' ? ' en esta categoría' : ''}</h3><p className="mut">Cuando la directiva publique algo, aparecerá aquí.</p></div>
            )}
        </div>
        <Semana />
      </div>
    </>
  );
}
