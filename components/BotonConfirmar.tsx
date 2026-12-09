'use client';
import { useEffect, useState } from 'react';

/** Botón de dos toques para acciones que no se pueden deshacer (sin ventanas emergentes). */
export function BotonConfirmar({ texto, alConfirmar, clase = 'btn2' }: { texto: string; alConfirmar: () => void; clase?: string }) {
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return;
    const t = setTimeout(() => setArmado(false), 6000);
    return () => clearTimeout(t);
  }, [armado]);
  return armado
    ? <button type="button" className={`${clase} danger`} onClick={() => { setArmado(false); alConfirmar(); }}>Toca otra vez: {texto}</button>
    : <button type="button" className={clase} onClick={() => setArmado(true)}>{texto}</button>;
}
