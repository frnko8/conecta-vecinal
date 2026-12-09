import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Proveedor } from '@/components/Proveedor';
import { Cabecera } from '@/components/Cabecera';
import { RegistrarSW } from '@/components/RegistrarSW';

export const metadata: Metadata = {
  title: 'Conecta Vecinal',
  description: 'Noticias y arriendo de la sede social de la Junta de Vecinos Nueva René Schneider',
  applicationName: 'Conecta Vecinal',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Conecta Vecinal', statusBarStyle: 'default' },
};
export const viewport: Viewport = { themeColor: '#0F4C5C', width: 'device-width', initialScale: 1 };

// Aplica tema y letra grande guardados antes de pintar, para que no parpadee.
const preferencias = `try{var r=document.documentElement;if(localStorage.getItem('cv-grande')==='1')r.classList.add('grande');var t=localStorage.getItem('cv-tema');if(t==='claro'||t==='oscuro')r.classList.add('t-'+t)}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferencias }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap" />
      </head>
      <body>
        <Proveedor>
          <Cabecera />
          <main><div className="wrap">{children}</div></main>
          <footer><div className="wrap">Conecta Vecinal · Junta de Vecinos Nueva René Schneider. ¿Necesitas ayuda para usar la página? Pídela a la directiva en la sede social.</div></footer>
        </Proveedor>
        <RegistrarSW />
      </body>
    </html>
  );
}
