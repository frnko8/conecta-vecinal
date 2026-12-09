'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApp, useCarga } from '@/components/Proveedor';
import { Icono } from '@/components/Iconos';
import { BotonConfirmar } from '@/components/BotonConfirmar';
import { diasAgenda, fDia, hh, horas, HORAS, hoyK, rel } from '@/lib/fechas';
import { rangos } from '@/lib/agenda';
import { ESOL, mensajeError } from '@/lib/textos';
import type { Solicitud, TipoBloqueo } from '@/lib/tipos';

export default function Directiva() {
  const { api, esDirectiva, esDirectivaReal, setVerComoVecino, listo, aviso, recargar } = useApp();
  const dias = diasAgenda(), t = hoyK();
  const d = useCarga(async (a) => {
    const [sol, bl] = await Promise.all([a.solicitudesDirectiva(t), a.bloqueos(t, dias[13])]);
    return { sol, bl };
  }, [t, esDirectiva]);
  const [coment, setComent] = useState<Record<number, string>>({});
  const [errores, setErrores] = useState<Record<number, string>>({});
  const [bd, setBd] = useState(dias[0]);
  const [ba, setBa] = useState(18);
  const [bb, setBb] = useState(20);
  const [bt, setBt] = useState<TipoBloqueo>('clase');
  const [bm, setBm] = useState('');
  const [errBloq, setErrBloq] = useState('');

  if (!listo) return <p className="mut">Cargando…</p>;
  if (!esDirectiva) {
    return (
      <div className="card vacio">
        <h3>Esta sección es solo para la directiva</h3>
        {esDirectivaReal && <p><button className="btn2" onClick={() => setVerComoVecino(false)}>Volver a la vista de directiva</button></p>}
      </div>
    );
  }

  const orden = (a: Solicitud, b: Solicitud) => (a.fecha + String(a.desde).padStart(2, '0')).localeCompare(b.fecha + String(b.desde).padStart(2, '0'));
  const sol = [...(d.datos?.sol ?? [])].sort(orden);
  const pend = sol.filter((s) => s.estado === 'pendiente'), apr = sol.filter((s) => s.estado === 'aprobada'), rech = sol.filter((s) => s.estado === 'rechazada');
  const rs = rangos(d.datos?.bl ?? []);

  async function decidir(s: Solicitud, estado: 'aprobada' | 'rechazada') {
    const c = (coment[s.id] ?? '').trim();
    if (estado === 'rechazada' && !c) {
      setErrores({ ...errores, [s.id]: 'Escribe el motivo del rechazo para que el vecino entienda la decisión.' });
      document.getElementById(`dc_${s.id}`)?.focus();
      return;
    }
    try {
      await api.decidir(s.id, estado, c);
      setErrores({ ...errores, [s.id]: '' }); setComent({ ...coment, [s.id]: '' });
      aviso(estado === 'aprobada' ? 'Solicitud aprobada.' : 'Solicitud rechazada. El vecino verá tu comentario.'); recargar();
    } catch (x) { setErrores({ ...errores, [s.id]: mensajeError(x) }); }
  }
  async function bloquear(e: React.FormEvent) {
    e.preventDefault();
    if (bb <= ba) { setErrBloq('La hora de término debe ser después de la hora de inicio.'); return; }
    try { await api.bloquear(bd, ba, bb, bt, bm.trim()); setErrBloq(''); setBm(''); aviso('Horario bloqueado.'); recargar(); }
    catch (x) { setErrBloq(mensajeError(x)); }
  }
  async function liberar(f: string, a: number, b: number) {
    try { await api.liberar(f, a, b); aviso('Horario liberado.'); recargar(); } catch (x) { aviso(mensajeError(x)); }
  }
  const resumen = (s: Solicitud) => (
    <article key={s.id} className="card sol">
      <div className="row" style={{ justifyContent: 'space-between' }}><h3>{fDia(s.fecha)}</h3><span className={`est e-${s.estado}`}>{ESOL[s.estado]}</span></div>
      <p style={{ margin: 0 }}><b>{hh(s.desde)} a {hh(s.hasta)}</b> · {s.nombre ?? 'Vecino/a'}</p>
      {s.comentario && <p className="nota"><b>Comentario:</b> {s.comentario}</p>}
    </article>
  );

  return (
    <>
      <div className="head">
        <div><h2>Panel de la directiva</h2><p className="mut">Revisa solicitudes, bloquea horarios para clases o mantención y publica avisos.</p></div>
        <Link className="btn" href="/noticias/nueva"><Icono n="plus" />Nuevo aviso</Link>
      </div>

      <h3 className="secc" style={{ marginTop: 8 }}>Solicitudes por revisar ({pend.length})</h3>
      {d.cargando ? <p className="mut">Cargando solicitudes…</p> : pend.length ? (
        <div className="grid2">
          {pend.map((s) => (
            <article key={s.id} className="card sol">
              <div className="row" style={{ justifyContent: 'space-between' }}><h3>{s.nombre ?? 'Vecino/a'}</h3><span className="mut">{rel(s.creada)}</span></div>
              <p style={{ margin: 0, fontSize: '1.1rem' }}><b>{fDia(s.fecha)}</b>, {hh(s.desde)} a {hh(s.hasta)} ({horas(s.hasta - s.desde)})</p>
              {s.direccion && <p className="mut" style={{ margin: 0 }}>Dirección: {s.direccion}</p>}
              {s.motivo && <p style={{ margin: 0 }}>Motivo: {s.motivo}</p>}
              <div style={{ marginTop: 4 }}>
                <label htmlFor={`dc_${s.id}`}>Comentario para el vecino</label>
                <textarea id={`dc_${s.id}`} rows={2} maxLength={300} value={coment[s.id] ?? ''} onChange={(e) => setComent({ ...coment, [s.id]: e.target.value })} placeholder="Ej.: Aprobada, recuerden devolver la llave el lunes." />
                <p className="mut" style={{ fontSize: '.88rem', margin: '6px 0 0' }}>Opcional al aprobar y obligatorio al rechazar. El vecino lo verá en “Mis solicitudes”.</p>
              </div>
              {errores[s.id] && <div className="aviso err" role="alert">{errores[s.id]}</div>}
              <div className="row">
                <button className="btn" onClick={() => decidir(s, 'aprobada')}>Aprobar</button>
                <button className="btn2" onClick={() => decidir(s, 'rechazada')}>Rechazar</button>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="card vacio"><p className="mut" style={{ margin: 0 }}>No hay solicitudes pendientes.</p></div>}

      <h3 className="secc">Bloquear horarios</h3>
      <form className="card panel" style={{ maxWidth: 820 }} onSubmit={bloquear}>
        <div className="campo"><label htmlFor="bd">Día</label>
          <select id="bd" value={bd} onChange={(e) => setBd(e.target.value)}>{dias.map((k) => <option key={k} value={k}>{fDia(k)}</option>)}</select></div>
        <div className="dos">
          <div className="campo"><label htmlFor="ba">Desde</label>
            <select id="ba" value={ba} onChange={(e) => setBa(Number(e.target.value))}>{HORAS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select></div>
          <div className="campo"><label htmlFor="bb">Hasta</label>
            <select id="bb" value={bb} onChange={(e) => setBb(Number(e.target.value))}>{HORAS.map((h) => <option key={h} value={h + 1}>{hh(h + 1)}</option>)}</select></div>
        </div>
        <fieldset><legend>Tipo de bloqueo</legend>
          <label className="radio"><input type="radio" name="bt" checked={bt === 'clase'} onChange={() => setBt('clase')} />▲ Clase o taller programado</label>
          <label className="radio"><input type="radio" name="bt" checked={bt === 'bloqueado'} onChange={() => setBt('bloqueado')} />✕ Bloqueado por mantención u otro uso</label>
        </fieldset>
        <div className="campo"><label htmlFor="bm">Motivo (lo verán los vecinos)</label><input id="bm" value={bm} maxLength={80} onChange={(e) => setBm(e.target.value)} placeholder="Taller de zumba, limpieza de la sede…" /></div>
        {errBloq && <div className="aviso err" role="alert">{errBloq}</div>}
        <button className="btn">Bloquear horario</button>
      </form>

      <h3 className="secc">Horarios bloqueados</h3>
      {rs.length ? (
        <div className="grid2">
          {rs.map((r) => (
            <article key={r.fecha + r.a} className="card sol">
              <div className="row" style={{ justifyContent: 'space-between' }}><h3>{fDia(r.fecha)}</h3><span className={`tag ${r.tipo === 'clase' ? 'clase' : 'bloq'}`} style={{ padding: '3px 10px' }}>{r.tipo === 'clase' ? '▲ Clase o taller' : '✕ Bloqueado'}</span></div>
              <p style={{ margin: 0 }}><b>{hh(r.a)} a {hh(r.b)}</b>{r.motivo ? ' · ' + r.motivo : ''}</p>
              <div><BotonConfirmar texto="Liberar horario" alConfirmar={() => liberar(r.fecha, r.a, r.b)} /></div>
            </article>
          ))}
        </div>
      ) : <div className="card vacio"><p className="mut" style={{ margin: 0 }}>No hay horarios bloqueados.</p></div>}

      <h3 className="secc">Reservas aprobadas próximas</h3>
      {apr.length ? <div className="grid2">{apr.map(resumen)}</div> : <div className="card vacio"><p className="mut" style={{ margin: 0 }}>No hay reservas aprobadas próximas.</p></div>}
      {rech.length > 0 && <><h3 className="secc">Rechazadas próximas</h3><div className="grid2">{rech.map(resumen)}</div></>}
    </>
  );
}
