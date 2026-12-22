# Pedidos desde la web

La web deja diseñar una puerta y mandarla al taller. Hoy todo sale como prueba: las medidas y opciones de `src/pedido/reglas.ts` son una suposición y el taller no las ha confirmado. Mientras `REGLAS.confirmado` sea `false`, la ficha y los correos dicen «PRUEBA, NO FABRICAR».

## Probarlo aquí

```
node scripts/pedidos-prueba.mjs 5320
```

- `http://localhost:5320/`: la web. `http://localhost:5320/configurador.html`: solo el configurador, con la puerta plana. Con `?real` usa la escena 3D y con `?modelo=castellana` empieza por ese diseño.
- No hace falta ninguna clave. Los pedidos y los correos se guardan como archivos en `pedidos.local/`, que no entra en Git.

```
node --test 'src/pedido/pruebas/*.test.mjs'
```

Las pruebas de la base de datos se saltan si no se da un PostgreSQL vacío y desechable: `PG_PRUEBA=postgresql://... node --test 'src/pedido/pruebas/*.test.mjs'`.

## Qué pasa al enviar

1. La página manda el diseño, los datos de contacto, la foto y una clave única a `/api/pedido`. Si se reintenta, la clave es la misma y no se crea otro pedido.
2. `api/pedido.ts` lo vuelve a comprobar todo con las mismas reglas que la página.
3. `crear_pedido`, en Supabase, lo comprueba por tercera vez, aplica los límites, da la referencia (`ECO-2026-0001`) y lo guarda.
4. Salen dos correos con la ficha adjunta: uno al taller y otro a quien lo pide.
5. Si falla el correo, el pedido ya está guardado con `avisado` vacío y la página dice que el correo está pendiente.

## Qué falta para que sea de verdad

1. **Confirmar las reglas con el taller.** Están en `src/pedido/reglas.ts`: medidas, acabados, tiradores, combinaciones y número de filas. Después: `confirmado: true`, una `version` nueva y `node scripts/pedidos-prueba.mjs --reglas`, que las copia en `supabase/pedidos.sql`.
2. **Base de datos.** Ejecutar `supabase/pedidos.sql` en el editor SQL. Queda cerrada hasta guardar la huella del secreto con la última línea del archivo, que está comentada. Cada cambio de reglas obliga a ejecutar el archivo otra vez, y a la vez que se publica la web: si las versiones no coinciden, el envío se rechaza.
3. **Correo.** Una cuenta en Resend con el dominio verificado. Para usar otro proveedor solo cambia `api/_correo.ts`.
4. **Variables de entorno en Vercel**, solo en el servidor y nunca con el prefijo `VITE_`:

| Variable | Qué es |
| --- | --- |
| `SUPABASE_URL` | Dirección del proyecto |
| `SUPABASE_ANON_KEY` | Clave anónima. La `service_role` no hace falta |
| `PEDIDOS_SECRETO` | Texto largo al azar. En la base solo se guarda su huella |
| `CORREO_CLAVE` | Clave del proveedor de correo |
| `CORREO_DESDE` | Remitente del dominio verificado |
| `CORREO_TALLER` | Buzón donde llegan los pedidos |

Si falta alguna, `/api/pedido` contesta que el servicio no está disponible y no guarda nada.

5. **Texto legal.** Falta la política de privacidad: quién trata los datos, para qué y cuánto tiempo. Hay que enlazarla junto a la casilla del formulario y decidir cuándo se borran los pedidos viejos. Ahora no se borran solos.
6. **Un envío de prueba en Vercel** antes de anunciarlo. No se ha desplegado ni se ha llamado a ningún servicio real. La compilación de Vercel sí se ha probado aquí con `vercel build`: la función carga. Depende de `rewriteRelativeImportExtensions` en `api/tsconfig.json` y de TypeScript 5.7 o posterior.

## Cuidados

- **Texto de la gente.** Todo pasa por `escapar` antes de entrar en la ficha o en un correo, y la ficha lleva una política que impide ejecutar código. La copia del cliente no incluye nada que haya escrito, para que nadie use el formulario para mandar mensajes a otros.
- **Imagen.** Hasta 400 KB, y la petición entera hasta 700 KB. Se mira el contenido real, no el nombre. Si no vale, el pedido sale sin foto. Va dentro de la ficha adjunta y no se guarda en la base.
- **Datos personales.** En los registros solo se escriben la referencia y códigos de error. El navegador recuerda la puerta, no el contacto. De la dirección IP se guarda una huella que cambia cada día.
- **Límites.** 5 pedidos por hora desde una conexión, 5 al día con el mismo correo y 40 a la hora en total. Son provisionales.
- **Permisos.** Con la clave anónima no se pueden leer los pedidos. Tampoco crearlos sin el secreto.
- **Adjuntos.** La ficha es un archivo HTML, que algunos buzones bloquean. Los datos van también en el cuerpo del correo.

## La puerta

- La puerta de partida de cada diseño es `COMO_LA_FOTO`, en `src/mundo/fila.ts`: la misma que se ve en la galería.
- `src/pedido/dibujo.ts` repite las proporciones de `src/mundo/hoja.ts`. Si cambia una, hay que cambiar la otra. Solo el ancho y el alto son medidas del pedido.
- El enlace para compartir es `#mi-puerta=v1.modelo.ancho.alto.marco.panel.filas.mano.tirador.herraje.mirilla`. Lo que no se puede hacer se ajusta al abrirlo, y se dice.
- `crearMundoPlano`, en `src/pedido/mundoPlano.ts`, sustituye a la escena 3D cuando no hay WebGL.
