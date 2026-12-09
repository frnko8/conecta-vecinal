'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/Proveedor';
import { mensajeError } from '@/lib/textos';

type Vista = 'ingresar' | 'crear' | 'olvide' | 'nueva';

export default function Ingresar() {
  const { api, demo, sesion, perfil, recargarPerfil, aviso } = useApp();
  const router = useRouter();
  const [vista, setVista] = useState<Vista>('ingresar');
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('nueva') === '1') setVista('nueva');
  }, []);

  if (demo) {
    return (
      <div className="card cuenta">
        <h2>Modo demostración</h2>
        <p>En la demostración no se necesita cuenta: usa los botones “Vecino/a” y “Directiva” de arriba para probar cada rol.</p>
        <Link className="btn" href="/">Ir a las noticias</Link>
      </div>
    );
  }
  if (sesion && vista !== 'nueva') {
    return (
      <div className="card cuenta">
        <h2>Ya ingresaste</h2>
        <p>Estás conectado como <b>{perfil?.nombre ?? sesion.email}</b>{perfil?.rol === 'directiva' ? ' (directiva)' : ''}.</p>
        <div className="row"><Link className="btn" href="/">Ir a las noticias</Link><Link className="btn2" href="/sede">Pedir la sede</Link></div>
      </div>
    );
  }

  function cambiar(v: Vista) { setVista(v); setError(''); setInfo(''); }
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setInfo('');
    const correo = email.trim().toLowerCase();
    if (vista !== 'nueva' && !/^\S+@\S+\.\S+$/.test(correo)) { setError('Escribe un correo válido, por ejemplo nombre@gmail.com.'); return; }
    if ((vista === 'ingresar' || vista === 'crear' || vista === 'nueva') && clave.length < 6) { setError('La contraseña debe tener al menos 6 caracteres.'); return; }
    if (vista === 'crear' && (nombre.trim().length < 3 || direccion.trim().length < 3)) { setError('Escribe tu nombre y tu dirección.'); return; }
    setEnviando(true);
    try {
      if (vista === 'ingresar') {
        await api.ingresar(correo, clave); await recargarPerfil(); aviso('¡Bienvenido/a!'); router.push('/');
      } else if (vista === 'crear') {
        const r = await api.registrar(correo, clave, nombre.trim(), direccion.trim());
        if (r.necesitaConfirmar) { setVista('ingresar'); setInfo('Te enviamos un correo para confirmar tu cuenta. Ábrelo, toca el enlace y luego ingresa aquí con tu correo y contraseña.'); }
        else { await recargarPerfil(); aviso('Cuenta creada. ¡Bienvenido/a!'); router.push('/'); }
      } else if (vista === 'olvide') {
        await api.recuperarClave(correo); setInfo('Si el correo está registrado, te llegará un enlace para crear una contraseña nueva.');
      } else {
        await api.cambiarClave(clave); aviso('Contraseña actualizada.'); router.push('/');
      }
    } catch (x) { setError(mensajeError(x)); }
    finally { setEnviando(false); }
  }

  const titulo = { ingresar: 'Ingresar', crear: 'Crear cuenta', olvide: 'Recuperar contraseña', nueva: 'Crear contraseña nueva' }[vista];
  return (
    <form className="card cuenta" onSubmit={enviar}>
      {(vista === 'ingresar' || vista === 'crear') && (
        <div className="tabs" role="group" aria-label="Tipo de acceso">
          <button type="button" className="chip" aria-pressed={vista === 'ingresar'} onClick={() => cambiar('ingresar')}>Ya tengo cuenta</button>
          <button type="button" className="chip" aria-pressed={vista === 'crear'} onClick={() => cambiar('crear')}>Soy nuevo/a</button>
        </div>
      )}
      <h2>{titulo}</h2>
      <p className="mut" style={{ marginTop: 0 }}>
        {vista === 'crear' ? 'Con tu cuenta podrás comentar avisos y pedir la sede social. Tu dirección solo la ve la directiva.'
          : vista === 'olvide' ? 'Escribe tu correo y te enviaremos un enlace para crear una contraseña nueva.'
          : vista === 'nueva' ? 'Escribe tu nueva contraseña.' : 'Usa el correo y la contraseña con que creaste tu cuenta.'}
      </p>
      {vista === 'crear' && <>
        <div className="campo"><label htmlFor="cnom">Nombre y apellido</label><input id="cnom" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" maxLength={80} placeholder="María González" /></div>
        <div className="campo"><label htmlFor="cdir">Dirección (calle y número)</label><input id="cdir" value={direccion} onChange={(e) => setDireccion(e.target.value)} autoComplete="street-address" maxLength={120} placeholder="Los Aromos 123" /></div>
      </>}
      {vista !== 'nueva' && <div className="campo"><label htmlFor="cmail">Correo electrónico</label><input id="cmail" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="nombre@gmail.com" /></div>}
      {vista !== 'olvide' && <div className="campo"><label htmlFor="cclave">Contraseña</label><input id="cclave" type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete={vista === 'ingresar' ? 'current-password' : 'new-password'} placeholder="Mínimo 6 caracteres" /></div>}
      {error && <div className="aviso err" role="alert">{error}</div>}
      {info && <div className="aviso ok" role="status">{info}</div>}
      <button className="btn" disabled={enviando} style={{ width: '100%' }}>{enviando ? 'Un momento…' : vista === 'crear' ? 'Crear mi cuenta' : vista === 'olvide' ? 'Enviar enlace' : vista === 'nueva' ? 'Guardar contraseña' : 'Ingresar'}</button>
      <p style={{ margin: '14px 0 0' }}>
        {vista === 'ingresar' && <button type="button" className="enlace" onClick={() => cambiar('olvide')}>Olvidé mi contraseña</button>}
        {vista === 'olvide' && <button type="button" className="enlace" onClick={() => cambiar('ingresar')}>Volver a ingresar</button>}
      </p>
      <p className="mut" style={{ fontSize: '.9rem', margin: '8px 0 0' }}>Tu contraseña se guarda cifrada por el sistema de cuentas de Supabase; nadie de la directiva puede verla.</p>
    </form>
  );
}
