import { useState } from 'react'
import { Aviso, Boton, Cabecera, Campo, Cerrojo, Dialogo, Enlace, Etiqueta, Icono, Medida, MuestrasAcabado, Opciones, Pasos, Resumen, SALAS, cuida, type NombreIcono, type Tono } from '.'
import { LogoMark } from '../Logo'
import { MUESTRAS, type NombreAcabado } from '../puerta/acabados'
import { OBRAS } from '../datos'
import './muestra.css'

const ICONOS: NombreIcono[] = ['puerta', 'abierta', 'izquierda', 'derecha', 'manilla', 'pomo', 'barra', 'mirilla', 'ancho', 'alto', 'girar', 'foto', 'editar', 'copiar', 'descargar', 'correo', 'aviso', 'visto', 'ir', 'volver', 'mas', 'menos', 'cerrar', 'instagram', 'facebook']
const PASOS = ['Modelo', 'Medidas', 'Acabado', 'Herraje', 'Enviar']
const modelos = (['entrada', 'seguridad', 'lacadas', 'blanca', 'castellana'] as const).map((c) => {
  const o = OBRAS.find((x) => x.clave === c)!
  return { id: c, n: o.corto, imagen: o.hoja }
})

/** Página de muestra: solo se ve en desarrollo, en /muestra.html */
export default function Muestra() {
  const [paso, setPaso] = useState(1)
  const [ancho, setAncho] = useState(825)
  const [alto, setAlto] = useState(2030)
  const [acabado, setAcabado] = useState<NombreAcabado>('sapelli')
  const [modelo, setModelo] = useState<(typeof modelos)[number]['id']>('entrada')
  const [mano, setMano] = useState<'izquierda' | 'derecha'>('derecha')
  const [tirador, setTirador] = useState<'manilla' | 'pomo' | 'barra'>('manilla')
  const [herraje, setHerraje] = useState<'laton' | 'acero' | 'negro'>('laton')
  const [mirilla, setMirilla] = useState(true)
  const [dialogo, setDialogo] = useState(false)
  const o = OBRAS.find((x) => x.clave === modelo)!
  const [pared, suelo] = SALAS[modelo]
  return (
    <>
      <Cabecera
        enlaces={[{ n: 'Puertas', href: '#galeria' }, { n: 'Qué hacemos', href: '#claro' }, { n: 'El taller', href: '#taller' }, { n: 'Escribir', href: '#luz' }]}
        ahora="#galeria"
        accion={<Boton corto href="#configurador">Haz tu puerta</Boton>}
      />
      <main className="m">
        <section id="inicio" data-tono="escena" className="m-portada">
          <img src={OBRAS.find((x) => x.clave === 'castellana')!.hoja} alt="" />
          <div>
            <h1 className="s-portada">{cuida('Puertas hechas a tu medida')}</h1>
            <p className="s-entradilla">Carpintería familiar. Puertas, armarios y vestidores a medida desde 2007.</p>
            <div className="s-botones"><Boton>Abrir la puerta</Boton><Boton segundo href="#claro" icono="ir">Qué hacemos</Boton></div>
          </div>
        </section>

        <section id="galeria" data-tono="escena" className="m-galeria" style={{ background: `linear-gradient(${pared} 0 82%,${suelo} 82%)` }}>
          <div>
            <h2 className="s-titulo">{cuida(o.nombre.join(' '))}</h2>
            <p className="s-entradilla">{o.texto}</p>
            <div className="s-botones"><Boton href="#configurador">Hazla a tu medida</Boton><Boton segundo icono="foto" onClick={() => setDialogo(true)}>Ver la foto</Boton></div>
          </div>
          <img src={o.hoja} alt="" />
          {OBRAS.filter((x) => x !== o && x.clave !== 'armario' && x.clave !== 'vestidor').slice(0, 2).map((x) => <img key={x.clave} src={x.hoja} alt="" />)}
        </section>

        <section id="configurador" data-tono="sala" className="m-config">
          <div className="m-vista" style={{ background: `linear-gradient(${pared} 0 82%,${suelo} 82%)` }}><img src={o.hoja} alt="" style={{ aspectRatio: `${ancho}/${alto}` }} /></div>
          <div className="m-panel">
            <Pasos lista={PASOS} ahora={paso} hasta={3} ir={setPaso} />
            <h2 className="s-titulo">¿Cuánto mide la hoja?</h2>
            <p className="s-texto s-suave">Si solo sabes el hueco, danos una medida aproximada. Antes de cortar vamos a medir.</p>
            <Medida nombre="Ancho" valor={ancho} min={620} max={1020} alCambiar={setAncho} />
            <Medida nombre="Alto" valor={alto} min={1850} max={2250} alCambiar={setAlto} />
            <Opciones nombre="Modelo" lista={modelos} valor={modelo} alCambiar={setModelo} />
            <MuestrasAcabado nombre="Marco" lista={MUESTRAS} valor={acabado} alCambiar={setAcabado} />
            <Opciones nombre="Bisagras" lista={[{ id: 'izquierda', n: 'A la izquierda', icono: 'izquierda' }, { id: 'derecha', n: 'A la derecha', icono: 'derecha' }]} valor={mano} alCambiar={setMano} />
            <Opciones nombre="Para abrir" lista={[{ id: 'manilla', n: 'Manilla', icono: 'manilla' }, { id: 'pomo', n: 'Pomo', icono: 'pomo' }, { id: 'barra', n: 'Barra', icono: 'barra' }]} valor={tirador} alCambiar={setTirador} />
            <Opciones nombre="Color del herraje" lista={[{ id: 'laton', n: 'Latón' }, { id: 'acero', n: 'Acero' }, { id: 'negro', n: 'Negro' }]} valor={herraje} alCambiar={setHerraje} />
            <Cerrojo nombre="Mirilla" ayuda="A la altura de los ojos" valor={mirilla} alCambiar={setMirilla} />
            <Resumen cambiar={setPaso} filas={[{ n: 'Medidas', v: <span className="s-mm">{ancho} × {alto} mm</span>, paso: 1 }, { n: 'Acabado', v: MUESTRAS.find((m) => m.id === acabado)!.n, paso: 2 }, { n: 'Bisagras', v: `A la ${mano}`, paso: 3 }]} />
            <Aviso titulo="Medidas provisionales">Estamos confirmando los límites del taller. Si tu puerta es más grande o más pequeña, escríbenos.</Aviso>
            <div className="s-botones"><Boton>Seguir con el acabado</Boton><Boton segundo icono="volver">Volver</Boton></div>
          </div>
        </section>

        {(['claro', 'salvia', 'noche', 'luz'] as Tono[]).map((t) => (
          <section key={t} id={t === 'noche' ? 'taller' : t} data-tono={t} className="m-tono">
            <div className="m-letra">
              <h2 className="s-titulo">{cuida(t === 'claro' ? 'Lo que sale del taller' : t === 'noche' || t === 'salvia' ? 'Una familia y un oficio' : 'La puerta está abierta')}</h2>
              <p className="s-entradilla">Quien te aconseja es quien mide, quien fabrica y quien monta.</p>
              <h3 className="s-pieza">Puertas de entrada</h3>
              <p className="s-texto">Llevamos más de 30 años trabajando la carpintería. En 2007 abrimos Ecopuerta Factory. Seguimos siendo un taller pequeño y el trato es de persona a persona.</p>
              <p className="s-menor s-suave">Imagen hecha en 3D. Pondremos una foto nuestra en cuanto la tengamos.</p>
              <div className="s-botones"><Boton>Enviar mi puerta</Boton><Boton segundo icono="copiar">Copiar la dirección</Boton><Boton disabled>Falta tu correo</Boton></div>
              <p className="s-texto"><Enlace href="#inicio" icono="ir">Preguntar por un armario</Enlace></p>
              <p className="m-fila"><Etiqueta>Provisional</Etiqueta><Etiqueta viva>Elegida</Etiqueta></p>
            </div>
            <div className="m-campos">
              <Campo nombre="Tu nombre" autoComplete="name" defaultValue="Marta" />
              <Campo nombre="Tu correo" type="email" error="Le falta la arroba, por ejemplo marta@correo.es." defaultValue="marta.correo.es" />
              <Campo nombre="Cuéntanos algo más" opcional largo placeholder="Dónde va, qué hay ahora, cuándo la necesitas" ayuda="Lo leemos nosotros." />
              <Aviso clase="bien" titulo="Nos ha llegado">Te contestamos por correo.</Aviso>
              <Aviso clase="error" titulo="No se ha podido enviar">Tu puerta sigue aquí. Prueba otra vez o mándanosla por correo.</Aviso>
            </div>
          </section>
        ))}
        <section data-tono="claro" className="m-iconos">
          <div className="m-fila">{[96, 48, 24, 16].map((n) => <span key={n} className="m-logo" style={{ width: n, height: n }}><LogoMark /></span>)}</div>
          <ul>{ICONOS.map((n) => <li key={n}><Icono n={n} t={32} /><span className="s-menor">{n}</span></li>)}</ul>
        </section>
      </main>
      <Dialogo abierto={dialogo} cerrar={() => setDialogo(false)} titulo={o.nombre.join(' ')} acciones={<><Boton href="#configurador" onClick={() => setDialogo(false)}>Hazla a tu medida</Boton><Boton segundo icono="ir">Ver la siguiente</Boton></>}>
        <p className="s-texto">{o.texto}</p>
        <Resumen filas={o.detalles.map(([n, v]) => ({ n, v }))} />
      </Dialogo>
    </>
  )
}
