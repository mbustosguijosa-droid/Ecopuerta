# Encargo: Ecopuerta, nivel de estudio

Web de una carpintería familiar (2007, más de 30 años de oficio) que hace puertas a medida. Debe demostrar esa calidad.

**Idea:** un solo mundo en 3D. La puerta de la portada se pulsa, se abre y la cámara la cruza; detrás está la fila de puertas, que se arrastra; la que eliges sale de la fila y se convierte en tu puerta en el configurador. Nunca hay corte ni cambio de página. Después de la galería la página sigue con scroll normal: qué hacemos, el taller, escribir.

**Palabra clave del cliente: armonía absoluta.** Todo unido por el movimiento, agradable a la vista, un solo lenguaje.

## Qué ha dicho el cliente
- Referencia de movimiento: la fila de puertas en profundidad (rama anterior, commit d39c506). El movimiento sí; su color amarillo, no. "Mejórala mucho".
- Rechazado: crema con serifa editorial; casi negro con verde brillante; verde oscuro con crema y marrón; rojo oscuro con crema y Playfair; amarillo; que se vea simple o como plantilla; cuadros, líneas y tecnicismos de "página web".
- "Ten cuidado con los tamaños de las letras, cuando pones full mayúsculas… haz un análisis profundo, conviértete en un profesional y bórdalo." Vale también para la redacción.
- Le gusta la referencia Aludoors (fachada al anochecer, puerta grande), y le gustaba el petróleo de la versión actual.

## Reglas
- No inventar datos, obras, opiniones ni límites de fabricación. Hechos ciertos: fundada en 2007; más de 30 años de oficio; madera, PVC, aluminio; herrajes, barnizado, montaje; puertas, armarios y vestidores; ecopuerta@me.com; Facebook e Instagram en `src/datos.ts`. Sin teléfono de la empresa, sin mapa ni dirección, sin precio.
- Límites y opciones del taller: aún sin confirmar. Van todos en un solo archivo y marcados como provisionales, visibles como tales en la interfaz.
- Español de España, frases cortas y claras, sin jerga, sin raya como separador.
- Accesible: teclado, foco visible, contraste AA, prefers-reduced-motion, alternativa sin WebGL. Botones de 44 px o más. Móvil pensado para el dedo.
- Sin peticiones externas: letras y medios empaquetados. React 18, Vite, CSS, three.js. No añadir librerías grandes.
- Comentarios en español, pocos. Ningún nombre de modelo de IA en el repositorio.

## Reparto (cada uno escribe solo en lo suyo)
- Coordinación: `src/mundo/`, `src/App.tsx`, `src/main.tsx`, `src/secciones/Portada.tsx`. Es quien hace los commits.
- Dirección de arte: `src/sistema/` (variables, letra, componentes, iconos), `src/Logo.tsx`, `docs/sistema.md`.
- Configurador: `src/pedido/`, `supabase/pedidos.sql`, `api/`.
- Contratos comunes: `src/pedido/tipos.ts` y `src/mundo/api.ts`. Si hace falta cambiarlos, se propone a coordinación.
- Nadie hace commit, push ni publica, salvo coordinación.

Portada: la puerta de seguridad en nogal con barra de acero, elegida por el usuario el 22-12-2026.
