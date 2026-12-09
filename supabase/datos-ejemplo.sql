-- =====================================================================
-- Conecta Vecinal · Datos iniciales (opcional)
-- Ejecutar en "SQL Editor" DESPUÉS de schema.sql.
-- =====================================================================

-- 1) Avisos de ejemplo para que el foro no se vea vacío.
--    Aparecen con la etiqueta "Ejemplo" y la directiva puede borrarlos.
insert into public.noticias (titulo, texto, categoria, firma, ejemplo) values
('Bienvenidos a Conecta Vecinal',
 'Esta es la nueva página de la Junta de Vecinos Nueva René Schneider. Aquí publicaremos los avisos oficiales del sector y podrán pedir la sede social sin tener que anotarse en el cuaderno.
Si tiene dudas para usarla, pida ayuda a la directiva en la sede. Puede activar "Letra grande" arriba para leer más cómodo.',
 'generales', 'Directiva', true),
('Cómo pedir la sede social desde la página',
 'Entre a "Arriendo sede", elija el día y toque los horarios disponibles (en verde). Puede marcar varias horas seguidas. Luego toque "Solicitar reserva".
La reserva queda pendiente hasta que un encargado de la directiva la apruebe. Puede ver el estado en "Mis solicitudes".',
 'beneficios', 'Secretaría', true);

-- 2) Dar el perfil de directiva a una persona.
--    Primero esa persona debe crear su cuenta en la página y completar
--    su nombre y dirección. Luego cambia el correo y ejecuta:
--
-- update public.perfiles set rol = 'directiva'
--  where id = (select id from auth.users where email = 'correo.de.la.directiva@ejemplo.cl');
