import type { Api } from './tipos';
import { crearApiDemo } from './api-demo';
import { crearApiSupabase } from './api-supabase';

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE_SB = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Sin variables de Supabase (o con NEXT_PUBLIC_MODO_DEMO=1) la página funciona en modo demostración. */
export const modoDemo = process.env.NEXT_PUBLIC_MODO_DEMO === '1' || !URL_SB || !CLAVE_SB;

let api: Api | null = null;
export function obtenerApi(): Api {
  if (!api) api = modoDemo ? crearApiDemo() : crearApiSupabase(URL_SB!, CLAVE_SB!);
  return api;
}
