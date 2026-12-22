---
name: detalles-de-oficio
description: Lista de 20 detalles de transiciones y UI/UX (confirmar con pulso, expandir el mismo elemento, iconos con desenfoque, goma en los bordes, odómetro, visto que se dibuja, Fitts, Hick, Doherty…) con receta y límites. Úsala siempre que se diseñe, construya, pula o revise cualquier interfaz web o móvil del usuario, aunque no la nombre.
---

# Detalles de oficio

El usuario quiere estos veinte detalles en todos sus proyectos. Salen de dos vídeos de @theecommguy ("10 High Craft Transitions AI Won't Do Unless You Ask, part 2" y "10 Design tips for better UI/UX"). Los valores y los "no" son criterio añadido, no del vídeo.

## Cómo usarla

1. Recorre la tabla con la interfaz delante y apunta, para cada detalle: ya está, falta o no toca aquí.
2. Pon los que falten **donde haya un motivo**. No metas uno solo por completar la lista: sin listas que borrar no hay nada que plegar.
3. Tradúcelos al lenguaje visual del proyecto (una web de puertas confirma como una puerta, un fanzine como un sello).
4. Al acabar, di cuáles has puesto, dónde, y cuáles has dejado fuera y por qué.

Mandan sobre todo lo demás la regla 17 (lo que se usa mucho se anima poco) y la 20 (responder en menos de 400 ms).

## Transiciones

| # | Detalle | Cómo | No |
|---|---|---|---|
| 1 | **Cambio de tema como tinta.** El tema nuevo se extiende desde el interruptor | View Transitions + `clip-path: circle()` desde el centro del botón, 450-600 ms. Sin soporte, cambio directo | Si no hay modo oscuro, no lo inventes |
| 2 | **Odómetro.** Cada cifra rueda hasta su sitio, nunca cambia de golpe | Columna 0-9 por cifra con `translateY`, `tabular-nums`, 400-700 ms, escalonado de 30-40 ms. El número real, en texto para lector de pantalla | En números que cambian mientras se arrastra: ahí, directo |
| 3 | **Texto que se descifra.** Letras revueltas que se resuelven en el titular | Una vez, menos de 700 ms, ancho reservado, `aria-label` con el texto final | Texto informativo, públicos mayores o más de un titular por página |
| 4 | **Levantar al arrastrar.** La pieza sube, su sombra crece y las demás le hacen sitio | `scale(1.03)` + sombra en `::after` con opacidad; las vecinas se mueven con `transform` | Animar `box-shadow` o `top` |
| 5 | **Abanico de caras.** Las caras apiladas se separan al acercarse | `translateX` por índice, solo con `(hover:hover)`; con foco, igual | Que sea la única forma de ver quién hay |
| 6 | **Pila de avisos.** Los avisos se amontonan y se despliegan | Los de detrás, `translateY` + `scale(.95)`; se abre al pasar, tocar o enfocar; el tiempo se para mientras | Avisos para lo que ya se ve en su sitio |
| 7 | **Deslizar para actuar.** La fila se desliza y los botones se estiran detrás | Sigue al dedo, velocidad además de distancia, resistencia al final | Que sea la única vía: siempre hay también un botón |
| 8 | **El visto se dibuja.** Se cierra el círculo y el trazo se dibuja solo | `pathLength=1` + `stroke-dashoffset`, 250 ms el círculo y 200 ms el trazo | En cada acción pequeña |
| 9 | **Carrusel con profundidad.** Los lados se encogen y se suavizan; el centro, nítido | `scale` y opacidad según distancia; desenfoque de 2-4 px como mucho y solo en reposo | Desenfocar en cada fotograma del arrastre en el móvil |
| 10 | **Borrar plegando.** La fila se pliega y la lista cierra el hueco | Salida 150 ms y las demás suben con `transform` (FLIP). Mejor con "Deshacer" | Que desaparezca de golpe |

## UI/UX

| # | Detalle | Cómo | No |
|---|---|---|---|
| 11 | **Pulso al confirmar.** No basta con decir "Guardado": que se note | El propio botón cambia a hecho + un pulso de `scale` 1→1.04→1 o un anillo que se abre, 300 ms, una vez | Pulsos en bucle |
| 12 | **Expandir el mismo elemento.** Que crezca, no que se cambie por otro: el ojo no lo pierde | View Transitions con el mismo `view-transition-name`, o FLIP / `layoutId`. Al cerrar, vuelve a su sitio | Abrir la ficha desde el centro sin relación con lo pulsado |
| 13 | **Iconos fundidos con desenfoque.** El cambio seco parece un fallo; con desenfoque, una transformación | Los dos en la misma casilla: opacidad, `scale(.5→1)`, `blur(4px→0)`, 180-220 ms | Dejar los dos visibles sin CSS |
| 14 | **Goma en los bordes.** Un tope seco parece roto; con resistencia, real | Pasado el límite: `d*0.55*L/(L+0.55*d)`; al soltar, muelle sin rebote | Bloquear el desplazamiento de la página |
| 15 | **Descubrir con máscara.** Un barrido es una entrada de verdad; un fundido, no | `clip-path: inset()` 500-800 ms, una vez, con la forma del proyecto | Toda sección entrando igual |
| 16 | **Dirigir la mirada.** Si todo grita, no se oye nada: atenúa el resto | Al abrir o elegir, lo demás baja de opacidad o recibe un velo; una sola acción principal por pantalla | Quitar contraste a texto que aún hay que leer |
| 17 | **Frecuencia de uso.** Cuanto más se usa, menos se anima | Teclado y navegación repetida: 0-120 ms. Diario: 150-200 ms. Raro: puede lucirse | La misma animación larga en todo |
| 18 | **Ley de Fitts.** Grande y cerca gana a pequeño y lejos | 44 px mínimo (48 mejor); la acción, junto a lo que afecta y al alcance del pulgar | La X diminuta como única salida |
| 19 | **Ley de Hick.** Cada opción de más frena | Lo frecuente a la vista, el resto agrupado; un valor de partida ya elegido | Esconder lo que la gente busca |
| 20 | **Umbral de Doherty.** Responder en menos de 400 ms o parece roto | Respuesta visual inmediata (menos de 100 ms), estado optimista con vuelta atrás si falla, precarga al acercarse, aviso de espera desde 400 ms | Decir "enviado" antes de saberlo en pagos o pedidos |

## Siempre

- Solo `transform`, `opacity`, `clip-path` y desenfoques pequeños y breves. Se puede interrumpir; la salida es más rápida que la entrada.
- `prefers-reduced-motion`: cambios sin desplazamiento, con toda la información.
- Teclado y lector de pantalla reciben lo mismo que el ratón.
- Compruébalo en navegador, en ordenador y móvil, y mira fotogramas intermedios, no solo el principio y el final.

## Ya puestos en Ecopuerta

`IconoVivo` (`src/sistema/Iconos.tsx`) funde un icono en otro y dibuja el visto. `Boton` ya lo usa: basta con cambiarle `icono`. `BotonCopiar` copia y confirma en el propio botón, y `Rotulo` cambia un texto sin que el botón cambie de ancho.

| # | Dónde |
|---|---|
| 4 y 9 | Galería 3D: la puerta de delante se balancea al arrastrar y las demás se quedan atrás |
| 8 y 11 | Copiar la dirección y el enlace, casilla de aceptar, puerta enviada |
| 12 | De «Lo que sale del taller» a su cerco viaja la misma foto, y vuelve al cerrar (`origen` en `Foto.tsx`) |
| 13 | Todos los botones con un icono que cambia |
| 14 | Extremos de la galería y cuadro de la foto, que sigue al dedo y vuelve |
| 15 | Nombre de cada puerta en la galería y en su foto |
| 16 | Foto y configurador: lo de detrás se apaga y no recibe el foco |
| 17 | Pasar fotos con el teclado: sin animación |
| 18 | 44 px en todo lo que se toca |
| 19 | Un paso, una decisión, y un solo botón principal |
| 20 | «Abriendo la puerta» y «Enviando» salen al pulsar |

Sin poner: 1 (no hay modo oscuro), 2 y 3 (no hay cifras ni textos que cambien solos), 5, 6, 7 y 10 (no hay personas, avisos en cola ni listas que borrar).
