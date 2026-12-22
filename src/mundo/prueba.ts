import { crearMundo } from './mundo'
crearMundo(document.querySelector('canvas')!, () => {}, false).then((m) => Object.assign(window, { m, listo: 1 }))
