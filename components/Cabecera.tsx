'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp, useCarga } from './Proveedor';
import { Icono } from './Iconos';
import { hh, hoyK } from '@/lib/fechas';
import { libres } from '@/lib/agenda';
import { CATS } from '@/lib/textos';
import { rel } from '@/lib/fechas';

interface EventoInstalar extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

function esOscuro() {
  const r = document.documentElement;
  if (r.classList.contains('t-oscuro')) return true;
  if (r.classList.contains('t-claro')) return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } };

export function Cabecera() {
  const app = useApp();
  const { api, demo, sesion, esDirectiva, esDirectivaReal, verComoVecino, setVerComoVecino, rolDemo, setRolDemo, aviso } = app;
  const ruta = usePathname();
  const router = useRouter();
  const [oscuro, setOscuro] = useState(false);
  const [grande, setGrande] = useState(false);
  const [instalar, setInstalar] = useState<EventoInstalar | null>(null);
  const [esIos, setEsIos] = useState(false);
  const [ayudaIos, setAyudaIos] = useState(false);
  const [instalada, setInstalada] = useState(false);

  useEffect(() => {
    setOscuro(esOscuro());
    setGrande(document.documentElement.classList.contains('grande'));
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const alCambiar = () => setOscuro(esOscuro());
    mq.addEventListener('change', alCambiar);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalada(standalone);
    setEsIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone);
    const bip = (e: Event) => { e.preventDefault(); setInstalar(e as EventoInstalar); };
    const ins = () => { setInstalar(null); setInstalada(true); };
    window.addEventListener('beforeinstallprompt', bip);
    window.addEventListener('appinstalled', ins);
    return () => { mq.removeEventListener('change', alCambiar); window.removeEventListener('beforeinstallprompt', bip); window.removeEventListener('appinstalled', ins); };
  }, []);

  const hoy = hoyK();
  const agendaHoy = useCarga(async (a) => {
    const [b, o] = await Promise.all([a.bloqueos(hoy, hoy), a.agenda(hoy, hoy)]);
    return libres(hoy, b, o);
  }, [hoy]);
  const ultima = useCarga((a) => a.noticias().then((n) => n[0] ?? null));
  const pendientes = useCarga((a) => (esDirectivaReal ? a.solicitudesDirectiva(hoy) : Promise.resolve([]))
    .then((s) => s.filter((x) => x.estado === 'pendiente').length), [esDirectivaReal, hoy]);

  function cambiarTema() {
    const d = !oscuro, r = document.documentElement;
    r.classList.toggle('t-oscuro', d); r.classList.toggle('t-claro', !d);
    guardar('cv-tema', d ? 'oscuro' : 'claro'); setOscuro(d);
  }
  function cambiarLetra() {
    const r = document.documentElement; r.classList.toggle('grande');
    const g = r.classList.contains('grande'); guardar('cv-grande', g ? '1' : '0'); setGrande(g);
  }
  async function botonInstalar() {
    if (instalar) {
      await instalar.prompt();
      const r = await instalar.userChoice.catch(() => null);
      if (r?.outcome === 'accepted') setInstalada(true);
      setInstalar(null);
      return;
    }
    setAyudaIos((v) => !v);
  }
  async function salir() { await api.salir(); aviso('Cerraste tu sesión.'); router.push('/'); }

  const lb = agendaHoy.datos ?? [];
  const n = ultima.datos;
  const pend = pendientes.datos ?? 0;
  const nav: [string, string, string][] = [['/', 'Noticias', 'news'], ['/sede', 'Arriendo sede', 'cal'], ['/mis-solicitudes', 'Mis solicitudes', 'list']];
  if (esDirectivaReal) nav.push(['/directiva', 'Directiva', 'shield']);
  const activa = (h: string) => (h === '/' ? ruta === '/' || ruta.startsWith('/noticias') : ruta.startsWith(h));

  return (
    <>
      <header className="band">
        <div className="wrap">
          <div className="top">
            <Link href="/" className="brand">
              <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="12" fill="#fff" /><path d="M11 23 24 12l13 11" stroke="#0F4C5C" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M15 21v14h18V21" stroke="#0F4C5C" strokeWidth="3.5" fill="none" strokeLinejoin="round" /><rect x="21" y="27" width="6" height="8" rx="1" fill="#B23E0A" /></svg>
              <div><h1>Conecta Vecinal</h1><p>Junta de Vecinos Nueva René Schneider</p></div>
            </Link>
            <div className="ctr">
              {!instalada && (instalar || esIos) && <button className="pill" onClick={botonInstalar}><Icono n="dl" />Instalar app</button>}
              <button className="pill" onClick={cambiarTema} aria-label={oscuro ? 'Tema oscuro activado. Cambiar a tema claro' : 'Tema claro activado. Cambiar a tema oscuro'}>
                <Icono n={oscuro ? 'moon' : 'sun'} />Tema: {oscuro ? 'Oscuro' : 'Claro'}
              </button>
              <button className="pill" onClick={cambiarLetra} aria-pressed={grande}><Icono n="text" />Letra grande</button>
              {demo ? (
                <span className="seg" role="group" aria-label="Ver como">
                  <button className="pill" aria-pressed={rolDemo === 'vecino'} onClick={() => { setRolDemo('vecino'); if (ruta.startsWith('/directiva')) router.push('/'); }}>Vecino/a</button>
                  <button className="pill" aria-pressed={rolDemo === 'directiva'} onClick={() => setRolDemo('directiva')}>Directiva</button>
                </span>
              ) : (
                <>
                  {esDirectivaReal && <button className="pill" aria-pressed={verComoVecino} onClick={() => setVerComoVecino(!verComoVecino)}>Ver como vecino/a</button>}
                  {sesion
                    ? <button className="pill" onClick={salir}><Icono n="user" />Salir</button>
                    : <Link className="pill" href="/ingresar"><Icono n="user" />Ingresar</Link>}
                </>
              )}
            </div>
          </div>
          <div className="hoy" aria-live="polite">
            <Link className="hoy-b" href="/sede">
              <small>Sede social hoy</small>
              <b>{agendaHoy.cargando ? 'Cargando…' : lb.length ? `${lb.length} ${lb.length === 1 ? 'horario libre' : 'horarios libres'}` : 'Sin horarios libres'}</b>
              <small>{agendaHoy.cargando ? 'Revisando la agenda' : lb.length ? `El próximo parte a las ${hh(lb[0])}` : 'Revisa los próximos días'}</small>
            </Link>
            {n ? (
              <Link className="hoy-b" href={`/noticias/${n.id}`}>
                <small>Último aviso · {CATS[n.categoria]?.[0] ?? 'Noticias generales'}</small>
                <b style={{ fontSize: '1.15rem' }}>{n.titulo}</b>
                <small>{rel(n.creada)}</small>
              </Link>
            ) : <div><small>Último aviso</small><b>{ultima.cargando ? 'Cargando…' : 'Sin avisos aún'}</b></div>}
            {esDirectiva && (
              <Link className="hoy-b" href="/directiva">
                <small>Directiva</small><b>{pend} {pend === 1 ? 'solicitud' : 'solicitudes'} por revisar</b><small>Toca para revisarlas</small>
              </Link>
            )}
          </div>
        </div>
      </header>
      {demo && (
        <div className="demo"><div className="wrap">Modo demostración: puedes probar todo con datos de ejemplo, pero los cambios no se guardan. Usa “Ver como” para cambiar entre vecino y directiva.</div></div>
      )}
      {ayudaIos && (
        <div className="inst"><div className="wrap">
          <b style={{ fontSize: '1.15rem' }}>Instalar Conecta Vecinal en iPhone o iPad</b>
          <ol>
            <li>Abre esta página en <b>Safari</b>.</li>
            <li>Toca el botón <b>Compartir</b> (el cuadrado con una flecha hacia arriba).</li>
            <li>Baja y elige <b>Agregar a inicio</b>.</li>
            <li>Toca <b>Agregar</b>. El ícono quedará en tu pantalla como una app.</li>
          </ol>
          <button className="btn2" onClick={() => setAyudaIos(false)}>Cerrar</button>
        </div></div>
      )}
      <nav className="nav" aria-label="Secciones">
        <div className="wrap">
          {nav.map(([h, t, ic]) => (
            <Link key={h} href={h} aria-current={activa(h) ? 'page' : undefined}>
              <Icono n={ic} />{t}{h === '/directiva' && pend > 0 && <> <span className="badge">{pend}</span></>}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
