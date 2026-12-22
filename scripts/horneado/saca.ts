// Se abre en el navegador desde scripts/horneado/saca.mjs: prepara la geometría para Blender.
import * as THREE from 'three'
import { DENTRO, FUERA, SALAS } from '../../src/mundo/colores'
import { crearFachada } from '../../src/mundo/fachada'
import { crearHoja } from '../../src/mundo/hoja'
import { PORTADA } from '../../src/mundo/fila'
import { crearSala, type LuzSala } from '../../src/mundo/sala'
import type { Vetas } from '../../src/mundo/vetas'

// Las maderas no hacen falta: solo se saca la forma
const imagen = document.createElement('canvas')
imagen.width = imagen.height = 4
const nada = { uVeta: { value: new THREE.Texture() }, uSesgo: { value: 0 }, figura: new THREE.Texture(), imagen } as unknown as Vetas
const casa = crearFachada(nada, null, PORTADA.ancho / 1000, PORTADA.alto / 1000, FUERA)
const puerta = crearHoja(nada, PORTADA, { fuera: false, u: {} })
puerta.cerco(true)
puerta.abre(-0.085)
puerta.raiz.updateMatrixWorld(true)
const suma = (gs: THREE.BufferGeometry[]) => gs.flatMap((g) => [...(g.index ? g.toNonIndexed() : g).attributes.position.array])
const { position, uv1, color } = casa.taller.casa.geometry.attributes
const hoja: number[] = []
puerta.raiz.traverseVisible((q) => {
  if (q instanceof THREE.Mesh && q.geometry.attributes.position) hoja.push(...suma([q.geometry.clone().applyMatrix4(q.matrixWorld)]))
})
const { taller: tramo } = crearSala(nada, {} as LuzSala, null, {}, 1, 5, SALAS, DENTRO.luz, DENTRO.calida)
const lista = (g: THREE.BufferGeometry) => ({ p: suma([g]), uv: g.attributes.uv1 && [...g.attributes.uv1.array] })
Object.assign(window, {
  salida: {
    sala: { lamina: tramo.medida, largo: tramo.largo, muro: lista(tramo.muro), banda: lista(tramo.banda), fondo: { p: suma([tramo.fondo]) } },
    lamina: casa.taller.lamina,
    casa: { p: [...position.array], uv: [...uv1.array], c: [...color.array] },
    celosia: { p: suma([casa.taller.celosia.geometry]) },
    puerta: { p: hoja },
    luces: { focos: casa.focos.map((f) => f.position.toArray()), miraFocos: casa.focos.map((f) => f.target.position.toArray()), frente: casa.frente.position.toArray(), miraFrente: casa.frente.target.position.toArray(), color: new THREE.Color(FUERA.luz).toArray(), relleno: new THREE.Color(FUERA.relleno).toArray() },
  },
})
