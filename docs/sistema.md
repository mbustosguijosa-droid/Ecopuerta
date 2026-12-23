# Sistema visual de Ecopuerta

Se ve entero en `/muestra.html` con `npm run dev`. No entra en la web publicada.

## Qué fallaba en la letra
- **Tamaños:** 27 valores distintos, muchos a uno o dos puntos del vecino (14, 15, 16, 17, 19, 20). Sin escalones claros, nada manda.
- **Mayúsculas:** todos los titulares, en estrecha y muy gruesa. Las palabras se vuelven bloques iguales, cuesta leerlas y todo suena a cartel de rebajas. Además obligaban a un interlineado de 0,86 en el que la tilde de QUÉ roza la línea de arriba.
- **Dos letras que no se hablan:** titular ultracompacto y texto redondeado. Parecían dos marcas.
- **Saltos:** «DEL HUECO A / LA PUERTA» deja la preposición colgando. «PUERTA DE / SEGURIDAD», igual.
- **Medidas de línea:** de 28 a 54 caracteres según la sección, sin criterio.
- **Cifras:** de ancho variable, así que los milímetros bailaban al arrastrar.
- **Redacción:** titulares que describen la página en vez de la puerta y avisos en jerga («Modelo 3D orientativo»).

## La idea
**Una casa de carpintería pintada de verde.** Cada sección es una habitación: tiene su pared de madera lacada, su suelo y una luz que entra por una puerta. Se empieza de noche en la calle, se cruza la puerta, se pasa de sala en sala y se acaba otra vez en la calle, con la puerta abierta.

El verde es el color de la casa y el contrario del rojizo de la madera: por eso pino, sapelli y nogal brillan sin tocarlos. El brote (`--s-luz`) solo aparece donde se puede actuar o donde ya has elegido. **Si algo es color brote, se pulsa o está elegido.** Lo único cálido es la madera y la lámpara encendida (`--s-lampara`).

## Letra
Una familia, **Commissioner**. En los titulares se abre el remate de cada trazo, como letra tallada con gubia; en el texto va recta.

| Clase | Para qué | Tamaño | Interlineado | Tracking |
|---|---|---|---|---|
| `s-portada` | La portada, una vez | 52 a 132 | 0,94 | -0,04 |
| `s-titulo` | Título de sección y nombre de puerta | 38 a 76 | 1 | -0,032 |
| `s-pieza` | Título de una pieza o un diálogo | 24 a 32 | 1,12 | -0,018 |
| `s-entradilla` | Frase bajo un título | 19 a 24 | 1,42 | -0,006 |
| `s-texto` | Leer, botones, campos | 17 a 19 | 1,52 | 0 |
| `s-menor` | Etiquetas, ayudas, notas | 15 a 16 | 1,42 | 0,004 |

1. No hay más tamaños. Si parece que falta uno, sobra jerarquía.
2. **Mayúsculas:** solo la primera letra de la frase, los nombres propios y las siglas (PVC). Nunca `text-transform: uppercase`, ni en etiquetas pequeñas.
3. Ninguna palabra suelta en cursiva o en otro color dentro de un titular.
4. Titular: dos líneas, tres en móvil. Pásalo por `cuida()`, que no deja preposiciones colgando. Sin punto final, salvo que sean dos frases.
5. Líneas de 36 caracteres en la entradilla y 60 en el texto (ya puesto en las clases).
6. Medidas con `s-mm`: cifras de ancho fijo. Se escriben `825 × 2030 mm`: siempre ancho por alto, espacio antes de mm y sin punto en los millares.
7. Texto centrado, nunca, salvo el rótulo bajo una muestra.

## Color
Un solo tono, de la noche a la mañana.

| Verde | Valor | Para qué |
|---|---|---|
| noche | `#06281f` | Tinta y sombra |
| hondo | `#0b4638` | Fachada, suelos, botón sobre claro |
| dentro | `#14614c` | Paredes de dentro |
| medio | `#2f7f68` | Piezas sobre pared oscura |
| salvia | `#c3dfcf` | El taller de día |
| bruma | `#d5ebe0` | Piezas sobre claro |
| yeso | `#eef7f1` | La sala clara |
| brote (`--s-luz`) | `#e1f09c` | Acción y elegido |
| lámpara | `#ffe3b0` | Luz encendida, nunca una pieza |

Cada sección lleva `data-tono` y los componentes se adaptan solos. Usa las variables de papel (`--s-fondo`, `--s-texto`, `--s-suave`, `--s-linea`, `--s-segunda`, `--s-elegido`), no los colores.

| Tono | Dónde |
|---|---|
| `escena` | Encima del lienzo 3D (sin fondo propio) |
| `sala` | Configurador, los cuatro pasos |
| `claro` | Lo que sale del taller, diálogos cortos |
| `salvia` | El taller |
| `noche` | Escribir, pie, la foto en grande y el menú del móvil |
| `luz` | Una pieza destacada como mucho, nunca una sección entera |

Orden de la página: noche, sala, claro, sala, salvia, noche. Nunca dos claras seguidas.

**Escena 3D** (`src/sistema/escena.ts`). Fuera anochece y lo único cálido es la rendija. Al cruzar, esa luz queda arriba a la izquierda y cae sobre la madera; sombras largas y blandas, nunca negras. El color de la sala se funde de una puerta a otra durante el recorrido, sin borde vertical. La pared es fondo y usa estos mismos verdes, para que no se note dónde acaba el lienzo y empieza la página.

**Maderas de la escena** (`src/fotos/veta`). Pino, sapelli y nogal están calculados de cero con `scripts/veta.py`: no salen de fotos ni de bancos de texturas, así que no hay licencia que citar. Los tonos se midieron en las fotos del taller y están en `src/mundo/materiales.ts`. Las que acaban en `-m` son la primera carga; las grandes llegan después (`-s` en el móvil). La luz de la fachada y de la sala se precalcula con `scripts/horneado`: si cambia un color de `escena.ts` o la puerta de la portada, hay que volver a sacarla y repetir las imágenes de carga (`cartel*` y `abierta*`).

## Paredes
Ningún fondo es un color liso ni un degradado suelto. Las paredes de `src/salas` están modeladas e iluminadas en 3D, y luego se pintan con los verdes de arriba:

| Pared | Qué es | Dónde |
|---|---|---|
| `clara` | Plafones, con el sol entrando en arco | Lo que sale del taller |
| `obra` | Tablas estrechas con tres apliques | Los cuatro pasos |
| `taller` | Tablas anchas, sol de ventanal | El taller |
| `noche` | Plafón grande con una lámpara | Foto en grande, menú, configurador |
| `liston`, `riel` | Madera de nogal, de pie y tumbada | El armario del taller |
| `arco`, `hoja` | El cerco en arco y su hoja | `Vano`, con lo que sea detrás |
| `marco` | Moldura para `border-image` | El cerco de la foto y el de la obra |

Se rehacen en dos órdenes: `blender -b --factory-startup -P modelos/salas.py -- <pared> <carpeta> 2200 40` saca la luz, y `python3 scripts/salas.py <carpeta>` la pinta. Para cambiar solo un verde basta la segunda.

- La pared va en un `<i class="pared" aria-hidden="true">` detrás del contenido y acaba en el suelo. Lo que se apoya, se apoya ahí.
- Donde haya texto, el fondo no baja de 4,5 de contraste, tampoco debajo de una lámpara.
- Una luz por habitación. Nada de brillos ni manchas de adorno.

## Espacio y forma
Pasos de 4, 8, 12, 16, 24, 32, 48 y 72. Entre secciones, `--s-aire`. Margen lateral, `--s-lado`; doce columnas con `--s-medianil`. Cantos de 6 (pieza), 10 (botón, campo) y 16 (panel). Se agrupa con espacio, no con cajas ni líneas.

## Movimiento
Todo gira sobre su canto izquierdo, como una hoja. Tres duraciones y tres curvas, iguales en CSS y en `movimiento.ts`.

| | Duración | Curva |
|---|---|---|
| Gesto: manilla, cerrojo, pulsar | `--s-gesto` 180 ms | `--s-encaje`, se pasa un poco y vuelve |
| Hoja: algo se abre o se cierra | `--s-hoja` 520 ms | `--s-abrir` / `--s-cerrar` |
| Paso: cambiar de lugar | `--s-paso` 1100 ms | `--s-abrir` |

Nada se mueve solo ni entra «apareciendo desde abajo». Con movimiento reducido, los cambios son directos.

## Componentes
`import { … } from './sistema'` (trae el CSS y la letra).

- **Boton**: es una hoja con manilla; se entreabre y sale luz. Uno principal por pantalla; el resto, `segundo`. `icono` sustituye a la manilla.
- **Enlace**, **BotonIcono** (siempre con `nombre`).
- **Cabecera**: toma sola el tono de la sección. Las secciones van dentro de `main`.
- **Campo**, **Medida** (regla y número en mm), **Cerrojo** (sí o no).
- **Opciones**: con `imagen`, con `icono` o solo palabra. **MuestrasAcabado**: hojas pequeñas con su veta.
- **Pasos**, **Resumen**, **Aviso** (`nota`, `bien`, `error`), **Etiqueta**, **Icono**.
- **Dialogo**: gira al abrirse, con cabecera y pie. Con `sala` es una habitación a pantalla completa y sin cabecera: así se ve la foto de un trabajo.
- **Vano** (`src/secciones/Vano.tsx`): un hueco en arco con su cerco. Dentro va una foto. Solo en Qué hacemos.
- **Correderas** (`src/secciones/Taller.tsx`): el armario de nogal con las fotos y los vídeos del taller. La hoja que se toca se descubre entera; en el móvil se corren de arriba abajo. Para cambiar una foto o un vídeo, la lista `HOJAS`: de pie y de 1600 px de alto o más.

La foto de un trabajo va siempre entera y sin retocar, dentro de su cerco. Se descubre al girar una hoja, y se pasa a otra con las miniaturas, las flechas o el dedo.

El logo (`LogoMark`) va de un color. Mínimo, 16 px. Hay icono de pestaña en `src/sistema/favicon.svg`.

---

# Textos

Voz: el carpintero que te atiende en el taller. De tú, frases cortas, nombre de cada cosa. No se promete plazo, precio ni garantía.

## Cabecera
Puertas · Qué hacemos · El taller · Escribir. Botón: **Haz tu puerta**. Móvil: Menú / Cerrar.

## Portada
- **Puertas hechas a tu medida**
- Somos una carpintería familiar. Hacemos puertas, armarios y vestidores desde 2007.
- Botones: **Abrir la puerta** · Qué hacemos
- Al cargar el 3D: nada. Sin 3D, el botón principal es **Ver las puertas**.

## Galería
Botón principal: **Hazla a tu medida**. Segundo: Ver la foto. En armario y vestidor el principal es **Preguntar por uno así**.
Ayuda, solo hasta el primer arrastre: «Arrastra para ver más».

| | Título | Texto |
|---|---|---|
| Entrada | Entrada en sapelli | Con cuarterones y moldura, a juego con la madera del rellano. El pomo va en el centro, como en las puertas de siempre. |
| Seguridad | Puerta de seguridad | Lisa por fuera, para que se vea la veta. El tirador largo es de acero y las bisagras recorren todo el canto. |
| Lacadas | Puertas lacadas | De interior, con líneas fresadas en la hoja. La manilla negra es lo único que destaca. |
| Blanca | Lacada con molduras | Cuatro paños con moldura, en blanco. En la foto está en el taller, a falta de la manilla. |
| Armario | Armario empotrado | Siete puertas que cubren la pared entera. Con sus molduras, parece parte del salón. |
| Vestidor | Vestidor con luz | En forma de U, con la cajonera en el centro, barras a los lados y luz en los estantes. |
| Castellana | Puerta castellana | Pino claro y cuarterones de sapelli. En la foto está recién salida del taller, con las protecciones todavía puestas. |
| Última | La siguiente es la tuya | Esta todavía no existe. Elige las medidas y la madera, y la ves aquí mismo. **Haz tu puerta** |

## Configurador
Pasos: Modelo · Medidas · Acabado · Herraje · Enviar. Botones: **Seguir** · Volver. Para salir: Dejarlo aquí.

- **Modelo.** ¿De cuál partimos? / Luego cambias lo que quieras.
- **Medidas.** ¿Cuánto mide la hoja? / La hoja es la parte que se abre, sin el marco. Si no lo sabes exacto, pon algo aproximado. Antes de fabricarla vamos a medir.
- **Acabado.** ¿Qué madera te gusta? / En pantalla el color cambia un poco. En el taller tenemos muestras. Grupos: Marco · Cuarterones.
- **Herraje.** ¿Cómo se abre? / Ponte en el lado hacia el que se abre la puerta. ¿Dónde quedan las bisagras? Opciones: A la izquierda · A la derecha. Grupos: Para abrir (Manilla · Pomo · Barra) · Color del herraje (Latón · Acero · Negro) · Mirilla.
- **Enviar.** Así es tu puerta / Mándanosla y te escribimos. Con esto no compras nada. Campos: Tu nombre · Tu correo · Cuéntanos algo más (si quieres). Botón: **Enviar mi puerta**; mientras va: Enviando.
- **Enviada.** Nos ha llegado tu puerta / Te escribimos a {correo}. Botones: Guardar la imagen · Volver a las puertas.
- **Provisional.** Etiqueta «Provisional». Medidas provisionales: Estamos confirmando los límites del taller. Si tu puerta es más grande o más pequeña, escríbenos.
- **Errores.** Dinos cómo te llamas. · Le falta algo a tu correo, por ejemplo la arroba. · Tiene que estar entre {min} y {max} mm. · No se ha podido enviar. Tu puerta sigue aquí. Prueba otra vez o mándanosla por correo.

## Secciones
- **Qué hacemos.** Lo que sale del taller / Puertas de entrada, castellanas, de seguridad y de interior. Armarios empotrados y vestidores. También PVC, aluminio, herrajes, barnizado y montaje. Buscador: «¿Qué necesitas?». Sin resultado: No lo tenemos en la lista. Pregúntanos y te decimos si podemos.
- **Nota de imágenes.** Debajo de cada una de esas cinco: Imagen hecha en 3D. Pondremos una foto nuestra en cuanto la tengamos.
- **Cómo trabajamos.** Del hueco a tu puerta / Hablamos: nos cuentas qué necesitas y te aconsejamos. Medimos: vamos a tu casa y tomamos las medidas. Fabricamos: cortamos, montamos y barnizamos en el taller. Montamos: la llevamos y la colocamos nosotros.
- **El taller.** Una familia y un oficio / Más de 30 años trabajando la carpintería. En 2007 abrimos Ecopuerta Factory. Quien te aconseja es quien mide, quien fabrica y quien monta. Rótulos: El banco · La máquina · Las muestras.
- **Escribir.** La puerta está abierta / Cuéntanos qué necesitas. Si puedes, manda una foto del hueco y unas medidas aproximadas. **Escribir un correo** · Copiar la dirección / Dirección copiada. Pie: Ecopuerta Factory, desde 2007 · Instagram · Facebook.

## Correos
**Al cliente.** Asunto: Hemos recibido tu puerta
> Hola, {nombre}:
>
> Nos ha llegado tu puerta. Es esta:
>
> {imagen y resumen}
>
> La miramos y te escribimos a este correo. Si se te ha olvidado algo, responde a este mensaje.
>
> Las medidas son las que has puesto tú. Antes de fabricarla vamos a tu casa y medimos el hueco.
>
> Ecopuerta Factory
> ecopuerta@me.com

**Al taller.** Asunto: Puerta de {nombre}: {modelo}, {ancho} × {alto} mm
> {nombre} ha diseñado una puerta en la web. Responde a este correo y le llega.
>
> {imagen y resumen completo}
>
> Lo que nos cuenta: {mensaje}

Los correos van sobre blanco, texto `#06281f`, botón `#0b4638` con letra blanca, y letra Arial: las de la web no llegan bien al correo.

## Por confirmar con el taller
Que siempre se visite la casa antes de fabricar, que haya muestras para enseñar a quien venga, y los límites de medida. Lo primero y lo segundo ya se decía en la web anterior.
