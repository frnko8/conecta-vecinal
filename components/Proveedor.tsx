'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { obtenerApi } from '@/lib/api';
import { cambiarRolDemo, rolDemo } from '@/lib/api-demo';
import type { Api, Perfil, Rol, Sesion } from '@/lib/tipos';

interface Ctx {
  api: Api;
  demo: boolean;
  sesion: Sesion | null;
  perfil: Perfil | null;
  listo: boolean;
  /** Directiva actuando como directiva (no en "ver como vecino"). */
  esDirectiva: boolean;
  esDirectivaReal: boolean;
  verComoVecino: boolean;
  setVerComoVecino: (v: boolean) => void;
  rolDemo: Rol;
  setRolDemo: (r: Rol) => void;
  version: number;
  recargar: () => void;
  recargarPerfil: () => Promise<void>;
  aviso: (texto: string) => void;
}
const Contexto = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(Contexto);
  if (!c) throw new Error('useApp fuera de <Proveedor>');
  return c;
}

/** Carga datos y los vuelve a pedir cuando algo cambia (tiempo real o acción del usuario). */
export function useCarga<T>(fn: (api: Api) => Promise<T>, deps: unknown[] = []) {
  const { api, version, listo } = useApp();
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!listo) return;
    let vivo = true;
    fnRef.current(api).then((d) => { if (vivo) { setDatos(d); setError(null); } }, (e) => { if (vivo) setError(e); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, version, listo, ...deps]);
  return { datos, error, cargando: datos === null && !error };
}

export function Proveedor({ children }: { children: ReactNode }) {
  const api = obtenerApi();
  const demo = api.modo === 'demo';
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [listo, setListo] = useState(false);
  const [verComoVecino, setVerComoVecino] = useState(false);
  const [rol, setRol] = useState<Rol>('vecino');
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState('');
  // Todo depende de la fecha y hora de Chile del dispositivo: se dibuja recién en el navegador
  // para no mostrar una agenda "congelada" del momento en que se compiló la página.
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const aviso = useCallback((t: string) => {
    setToast(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 4500);
  }, []);

  const recargarPerfil = useCallback(async () => {
    const s = await api.sesion();
    setSesion(s);
    setPerfil(s ? await api.miPerfil().catch(() => null) : null);
    setListo(true);
    setVersion((v) => v + 1);
  }, [api]);

  useEffect(() => {
    if (demo) setRol(rolDemo());
    void recargarPerfil();
    const fuera = api.alCambiarSesion(() => { void recargarPerfil(); });
    return fuera;
  }, [api, demo, recargarPerfil]);

  // Tiempo real + revisión cada 30 s (por si el tiempo real no llega, p. ej. reservas de otros vecinos).
  useEffect(() => {
    const fuera = api.suscribir(recargar);
    const cada = setInterval(() => { if (document.visibilityState === 'visible') recargar(); }, 30000);
    const alVolver = () => { if (document.visibilityState === 'visible') recargar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { fuera(); clearInterval(cada); document.removeEventListener('visibilitychange', alVolver); };
  }, [api, recargar]);

  const setRolDemo = useCallback((r: Rol) => { cambiarRolDemo(r); setRol(r); }, []);
  const esDirectivaReal = perfil?.rol === 'directiva';

  if (!montado) {
    return (
      <>
        <header className="band"><div className="wrap"><div className="brand"><div><h1>Conecta Vecinal</h1><p>Junta de Vecinos Nueva René Schneider</p></div></div></div></header>
        <main><div className="wrap"><p className="mut">Cargando Conecta Vecinal…</p></div></main>
        <noscript><div className="wrap"><p>Para usar Conecta Vecinal necesitas activar JavaScript en tu navegador.</p></div></noscript>
      </>
    );
  }

  return (
    <Contexto.Provider value={{
      api, demo, sesion, perfil, listo,
      esDirectiva: esDirectivaReal && !verComoVecino, esDirectivaReal,
      verComoVecino, setVerComoVecino, rolDemo: rol, setRolDemo,
      version, recargar, recargarPerfil, aviso,
    }}>
      {children}
      <div className="toast" aria-live="assertive">{toast && <span>{toast}</span>}</div>
    </Contexto.Provider>
  );
}
