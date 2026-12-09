'use client';
import { useEffect } from 'react';
/** Registra el service worker para que la página se pueda instalar como app (PWA). */
export function RegistrarSW() {
  useEffect(() => {
    const seguro = window.location.protocol === 'https:' || window.location.hostname === 'localhost';
    if ('serviceWorker' in navigator && seguro) {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* sin PWA, la página funciona igual */ });
    }
  }, []);
  return null;
}
