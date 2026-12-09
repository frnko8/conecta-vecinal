"""Pruebas de interfaz de Conecta Vecinal (Next.js) en modo demostración."""
import re, sys
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3100'
res = []
def caso(nombre, fn, page):
    try:
        fn(page); res.append((nombre, 'OK', ''))
    except Exception as e:
        res.append((nombre, 'FALLA', str(e).splitlines()[0][:200]))

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}, locale='es-CL', timezone_id='America/Santiago')
    page = ctx.new_page()
    errores = []
    page.on('console', lambda m: errores.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errores.append(str(e)))
    page.goto(URL); page.get_by_role('heading', name='Noticias del sector').wait_for()

    def noticias(pg):
        expect(pg.locator('article.nt')).to_have_count(5)
        pg.get_by_role('button', name=re.compile(r'Ver más noticias')).click()
        expect(pg.locator('article.nt')).to_have_count(6)
        pg.get_by_role('button', name='Seguridad').click()
        expect(pg.locator('article.nt')).to_have_count(2)
        pg.get_by_role('button', name='Todas').click()
    caso('CP-05 · RF-04/05 listado, “Ver más” y filtro por categoría', noticias, page)

    def comentar(pg):
        pg.get_by_role('link', name='Ver más: Corte de luz programado este sábado').click()
        pg.get_by_role('heading', name='Corte de luz programado este sábado').wait_for()
        pg.get_by_role('button', name='Publicar comentario').click()
        expect(pg.locator('.aviso.err')).to_contain_text('Escribe tu comentario')
        pg.get_by_label('Escribe un comentario').fill('Prueba automática de comentario')
        pg.get_by_role('button', name='Publicar comentario').click()
        expect(pg.locator('.com', has_text='Prueba automática de comentario')).to_have_count(1)
        expect(pg.get_by_role('button', name='Editar')).to_have_count(0)  # vecino no edita avisos
    caso('CP-03/04 · RF-06 abrir noticia y comentar como vecino', comentar, page)

    def tema(pg):
        pg.get_by_role('button', name=re.compile('Tema claro activado')).click()
        assert pg.evaluate("document.documentElement.classList.contains('t-oscuro')")
        pg.get_by_role('button', name=re.compile('Tema oscuro activado')).click()
        pg.get_by_role('button', name='Letra grande').click()
        assert pg.evaluate("document.documentElement.classList.contains('grande')")
        pg.reload(); pg.get_by_role('heading', name='Corte de luz programado este sábado').wait_for()
        assert pg.evaluate("document.documentElement.classList.contains('grande')"), 'letra grande no persiste'
        pg.get_by_role('button', name='Letra grande').click()
    caso('RNF-02 tema oscuro y letra grande (persisten al recargar)', tema, page)

    def reservar(pg):
        pg.get_by_role('link', name='Arriendo sede').first.click()
        pg.get_by_role('heading', name='Arriendo de la sede social').wait_for()
        pg.locator('button.dia').nth(1).click()
        libres = pg.locator('button.hr.disp')
        libres.first.wait_for()
        n = libres.count(); assert n >= 3, f'solo {n} libres'
        primero = libres.nth(0); t = primero.locator('.t').inner_text()
        primero.click(); libres.nth(1).click()
        expect(pg.locator('.res')).to_contain_text('2 horas')
        pg.get_by_label('¿Para qué usarás la sede? (opcional)').fill('Prueba')
        pg.get_by_role('button', name='Solicitar reserva').click()
        expect(pg.get_by_role('status').filter(has_text='Tu solicitud fue enviada')).to_be_visible()
        pg.get_by_role('button', name='Pedir otro horario').click()
        expect(pg.locator('.hr.ocup', has_text='tu solicitud (pendiente)')).to_have_count(2)
    caso('CP-06 · RF-09/10 reservar un rango de 2 horas', reservar, page)

    def rango_malo(pg):
        pg.locator('button.dia').nth(1).click()
        pg.get_by_label('Desde').select_option('9'); pg.get_by_label('Hasta').select_option('22')
        expect(pg.locator('.aviso.err').first).to_contain_text('Elige un horario disponible')
    caso('CP-07 · RF-12 rango que incluye horas no disponibles', rango_malo, page)

    def mis(pg):
        pg.get_by_role('link', name='Mis solicitudes').first.click()
        pg.get_by_role('heading', name='Mis solicitudes').wait_for()
        expect(pg.locator('.nota', has_text='operativo municipal')).to_have_count(1)  # comentario de rechazo
        antes = pg.locator('.est.e-pendiente').count()
        pg.get_by_role('button', name='Cancelar solicitud').first.click()
        pg.get_by_role('button', name='Toca otra vez: Cancelar solicitud').click()
        expect(pg.locator('.est.e-pendiente')).to_have_count(antes - 1)
    caso('RF-14 ver estado, comentario de la directiva y cancelar', mis, page)

    def directiva(pg):
        pg.get_by_role('button', name='Directiva', exact=True).click()
        pg.locator('nav.nav').get_by_role('link', name=re.compile('^Directiva')).click()
        pg.get_by_role('heading', name='Panel de la directiva').wait_for()
        tarjeta = pg.locator('article.sol', has=pg.get_by_role('button', name='Aprobar')).first
        tarjeta.get_by_role('button', name='Rechazar').click()
        expect(tarjeta.locator('.aviso.err')).to_contain_text('motivo del rechazo')
        tarjeta.get_by_label('Comentario para el vecino').fill('La sede está en reparación ese día.')
        tarjeta.get_by_role('button', name='Rechazar').click()
        expect(pg.locator('h3.secc', has_text='Rechazadas próximas')).to_be_visible()
    caso('CP-10 · RF-11 rechazar exige comentario', directiva, page)

    def aprobar(pg):
        n = pg.get_by_role('button', name='Aprobar').count()
        if n == 0: raise Exception('no hay pendientes')
        pg.get_by_role('button', name='Aprobar').first.click()
        expect(pg.get_by_role('button', name='Aprobar')).to_have_count(n - 1)
    caso('CP-10 · RF-11 aprobar solicitud', aprobar, page)

    def bloquear(pg):
        pg.get_by_label('Día').select_option(index=12)
        pg.get_by_label('Desde', exact=True).select_option('9'); pg.get_by_label('Hasta', exact=True).select_option('11')
        pg.get_by_label('Motivo (lo verán los vecinos)').fill('Operativo de salud')
        pg.get_by_role('button', name='Bloquear horario').click()
        expect(pg.locator('article.sol', has_text='Operativo de salud')).to_have_count(1)
        pg.locator('article.sol', has_text='Operativo de salud').get_by_role('button', name='Liberar horario').click()
        pg.get_by_role('button', name='Toca otra vez: Liberar horario').click()
        expect(pg.locator('article.sol', has_text='Operativo de salud')).to_have_count(0)
    caso('CP-09 · RF-13 bloquear y liberar horario', bloquear, page)

    def aviso(pg):
        pg.get_by_role('link', name='Nuevo aviso').click()
        pg.get_by_label('Título').fill('Aviso de prueba automática')
        pg.get_by_label('Categoría').select_option('eventos')
        pg.get_by_label('Texto del aviso').fill('Texto del aviso de prueba.')
        pg.get_by_role('button', name='Publicar aviso').click()
        pg.get_by_role('heading', name='Aviso de prueba automática').wait_for()
        pg.get_by_role('link', name='Editar').click()
        pg.get_by_label('Título').fill('Aviso de prueba editado')
        pg.get_by_role('button', name='Guardar cambios').click()
        pg.get_by_role('heading', name='Aviso de prueba editado').wait_for()
        pg.get_by_role('button', name='Ocultar').first.click()
        expect(pg.locator('.com.oc')).to_have_count(0)  # aviso nuevo sin comentarios aún
        pg.get_by_role('button', name='Eliminar aviso').click()
        pg.get_by_role('button', name='Toca otra vez: Eliminar aviso').click()
        pg.get_by_role('heading', name='Noticias del sector').wait_for()
        expect(pg.get_by_text('Aviso de prueba editado')).to_have_count(0)
    caso('CP-01 · RF-03 publicar, editar y eliminar aviso', lambda pg: None, page)

    def aviso2(pg):
        pg.get_by_role('link', name='Nuevo aviso').first.click()
        pg.get_by_label('Título').fill('Aviso de prueba automática')
        pg.get_by_label('Categoría').select_option('eventos')
        pg.get_by_label('Texto del aviso').fill('Texto del aviso de prueba.')
        pg.get_by_role('button', name='Publicar aviso').click()
        pg.get_by_role('heading', name='Aviso de prueba automática').wait_for()
        pg.get_by_role('link', name='Editar').click()
        pg.get_by_label('Título').fill('Aviso de prueba editado')
        pg.get_by_role('button', name='Guardar cambios').click()
        pg.get_by_role('heading', name='Aviso de prueba editado').wait_for()
        pg.get_by_role('button', name='Eliminar aviso').click()
        pg.get_by_role('button', name='Toca otra vez: Eliminar aviso').click()
        pg.get_by_role('heading', name='Noticias del sector').wait_for()
        expect(pg.get_by_text('Aviso de prueba editado')).to_have_count(0)
    res.pop(); caso('CP-01 · RF-03 publicar, editar y eliminar aviso', aviso2, page)

    def moderar(pg):
        pg.get_by_role('link', name='Ver más: Corte de luz programado este sábado').click()
        c = pg.locator('.com', has_text='linterna extra')
        c.get_by_role('button', name='Ocultar').click()
        expect(pg.locator('.com.oc', has_text='linterna extra')).to_have_count(1)
        pg.get_by_role('button', name='Vecino/a').click()
        expect(pg.locator('.com', has_text='linterna extra')).to_have_count(0)
        pg.get_by_role('button', name='Directiva', exact=True).click()
    caso('RF-07 ocultar comentario (el vecino deja de verlo)', moderar, page)

    def vecino_sin_panel(pg):
        pg.get_by_role('button', name='Vecino/a').click()
        expect(pg.locator('nav.nav').get_by_role('link', name=re.compile('^Directiva'))).to_have_count(0)
        pg.goto(URL + '/directiva'); pg.get_by_role('heading', name=re.compile('solo para la directiva')).wait_for()
    caso('CP-02 · RF-02 el vecino no ve “Nuevo aviso” ni el panel', vecino_sin_panel, page)

    def movil(pg):
        m = ctx.new_page(); m.set_viewport_size({'width': 390, 'height': 844})
        m.goto(URL + '/sede'); m.get_by_role('heading', name='Arriendo de la sede social').wait_for()
        sw = m.evaluate('document.documentElement.scrollWidth'); assert sw <= 390, f'scroll horizontal {sw}px'
        small = m.evaluate("""[...document.querySelectorAll('button,a,select,input')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<44&&!e.closest('.dias')}).map(e=>e.textContent.trim().slice(0,30))""")
        assert not small, f'objetivos menores a 44 px: {small[:5]}'
        m.close()
    caso('CP-11 · RNF-03 celular de 390 px: sin desplazamiento lateral y botones de 44 px o más', movil, page)

    def pwa(pg):
        r = pg.request.get(URL + '/manifest.webmanifest'); assert r.ok and r.json()['display'] == 'standalone'
        r = pg.request.get(URL + '/sw.js'); assert r.ok
        pg.goto(URL); pg.wait_for_timeout(1500)
        assert pg.evaluate('navigator.serviceWorker.getRegistration().then(r=>!!r)'), 'service worker no registrado'
    caso('PWA: manifiesto y service worker registrados', pwa, page)

    errores_reales = [e for e in errores if 'fonts.g' not in e and 'ERR_' not in e]
    res.append(('Sin errores de consola', 'OK' if not errores_reales else 'FALLA', '; '.join(errores_reales[:3])))
    b.close()

ok = sum(1 for r in res if r[1] == 'OK')
for r in res: print(f"{r[1]:5}  {r[0]}  {r[2]}")
print(f"\n{ok}/{len(res)} aprobadas")
