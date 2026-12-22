# Ecopuerta Factory

Web informativa de la carpintería. React, Vite y three.js.

- `src/datos.ts`: los textos de los trabajos y de "¿Hacéis…?", y el correo.
- `src/fotos/`: fotos. Las `det-*.webp` son recreaciones en 3D mientras no haya foto de ese trabajo: al tenerla, se cambia el archivo y se quita del aviso de `Hacemos.tsx`.
- `src/puerta/`: el recorrido en 3D (`motor.ts`: fachada, puerta por piezas y fila de trabajos; `banco.ts`: los cuatro pasos). `acabados.ts` tiene los colores.
- `src/fotos/taller-*.mp4`: vídeos del taller, sin sonido, estabilizados y con el color igualado al de la web.
- `src/modelos/`: los modelos ya listos para la web.
- `src/secciones/`: las partes de la página. `src/estilo.css` empieza explicando la retícula y la escala de letra.
- `modelos/`: los guiones de Blender 4.5 de los que salen los modelos, la fachada y los detalles.

`npm run dev` la abre en local. `SALIDA=carpeta node scripts/vista-previa.mjs` la junta en un solo archivo para enseñarla.
Lo que llega a `main` se publica solo.
