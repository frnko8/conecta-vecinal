'use client';
import Link from 'next/link';
import { useApp, useCarga } from '@/components/Proveedor';
import { Icono } from '@/components/Iconos';
import { BotonConfirmar } from '@/components/BotonConfirmar';
import { fDia, hh, horas, hoyK } from '@/lib/fechas';
import { ESOL, mensajeError } from '@/lib/textos';
import type { Solicitud } from '@/lib/tipos';

export default function MisSolicitudes() {
  const { api, sesion, listo, aviso, recargar } = useApp();
  const d = useCarga((a) => a.misSolicitudes(), [sesion?.uid]);

  if (listo && !sesion) return <div className="card vacio"><h3>Ingresa para ver tus solicitudes</h3><p><Link className="btn" href="/ingresar">Ingresar</Link></p></div>;
  const t = hoyK();
  const orden = (a: Solicitud, b: Solicitud) => (a.fecha + String(a.desde).padStart(2, '0')).localeCompare(b.fecha + String(b.desde).padStart(2, '0'));
  const mias = [...(d.datos ?? [])].sort(orden);
  const prox = mias.filter((s) => s.fecha >= t), pas = mias.filter((s) => s.fecha < t).slice(-6).reverse();

  async function cancelar(id: number) {
    try { await api.cancelarSolicitud(id); aviso('Solicitud cancelada.'); recargar(); } catch (x) { aviso(mensajeError(x)); }
  }
  const tarjeta = (s: Solicitud) => (
    <article key={s.id} className="card sol">
      <div className="row" style={{ justifyContent: 'space-between' }}><h3>{fDia(s.fecha)}</h3><span className={`est e-${s.estado}`}>{ESOL[s.estado]}</span></div>
      <p style={{ margin: 0, fontSize: '1.1rem' }}><b>{hh(s.desde)} a {hh(s.hasta)}</b> · {horas(s.hasta - s.desde)}</p>
      {s.motivo && <p className="mut" style={{ margin: 0 }}>{s.motivo}</p>}
      {s.estado === 'pendiente' ? (
        <>
          <p className="mut" style={{ margin: 0 }}>Esperando revisión de la directiva.</p>
          {s.fecha >= t && <div><BotonConfirmar texto="Cancelar solicitud" alConfirmar={() => cancelar(s.id)} /></div>}
        </>
      ) : s.estado === 'aprobada'
        ? <p style={{ margin: 0, color: 'var(--ok)', fontWeight: 700 }}>La sede es tuya en ese horario.</p>
        : <p className="mut" style={{ margin: 0 }}>La directiva no pudo aprobarla. Puedes pedir otro horario.</p>}
      {s.comentario && s.estado !== 'pendiente' && <p className="nota"><b>Comentario de la directiva:</b> {s.comentario}</p>}
    </article>
  );

  return (
    <>
      <div className="head">
        <div><h2>Mis solicitudes</h2><p className="mut">Aquí ves si tus reservas de la sede fueron aprobadas.</p></div>
        <Link className="btn" href="/sede"><Icono n="cal" />Pedir un horario</Link>
      </div>
      {d.cargando ? <p className="mut">Cargando tus solicitudes…</p>
        : prox.length ? <div className="grid2">{prox.map(tarjeta)}</div>
        : <div className="card vacio"><h3>No tienes solicitudes próximas</h3><p className="mut">Revisa la agenda de la sede para pedir un horario.</p></div>}
      {pas.length > 0 && <><h3 className="secc">Anteriores</h3><div className="grid2">{pas.map(tarjeta)}</div></>}
    </>
  );
}
