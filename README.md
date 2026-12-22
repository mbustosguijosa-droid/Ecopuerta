# Ecopuerta Factory

Web informativa de la carpintería. React, Vite y three.js.

- `src/datos.ts`: todos los textos de trabajos y de "¿Hacéis…?", y el correo.
- `src/fotos/`: fotos y hojas recortadas. Para añadir un trabajo hacen falta su foto, su hoja y una entrada en `OBRAS`.
- `src/puerta/`: la puerta y la sala en 3D.
- `src/secciones/`: las partes de la página.

`npm run dev` la abre en local. `SALIDA=carpeta node scripts/vista-previa.mjs` la junta en un solo archivo para enseñarla.
Lo que llega a `main` se publica solo.
