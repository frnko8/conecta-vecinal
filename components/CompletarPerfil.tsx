'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApp } from './Proveedor';
import { mensajeError } from '@/lib/textos';

/** Se muestra donde el vecino necesita cuenta y perfil para participar (comentar o reservar). */
export function CompletarPerfil({ accion }: { accion: string }) {
  const { api, sesion, recargarPerfil, aviso } = useApp();
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (!sesion) {
    return (
      <div className="card" style={{ padding: 18, marginTop: 12 }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: 6 }}>Ingresa para {accion}</h3>
        <p className="mut" style={{ margin: '0 0 14px' }}>Leer las noticias y ver los horarios es libre. Para {accion} necesitas una cuenta con tu correo.</p>
        <Link className="btn" href="/ingresar">Ingresar o crear cuenta</Link>
      </div>
    );
  }
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (nombre.trim().length < 3 || direccion.trim().length < 3) { setError('Escribe tu nombre y tu dirección.'); return; }
    setEnviando(true); setError('');
    try { await api.guardarPerfil(nombre.trim(), direccion.trim()); await recargarPerfil(); aviso('Datos guardados. ¡Ya puedes participar!'); }
    catch (x) { setError(mensajeError(x)); }
    finally { setEnviando(false); }
  }
  return (
    <form className="card" style={{ padding: 18, marginTop: 12 }} onSubmit={enviar}>
      <h3 style={{ fontSize: '1.2rem', marginBottom: 6 }}>Antes de participar, cuéntanos quién eres</h3>
      <p className="mut" style={{ margin: '0 0 14px' }}>Tu nombre aparecerá en tus comentarios y solicitudes. Tu dirección solo la ve la directiva.</p>
      <div className="campo"><label htmlFor="rnom">Nombre y apellido</label><input id="rnom" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" placeholder="María González" maxLength={80} /></div>
      <div className="campo"><label htmlFor="rdir">Dirección (calle y número)</label><input id="rdir" value={direccion} onChange={(e) => setDireccion(e.target.value)} autoComplete="street-address" placeholder="Los Aromos 123" maxLength={120} /></div>
      {error && <div className="aviso err" role="alert">{error}</div>}
      <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar mis datos'}</button>
    </form>
  );
}
