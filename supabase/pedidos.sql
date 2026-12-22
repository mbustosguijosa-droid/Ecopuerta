-- Ecopuerta: solicitudes de puertas.
-- Pegar entero en Supabase, SQL Editor, New query, Run. Se puede repetir sin perder pedidos.
--
-- La web solo puede llamar a dos funciones. Nadie puede leer pedidos con la clave anónima:
-- se ven en el panel de Supabase con vuestra cuenta.

create schema if not exists taller;               -- fuera de la API pública de Supabase
revoke all on schema taller from public, anon, authenticated;

create table if not exists taller.ajustes (
  solo          boolean primary key default true check (solo),
  secreto_hash  text                              -- sha256 en hexadecimal de PEDIDOS_SECRETO
);
insert into taller.ajustes default values on conflict do nothing;

create table if not exists taller.reglas (
  version text primary key,
  activa  boolean not null default false,
  datos   jsonb   not null
);

create table if not exists taller.contador (
  anio int primary key,
  n    int not null
);

create table if not exists taller.pedidos (
  clave       uuid primary key,                   -- la pone la web: evita guardar dos veces el mismo envío
  referencia  text not null unique,
  creado      timestamptz not null default now(),
  prueba      boolean not null,
  version     text not null,
  diseno      jsonb not null check (pg_column_size(diseno) < 2000),
  contacto    jsonb not null check (pg_column_size(contacto) < 6000),
  huella      text not null,                      -- para contar envíos; no es la dirección de nadie
  avisado     timestamptz,                        -- cuándo salió el correo
  estado      text not null default 'nuevo'
);
create index if not exists pedidos_creado on taller.pedidos (creado);

-- Doble cierre: sin privilegios y, además, con RLS y sin ninguna política.
alter table taller.ajustes  enable row level security;
alter table taller.reglas   enable row level security;
alter table taller.contador enable row level security;
alter table taller.pedidos  enable row level security;
revoke all on all tables in schema taller from public, anon, authenticated;

-- Las mismas reglas que src/pedido/reglas.ts. No editar a mano:
-- node scripts/pedidos-prueba.mjs --reglas
-- INICIO REGLAS
insert into taller.reglas (version, datos) values ('provisional-1', $reglas${"version":"provisional-1","confirmado":false,"modelos":{"entrada":{"nombre":"Entrada","ancho":{"min":700,"max":1000,"paso":1},"alto":{"min":1900,"max":2400,"paso":1},"filas":{"min":2,"max":4,"de":"parejas de cuarterones","altoPorFila":475},"marco":["pino","roble","sapelliclaro","sapelli","nogal","nogaloscuro","blanco","hueso","gris","verde","azul"],"panel":["pino","roble","sapelliclaro","sapelli","nogal","nogaloscuro","blanco","hueso","gris","verde","azul"],"partes":[["marco","La puerta"],["panel","El zócalo y el listón"]],"tiradores":["pomo","manilla","barra"],"herrajes":["laton","acero","negro"],"mirilla":true,"porque":{},"partida":{"ancho":825,"alto":2030,"filas":3,"mano":"izquierda","mirilla":true,"modelo":"entrada","marco":"sapelli","panel":"sapelliclaro","tirador":"pomo","herraje":"laton"}},"seguridad":{"nombre":"Seguridad","ancho":{"min":750,"max":1000,"paso":1},"alto":{"min":1950,"max":2300,"paso":1},"filas":null,"fijo":"Lisa, sin filas","marco":["pino","roble","sapelliclaro","sapelli","nogal","nogaloscuro","blanco","hueso","gris","verde","azul"],"panel":["pino","roble","sapelliclaro","sapelli","nogal","nogaloscuro","blanco","hueso","gris","verde","azul"],"partes":[["panel","La cara"],["marco","El canto"]],"tiradores":["barra","pomo","manilla"],"herrajes":["laton","acero","negro"],"mirilla":true,"porque":{},"partida":{"ancho":825,"alto":2030,"filas":1,"mano":"izquierda","mirilla":true,"modelo":"seguridad","marco":"nogaloscuro","panel":"nogal","tirador":"barra","herraje":"acero"}},"lacadas":{"nombre":"Lacada con líneas","ancho":{"min":525,"max":925,"paso":1},"alto":{"min":1800,"max":2400,"paso":1},"filas":{"min":3,"max":7,"de":"tramos entre líneas","altoPorFila":300},"marco":["blanco","hueso","gris","verde","azul"],"panel":null,"partes":[["marco","Toda la puerta"]],"tiradores":["manilla","pomo"],"herrajes":["laton","acero","negro"],"mirilla":false,"porque":{"acabado":"Esta puerta va lacada. Para ver la veta, elige otro diseño.","tirador":"La barra es para puertas de entrada.","mirilla":"La mirilla es para puertas de entrada."},"partida":{"ancho":825,"alto":2030,"filas":5,"mano":"derecha","mirilla":false,"modelo":"lacadas","marco":"gris","panel":"gris","tirador":"manilla","herraje":"negro"}},"blanca":{"nombre":"Con molduras","ancho":{"min":600,"max":925,"paso":1},"alto":{"min":1900,"max":2400,"paso":1},"filas":null,"fijo":"Cuatro paños con moldura","marco":["blanco","hueso","gris","verde","azul"],"panel":null,"partes":[["marco","Toda la puerta"]],"tiradores":["manilla","pomo"],"herrajes":["laton","acero","negro"],"mirilla":false,"porque":{"acabado":"Esta puerta va lacada. Para ver la veta, elige otro diseño.","tirador":"La barra es para puertas de entrada.","mirilla":"La mirilla es para puertas de entrada."},"partida":{"ancho":825,"alto":2030,"filas":4,"mano":"derecha","mirilla":false,"modelo":"blanca","marco":"blanco","panel":"blanco","tirador":"manilla","herraje":"acero"}},"castellana":{"nombre":"Castellana","ancho":{"min":700,"max":1000,"paso":1},"alto":{"min":1900,"max":2400,"paso":1},"filas":{"min":5,"max":9,"de":"filas de cuarterones","altoPorFila":240},"marco":["pino","roble","sapelliclaro","sapelli","nogal","nogaloscuro"],"panel":["pino","roble","sapelliclaro","sapelli","nogal","nogaloscuro"],"partes":[["marco","El marco"],["panel","Los cuarterones"]],"tiradores":["pomo","manilla"],"herrajes":["laton","acero","negro"],"mirilla":true,"porque":{"acabado":"La castellana va en madera vista. Para lacarla, elige otro diseño.","tirador":"La barra taparía los cuarterones."},"partida":{"ancho":825,"alto":2030,"filas":8,"mano":"derecha","mirilla":false,"modelo":"castellana","marco":"pino","panel":"sapelli","tirador":"manilla","herraje":"laton"}}},"imposibles":[{"tirador":"barra","altoMenorQue":2000,"campo":"tirador","texto":"La barra necesita una hoja de 2000 mm de alto o más."},{"tirador":"barra","anchoMenorQue":750,"campo":"tirador","texto":"La barra necesita una hoja de 750 mm de ancho o más."}]}$reglas$::jsonb)
  on conflict (version) do update set datos = excluded.datos;
update taller.reglas set activa = (version = 'provisional-1');
-- FIN REGLAS

create or replace function taller.secreto_vale(p text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select a.secreto_hash = encode(sha256(convert_to(p, 'UTF8')), 'hex') from taller.ajustes a), false)
$$;

-- ¿Se puede pedir esta puerta? Devuelve false ante cualquier duda.
create or replace function taller.diseno_vale(d jsonb, reglas jsonb) returns boolean
language plpgsql stable set search_path = '' as $$
declare
  m jsonb; f jsonb; i jsonb; an int; al int; fi int;
begin
  if jsonb_typeof(d) is distinct from 'object'
     or (select array_agg(k order by k) from jsonb_object_keys(d) k)
        is distinct from array['alto','ancho','filas','herraje','mano','marco','mirilla','modelo','panel','tirador'] then return false; end if;
  if jsonb_typeof(d->'modelo') <> 'string' or jsonb_typeof(d->'mirilla') <> 'boolean' then return false; end if;
  if (d->>'ancho') !~ '^\d{1,4}$' or (d->>'alto') !~ '^\d{1,4}$' or (d->>'filas') !~ '^\d{1,2}$'
     or jsonb_typeof(d->'ancho') <> 'number' or jsonb_typeof(d->'alto') <> 'number' or jsonb_typeof(d->'filas') <> 'number' then return false; end if;
  m := reglas->'modelos'->(d->>'modelo');
  if m is null then return false; end if;
  an := (d->>'ancho')::int; al := (d->>'alto')::int; fi := (d->>'filas')::int;
  if an < (m#>>'{ancho,min}')::int or an > (m#>>'{ancho,max}')::int or (an - (m#>>'{ancho,min}')::int) % (m#>>'{ancho,paso}')::int <> 0
     or al < (m#>>'{alto,min}')::int or al > (m#>>'{alto,max}')::int or (al - (m#>>'{alto,min}')::int) % (m#>>'{alto,paso}')::int <> 0 then return false; end if;
  if not (m->'marco') @> jsonb_build_array(d->'marco') then return false; end if;
  if jsonb_typeof(m->'panel') = 'array' then
    if not (m->'panel') @> jsonb_build_array(d->'panel') then return false; end if;
  elsif d->'panel' is distinct from d->'marco' then return false; end if;
  f := m->'filas';
  if jsonb_typeof(f) = 'object' then
    if fi < (f->>'min')::int or fi > greatest((f->>'min')::int, least((f->>'max')::int, al / (f->>'altoPorFila')::int)) then return false; end if;
  elsif fi is distinct from (m#>>'{partida,filas}')::int then return false; end if;
  if (d->>'mano') not in ('izquierda', 'derecha') then return false; end if;
  if not (m->'tiradores') @> jsonb_build_array(d->'tirador') or not (m->'herrajes') @> jsonb_build_array(d->'herraje') then return false; end if;
  if (d->>'mirilla')::boolean and not (m->>'mirilla')::boolean then return false; end if;
  for i in select * from jsonb_array_elements(reglas->'imposibles') loop
    if (not i ? 'modelos' or (i->'modelos') @> jsonb_build_array(d->'modelo'))
       and (not i ? 'tirador' or i->'tirador' = d->'tirador')
       and (not i ? 'altoMenorQue' or al < (i->>'altoMenorQue')::int)
       and (not i ? 'anchoMenorQue' or an < (i->>'anchoMenorQue')::int) then return false; end if;
  end loop;
  return true;
end $$;

create or replace function taller.contacto_vale(c jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(c) is distinct from 'object'
     or (select array_agg(k order by k) from jsonb_object_keys(c) k)
        is distinct from array['correo','nombre','observaciones','poblacion','telefono'] then return false; end if;
  if exists (select 1 from jsonb_each(c) e where jsonb_typeof(e.value) <> 'string') then return false; end if;
  return char_length(c->>'nombre') between 2 and 80
     and char_length(c->>'correo') <= 120 and (c->>'correo') ~ '^[^\s@<>",;:()]+@[^\s@<>",;:()]+\.[^\s@<>",;:().]{2,}$'
     and char_length(c->>'telefono') <= 25 and (c->>'telefono') ~ '^\+?[0-9 ().-]+$'
     and char_length(regexp_replace(c->>'telefono', '\D', '', 'g')) between 9 and 15
     and char_length(c->>'poblacion') between 2 and 80
     and char_length(c->>'observaciones') <= 800
     and (c->>'nombre') || (c->>'correo') || (c->>'poblacion') !~ '[\x01-\x1f\x7f]';
end $$;

create or replace function public.crear_pedido(p_secreto text, p_clave uuid, p_version text, p_diseno jsonb, p_contacto jsonb, p_huella text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r taller.reglas; p taller.pedidos; v_anio int; v_n int;
begin
  if not taller.secreto_vale(p_secreto) then raise exception 'acceso' using errcode = '42501'; end if;
  -- El tamaño se mira antes que nada
  if p_clave is null or p_huella is null or p_huella !~ '^[0-9a-f]{64}$'
     or pg_column_size(p_diseno) > 2000 or pg_column_size(p_contacto) > 6000 then raise exception 'datos'; end if;

  -- De uno en uno: así el límite, la repetición y el número no pueden cruzarse
  perform pg_advisory_xact_lock(hashtext('ecopuerta.pedidos'));

  select * into p from taller.pedidos where clave = p_clave;
  if found then
    if p.diseno <> p_diseno or p.contacto <> p_contacto then raise exception 'repetido'; end if;
    return jsonb_build_object('referencia', p.referencia, 'fecha', p.creado, 'prueba', p.prueba, 'avisado', p.avisado is not null);
  end if;

  select * into r from taller.reglas where activa and version = p_version;
  if not found then raise exception 'version'; end if;
  if not coalesce(taller.diseno_vale(p_diseno, r.datos), false) or not coalesce(taller.contacto_vale(p_contacto), false) then raise exception 'datos'; end if;

  -- Contra el abuso: por conexión, por correo y en total
  if (select count(*) from taller.pedidos where huella = p_huella and creado > now() - interval '1 hour') >= 5
     or (select count(*) from taller.pedidos where lower(contacto->>'correo') = lower(p_contacto->>'correo') and creado > now() - interval '1 day') >= 5
     or (select count(*) from taller.pedidos where creado > now() - interval '1 hour') >= 40 then raise exception 'limite'; end if;

  v_anio := extract(year from now() at time zone 'Europe/Madrid')::int;
  insert into taller.contador as c (anio, n) values (v_anio, 1)
    on conflict (anio) do update set n = c.n + 1 returning n into v_n;
  insert into taller.pedidos (clave, referencia, prueba, version, diseno, contacto, huella)
    values (p_clave, format('ECO-%s-%s', v_anio, lpad(v_n::text, greatest(4, length(v_n::text)), '0')),
            not coalesce((r.datos->>'confirmado')::boolean, false), p_version, p_diseno, p_contacto, p_huella)
    returning * into p;
  return jsonb_build_object('referencia', p.referencia, 'fecha', p.creado, 'prueba', p.prueba, 'avisado', false);
end $$;

create or replace function public.pedido_avisado(p_secreto text, p_clave uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not taller.secreto_vale(p_secreto) then raise exception 'acceso' using errcode = '42501'; end if;
  update taller.pedidos set avisado = coalesce(avisado, now()) where clave = p_clave;
end $$;

-- Postgres deja ejecutar toda función nueva a cualquiera: se quita y se da solo lo justo.
revoke all on all functions in schema taller from public, anon, authenticated;
revoke all on function public.crear_pedido(text, uuid, text, jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.pedido_avisado(text, uuid) from public, anon, authenticated;
grant execute on function public.crear_pedido(text, uuid, text, jsonb, jsonb, text) to anon;
grant execute on function public.pedido_avisado(text, uuid) to anon;

-- Último paso, a mano y sin guardarlo en el repositorio. Hasta hacerlo, no se acepta ningún pedido:
-- update taller.ajustes set secreto_hash = encode(sha256(convert_to('EL VALOR DE PEDIDOS_SECRETO', 'UTF8')), 'hex');
