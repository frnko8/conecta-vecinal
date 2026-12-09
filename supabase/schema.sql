-- =====================================================================
-- Conecta Vecinal · Esquema de base de datos para Supabase (PostgreSQL)
-- Cómo usarlo: en Supabase, abre "SQL Editor", pega todo este archivo y
-- presiona "Run". Se puede volver a ejecutar sin perder datos.
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------

-- Datos de cada vecino. El id es el mismo de su cuenta (auth.users).
create table if not exists public.perfiles (
  id        uuid primary key references auth.users (id) on delete cascade,
  nombre    text not null check (char_length(btrim(nombre)) between 3 and 80),
  direccion text not null check (char_length(btrim(direccion)) between 3 and 120),
  rol       text not null default 'vecino' check (rol in ('vecino', 'directiva')),
  creado    timestamptz not null default now()
);

-- Avisos del foro.
create table if not exists public.noticias (
  id        bigint generated always as identity primary key,
  titulo    text not null check (char_length(btrim(titulo)) between 3 and 140),
  texto     text not null check (char_length(btrim(texto)) between 3 and 5000),
  categoria text not null check (categoria in ('seguridad', 'eventos', 'beneficios', 'mantencion', 'generales')),
  firma     text not null default 'Directiva' check (firma in ('Directiva', 'Presidente', 'Secretaría', 'Tesorería')),
  ejemplo   boolean not null default false,
  autor     uuid references auth.users (id) on delete set null,
  creada    timestamptz not null default now(),
  editada   timestamptz
);
create index if not exists noticias_creada_idx on public.noticias (creada desc);

-- Comentarios de cada aviso.
create table if not exists public.comentarios (
  id           bigint generated always as identity primary key,
  noticia_id   bigint not null references public.noticias (id) on delete cascade,
  autor        uuid references auth.users (id) on delete set null,
  autor_nombre text not null,
  texto        text not null check (char_length(btrim(texto)) between 1 and 1000),
  de_directiva boolean not null default false,
  oculto       boolean not null default false,
  creado       timestamptz not null default now()
);
create index if not exists comentarios_noticia_idx on public.comentarios (noticia_id, creado);

-- Horas bloqueadas por la directiva (una fila por hora).
create table if not exists public.bloqueos (
  fecha  date not null,
  hora   smallint not null check (hora between 9 and 21),
  tipo   text not null check (tipo in ('clase', 'bloqueado')),
  motivo text not null default '' check (char_length(motivo) <= 80),
  primary key (fecha, hora)
);

-- Solicitudes de arriendo de la sede social.
create table if not exists public.solicitudes (
  id           bigint generated always as identity primary key,
  vecino       uuid not null references public.perfiles (id) on delete cascade,
  fecha        date not null,
  desde        smallint not null,
  hasta        smallint not null,
  motivo       text not null default '' check (char_length(motivo) <= 200),
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada', 'cancelada')),
  comentario   text not null default '' check (char_length(comentario) <= 300),
  decidida_por uuid references auth.users (id) on delete set null,
  decidida_en  timestamptz,
  creada       timestamptz not null default now(),
  check (desde >= 9 and hasta <= 22 and desde < hasta),
  -- Regla clave (RF-12 y RNF-06): dos solicitudes activas nunca pueden
  -- cubrir la misma hora del mismo día. PostgreSQL lo garantiza aunque
  -- dos vecinos envíen su solicitud exactamente al mismo tiempo.
  constraint solicitudes_sin_choque exclude using gist (
    fecha with =,
    int4range(desde, hasta) with &&
  ) where (estado in ('pendiente', 'aprobada'))
);
create index if not exists solicitudes_vecino_idx on public.solicitudes (vecino, fecha);

-- ---------------------------------------------------------------------
-- Funciones de apoyo
-- ---------------------------------------------------------------------

create or replace function public.es_directiva()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'directiva');
$$;

create or replace function public.hoy_chile()
returns date language sql stable as $$
  select (now() at time zone 'America/Santiago')::date;
$$;

create or replace function public.hora_chile()
returns int language sql stable as $$
  select extract(hour from (now() at time zone 'America/Santiago'))::int;
$$;

-- Completa los datos de un comentario en el servidor: nadie puede
-- hacerse pasar por otro vecino ni por la directiva.
create or replace function public.antes_de_comentar()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nombre text;
begin
  select nombre into v_nombre from public.perfiles where id = auth.uid();
  if v_nombre is null then
    raise exception 'Antes de comentar, completa tu nombre y dirección.';
  end if;
  new.autor := auth.uid();
  new.autor_nombre := v_nombre;
  new.de_directiva := public.es_directiva();
  new.oculto := false;
  new.creado := now();
  return new;
end $$;

drop trigger if exists comentarios_antes_insertar on public.comentarios;
create trigger comentarios_antes_insertar before insert on public.comentarios
  for each row execute function public.antes_de_comentar();

create or replace function public.antes_de_guardar_noticia()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.autor := auth.uid();
    new.creada := now();
  else
    new.autor := old.autor;
    new.creada := old.creada;
    new.editada := now();
  end if;
  return new;
end $$;

drop trigger if exists noticias_antes_guardar on public.noticias;
create trigger noticias_antes_guardar before insert or update on public.noticias
  for each row execute function public.antes_de_guardar_noticia();

-- ---------------------------------------------------------------------
-- Reservas: toda la validación ocurre aquí, en el servidor
-- ---------------------------------------------------------------------

create or replace function public.solicitar_reserva(p_fecha date, p_desde int, p_hasta int, p_motivo text default '')
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
  v_bloq record;
  v_choque record;
begin
  if auth.uid() is null then
    raise exception 'Debes ingresar con tu cuenta para pedir la sede.';
  end if;
  if not exists (select 1 from public.perfiles where id = auth.uid()) then
    raise exception 'Antes de pedir la sede, completa tu nombre y dirección.';
  end if;
  if p_desde is null or p_hasta is null or p_desde < 9 or p_hasta > 22 or p_desde >= p_hasta then
    raise exception 'Elige una hora de inicio y una de término entre las 09:00 y las 22:00.';
  end if;
  if p_fecha < public.hoy_chile() or p_fecha > public.hoy_chile() + 13 then
    raise exception 'Solo se puede pedir la sede desde hoy y hasta dos semanas más.';
  end if;
  if p_fecha = public.hoy_chile() and p_desde <= public.hora_chile() then
    raise exception 'Ese horario ya pasó. Elige una hora más tarde.';
  end if;

  select * into v_bloq from public.bloqueos
   where fecha = p_fecha and hora >= p_desde and hora < p_hasta order by hora limit 1;
  if found then
    raise exception 'El bloque de %:00 a %:00 está %. Elige un horario disponible.',
      lpad(v_bloq.hora::text, 2, '0'), lpad((v_bloq.hora + 1)::text, 2, '0'),
      case v_bloq.tipo when 'clase' then 'reservado para una clase o taller' else 'bloqueado' end;
  end if;

  begin
    insert into public.solicitudes (vecino, fecha, desde, hasta, motivo)
    values (auth.uid(), p_fecha, p_desde, p_hasta, left(coalesce(btrim(p_motivo), ''), 200))
    returning id into v_id;
  exception when exclusion_violation then
    select greatest(desde, p_desde) as h into v_choque from public.solicitudes
     where fecha = p_fecha and estado in ('pendiente', 'aprobada')
       and int4range(desde, hasta) && int4range(p_desde, p_hasta)
     order by desde limit 1;
    raise exception 'El bloque de %:00 a %:00 ya está ocupado. Elige un horario disponible.',
      lpad(coalesce(v_choque.h, p_desde)::text, 2, '0'), lpad((coalesce(v_choque.h, p_desde) + 1)::text, 2, '0');
  end;
  return v_id;
end $$;

create or replace function public.cancelar_solicitud(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.solicitudes set estado = 'cancelada'
   where id = p_id and vecino = auth.uid() and estado = 'pendiente';
  if not found then
    raise exception 'Solo puedes cancelar tus solicitudes pendientes.';
  end if;
end $$;

create or replace function public.decidir_solicitud(p_id bigint, p_estado text, p_comentario text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  v_sol public.solicitudes;
  v_com text := left(coalesce(btrim(p_comentario), ''), 300);
begin
  if not public.es_directiva() then
    raise exception 'Solo la directiva puede aprobar o rechazar solicitudes.';
  end if;
  if p_estado not in ('aprobada', 'rechazada') then
    raise exception 'La decisión debe ser aprobar o rechazar.';
  end if;
  if p_estado = 'rechazada' and v_com = '' then
    raise exception 'Escribe el motivo del rechazo para que el vecino entienda la decisión.';
  end if;
  select * into v_sol from public.solicitudes where id = p_id for update;
  if not found or v_sol.estado <> 'pendiente' then
    raise exception 'Esta solicitud ya no está pendiente.';
  end if;
  if p_estado = 'aprobada' and exists (
    select 1 from public.bloqueos where fecha = v_sol.fecha and hora >= v_sol.desde and hora < v_sol.hasta
  ) then
    raise exception 'No se puede aprobar: parte de ese horario está bloqueado por la directiva.';
  end if;
  update public.solicitudes
     set estado = p_estado, comentario = v_com, decidida_por = auth.uid(), decidida_en = now()
   where id = p_id;
end $$;

create or replace function public.bloquear_horario(p_fecha date, p_desde int, p_hasta int, p_tipo text, p_motivo text default '')
returns void language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  if not public.es_directiva() then
    raise exception 'Solo la directiva puede bloquear horarios.';
  end if;
  if p_desde is null or p_hasta is null or p_desde < 9 or p_hasta > 22 or p_desde >= p_hasta then
    raise exception 'La hora de término debe ser después de la hora de inicio.';
  end if;
  if p_tipo not in ('clase', 'bloqueado') then
    raise exception 'El tipo de bloqueo debe ser clase o bloqueado.';
  end if;
  select count(*) into v_n from public.solicitudes
   where fecha = p_fecha and estado in ('pendiente', 'aprobada')
     and int4range(desde, hasta) && int4range(p_desde, p_hasta);
  if v_n > 0 then
    raise exception 'Ese horario tiene % solicitud(es) pendientes o aprobadas. Recházalas primero o elige otro horario.', v_n;
  end if;
  insert into public.bloqueos (fecha, hora, tipo, motivo)
  select p_fecha, h, p_tipo, left(coalesce(btrim(p_motivo), ''), 80) from generate_series(p_desde, p_hasta - 1) h
  on conflict (fecha, hora) do update set tipo = excluded.tipo, motivo = excluded.motivo;
end $$;

create or replace function public.liberar_horario(p_fecha date, p_desde int, p_hasta int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.es_directiva() then
    raise exception 'Solo la directiva puede liberar horarios.';
  end if;
  delete from public.bloqueos where fecha = p_fecha and hora >= p_desde and hora < p_hasta;
end $$;

-- Horarios ocupados para la agenda. Los vecinos ven qué horas están
-- tomadas, pero no quién las pidió; la directiva ve también el nombre.
create or replace function public.agenda_ocupada(p_desde date, p_hasta date)
returns table (id bigint, fecha date, desde smallint, hasta smallint, estado text, propia boolean, nombre text)
language sql stable security definer set search_path = public as $$
  select s.id, s.fecha, s.desde, s.hasta, s.estado,
         coalesce(s.vecino = auth.uid(), false),
         case when public.es_directiva() then p.nombre end
    from public.solicitudes s join public.perfiles p on p.id = s.vecino
   where s.fecha between p_desde and p_hasta and s.estado in ('pendiente', 'aprobada');
$$;

-- ---------------------------------------------------------------------
-- Seguridad a nivel de fila (RLS): quién puede leer y escribir qué
-- ---------------------------------------------------------------------

alter table public.perfiles    enable row level security;
alter table public.noticias    enable row level security;
alter table public.comentarios enable row level security;
alter table public.bloqueos    enable row level security;
alter table public.solicitudes enable row level security;

drop policy if exists perfiles_leer on public.perfiles;
create policy perfiles_leer on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_directiva());
drop policy if exists perfiles_crear on public.perfiles;
create policy perfiles_crear on public.perfiles for insert to authenticated
  with check (id = auth.uid() and rol = 'vecino');
drop policy if exists perfiles_editar on public.perfiles;
create policy perfiles_editar on public.perfiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists noticias_leer on public.noticias;
create policy noticias_leer on public.noticias for select to anon, authenticated using (true);
drop policy if exists noticias_crear on public.noticias;
create policy noticias_crear on public.noticias for insert to authenticated with check (public.es_directiva());
drop policy if exists noticias_editar on public.noticias;
create policy noticias_editar on public.noticias for update to authenticated
  using (public.es_directiva()) with check (public.es_directiva());
drop policy if exists noticias_borrar on public.noticias;
create policy noticias_borrar on public.noticias for delete to authenticated using (public.es_directiva());

drop policy if exists comentarios_leer on public.comentarios;
create policy comentarios_leer on public.comentarios for select to anon, authenticated
  using (not oculto or public.es_directiva());
drop policy if exists comentarios_crear on public.comentarios;
create policy comentarios_crear on public.comentarios for insert to authenticated
  with check (autor = auth.uid());
drop policy if exists comentarios_moderar on public.comentarios;
create policy comentarios_moderar on public.comentarios for update to authenticated
  using (public.es_directiva()) with check (public.es_directiva());
drop policy if exists comentarios_borrar on public.comentarios;
create policy comentarios_borrar on public.comentarios for delete to authenticated
  using (public.es_directiva() or autor = auth.uid());

drop policy if exists bloqueos_leer on public.bloqueos;
create policy bloqueos_leer on public.bloqueos for select to anon, authenticated using (true);

drop policy if exists solicitudes_leer on public.solicitudes;
create policy solicitudes_leer on public.solicitudes for select to authenticated
  using (vecino = auth.uid() or public.es_directiva());

-- Permisos por columna: un vecino no puede cambiarse el rol a directiva,
-- y la directiva solo puede cambiar si un comentario está oculto.
revoke all on public.perfiles, public.noticias, public.comentarios, public.bloqueos, public.solicitudes from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.noticias, public.comentarios, public.bloqueos to anon, authenticated;
grant select, insert on public.perfiles to authenticated;
grant update (nombre, direccion) on public.perfiles to authenticated;
grant insert, update, delete on public.noticias to authenticated;
grant insert, delete on public.comentarios to authenticated;
grant update (oculto) on public.comentarios to authenticated;
grant select on public.solicitudes to authenticated;

revoke execute on function public.solicitar_reserva(date, int, int, text), public.cancelar_solicitud(bigint),
  public.decidir_solicitud(bigint, text, text), public.bloquear_horario(date, int, int, text, text),
  public.liberar_horario(date, int, int) from public, anon;
grant execute on function public.solicitar_reserva(date, int, int, text), public.cancelar_solicitud(bigint),
  public.decidir_solicitud(bigint, text, text), public.bloquear_horario(date, int, int, text, text),
  public.liberar_horario(date, int, int) to authenticated;
grant execute on function public.agenda_ocupada(date, date), public.es_directiva(), public.hoy_chile(), public.hora_chile()
  to anon, authenticated;

-- ---------------------------------------------------------------------
-- Tiempo real: avisar a las pantallas abiertas cuando algo cambia
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['noticias', 'comentarios', 'bloqueos', 'solicitudes'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
