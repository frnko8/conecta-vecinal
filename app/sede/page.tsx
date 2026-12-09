'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApp, useCarga } from '@/components/Proveedor';
import { CompletarPerfil } from '@/components/CompletarPerfil';
import { DC, diaSemana, diasAgenda, fDia, hh, horas, HORAS, hoyK, mesCorto, numDia } from '@/lib/fechas';
import { estadoHora, libres, problemaRango } from '@/lib/agenda';
import { EST, mensajeError } from '@/lib/textos';

interface Sel { d: string; a: number; b: number }

export default function Sede() {
  const { api, perfil, esDirectiva, aviso, recargar } = useApp();
  const dias = diasAgenda();
  const [dia, setDia] = useState(dias[0]);
  const [sel, setSel] = useState<Sel | null>(null);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState<{ fecha: string; desde: number; hasta: number } | null>(null);
  const datos = useCarga(async (a) => {
    const [b, o] = await Promise.all([a.bloqueos(dias[0], dias[13]), a.agenda(dias[0], dias[13])]);
    return { b, o };
  }, [dias[0]]);

  const d = dias.includes(dia) ? dia : dias[0];
  const b = datos.datos?.b ?? [], o = datos.datos?.o ?? [];
  const s = sel && sel.d === d ? sel : null;
  const problema = s ? problemaRango(d, s.a, s.b, b, o) : '';

  function tocarHora(h: number) {
    setEnviada(null); setError('');
    if (!s) return setSel({ d, a: h, b: h + 1 });
    if (h === s.b) return setSel({ ...s, b: s.b + 1 });
    if (h === s.a - 1) return setSel({ ...s, a: s.a - 1 });
    if (h === s.a && s.b - s.a > 1) return setSel({ ...s, a: s.a + 1 });
    if (h === s.b - 1 && s.b - s.a > 1) return setSel({ ...s, b: s.b - 1 });
    if (h >= s.a && h < s.b) return setSel(null);
    setSel({ d, a: h, b: h + 1 });
  }
  function elegir(campo: 'a' | 'b', v: string) {
    setEnviada(null); setError('');
    if (v === '') return setSel(null);
    const n = Number(v);
    if (campo === 'a') setSel({ d, a: n, b: s && s.b > n ? s.b : n + 1 });
    else setSel({ d, a: s && s.a < n ? s.a : n - 1, b: n });
  }
  async function solicitar() {
    if (!s) { setError('Primero elige uno o más horarios disponibles en la agenda.'); return; }
    if (problema) { setError(problema); return; }
    setEnviando(true); setError('');
    try {
      // El servidor vuelve a revisar todo (y PostgreSQL impide dos reservas en la misma hora).
      await api.solicitar(s.d, s.a, s.b, motivo.trim());
      setEnviada({ fecha: s.d, desde: s.a, hasta: s.b }); setSel(null); setMotivo('');
      aviso('Solicitud enviada.'); recargar();
    } catch (x) { setError(mensajeError(x)); recargar(); }
    finally { setEnviando(false); }
  }

  let panel: React.ReactNode;
  if (enviada) {
    panel = (
      <>
        <div className="aviso ok" role="status">✓ Tu solicitud fue enviada.</div>
        <p className="res">{fDia(enviada.fecha)}, de {hh(enviada.desde)} a {hh(enviada.hasta)} ({horas(enviada.hasta - enviada.desde)})</p>
        <p>Un encargado de la directiva la revisará. Puedes ver si fue aprobada en <b>Mis solicitudes</b>.</p>
        <div className="row"><Link className="btn" href="/mis-solicitudes">Ver mis solicitudes</Link><button className="btn2" onClick={() => setEnviada(null)}>Pedir otro horario</button></div>
      </>
    );
  } else {
    panel = (
      <>
        <p className="mut" style={{ marginTop: 0 }}>Toca los horarios disponibles en la agenda, o elige aquí desde y hasta qué hora necesitas la sede.</p>
        <div className="dos">
          <div className="campo"><label htmlFor="sa">Desde</label>
            <select id="sa" value={s?.a ?? ''} onChange={(e) => elegir('a', e.target.value)}><option value="">Elegir</option>{HORAS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select></div>
          <div className="campo"><label htmlFor="sb">Hasta</label>
            <select id="sb" value={s?.b ?? ''} onChange={(e) => elegir('b', e.target.value)}><option value="">Elegir</option>{HORAS.map((h) => <option key={h} value={h + 1}>{hh(h + 1)}</option>)}</select></div>
        </div>
        {s ? <p className="res">{fDia(d)}, de {hh(s.a)} a {hh(s.b)} ({horas(s.b - s.a)})</p>
          : <p className="res mut" style={{ fontWeight: 400 }}>{fDia(d)}: aún no eliges horario.</p>}
        {problema && !error && <div className="aviso err" role="alert">{problema}</div>}
        {esDirectiva ? <div className="aviso inf">Estás viendo como directiva. Para bloquear horarios usa la sección Directiva.</div>
          : perfil ? (
            <>
              <div className="campo"><label htmlFor="smot">¿Para qué usarás la sede? (opcional)</label><input id="smot" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Cumpleaños, reunión de vecinos…" /></div>
              {error && <div className="aviso err" role="alert">{error}</div>}
              <button className="btn" onClick={solicitar} disabled={enviando} style={{ width: '100%' }}>{enviando ? 'Enviando…' : 'Solicitar reserva'}</button>
              <p className="mut" style={{ fontSize: '.9rem', margin: '10px 0 0' }}>La reserva no queda confirmada hasta que un encargado la apruebe.</p>
            </>
          ) : <CompletarPerfil accion="pedir la sede" />}
        {s && <p style={{ margin: '12px 0 0' }}><button className="btn2" onClick={() => setSel(null)}>Quitar selección</button></p>}
      </>
    );
  }

  return (
    <>
      <div className="head"><div><h2>Arriendo de la sede social</h2><p className="mut">Revisa qué horarios están libres y pide la sede por una o varias horas seguidas.</p></div></div>
      <div className="sede">
        <section>
          <ul className="ley" aria-label="Significado de los estados">
            {(['disp', 'ocup', 'clase', 'bloq'] as const).map((k) => <li key={k} className={k}>{EST[k][0]} {EST[k][1]}</li>)}
          </ul>
          <div className="dias" role="group" aria-label="Elegir día">
            {dias.map((k) => (
              <button key={k} className="dia" aria-pressed={k === d} onClick={() => setDia(k)}>
                <small>{k === hoyK() ? 'Hoy' : DC[diaSemana(k)]}</small><b>{numDia(k)} {mesCorto(k)}</b>
                <small>{datos.datos ? `${libres(k, b, o).length} libres` : '…'}</small>
              </button>
            ))}
          </div>
          <h3 style={{ fontSize: '1.25rem', margin: '6px 0 12px' }}>{fDia(d)}</h3>
          {datos.error ? <div className="aviso err" role="alert">No se pudieron cargar los horarios. Revisa tu conexión.</div>
            : datos.cargando ? <p className="mut">Cargando horarios…</p> : (
              <div className="horas">
                {HORAS.map((h) => {
                  const e = estadoHora(d, h, b, o), r = `${hh(h)} – ${hh(h + 1)}`;
                  if (e.s === 'disp') {
                    const on = !!s && h >= s.a && h < s.b;
                    return <button key={h} className={`hr disp ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => tocarHora(h)}><span className="t">{r}</span><span className="es">{on ? '✓ Seleccionado' : '○ Disponible'}</span></button>;
                  }
                  let extra = '';
                  if (e.s === 'ocup') { if (e.oc.propia) extra = ` · tu solicitud (${e.oc.estado})`; else if (esDirectiva && e.oc.nombre) extra = ` · ${e.oc.nombre} (${e.oc.estado})`; }
                  else if ((e.s === 'clase' || e.s === 'bloq') && e.motivo) extra = ' · ' + e.motivo;
                  return <div key={h} className={`hr ${e.s}`} aria-disabled="true"><span className="t">{r}</span><span className="es">{EST[e.s][0]} {EST[e.s][1] + extra}</span></div>;
                })}
              </div>
            )}
        </section>
        <aside className="card panel"><h3>Tu solicitud</h3>{panel}</aside>
      </div>
    </>
  );
}
