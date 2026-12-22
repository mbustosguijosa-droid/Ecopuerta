import { useEffect } from 'react'
import Nav from './components/Nav'
import Hero from './components/Hero'
import Services from './components/Services'
import Designer from './components/Designer'
import { Familia, Materiales, Proceso, Visita } from './components/Taller'
import Quote from './components/Quote'
import Footer from './components/Footer'

export default function App() {
  // Enlaces directos (p. ej. /#presupuesto): al cargar, el navegador aún no encuentra la sección.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (!id) return
    const ir = () => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
    ir()
    // La letra cambia las alturas al llegar: se recoloca si nadie ha movido la página
    const y = window.scrollY
    void document.fonts.ready.then(() => Math.abs(window.scrollY - y) < 4 && ir())
  }, [])

  return (
    <>
      <a href="#trabajos" className="btn sr-only bg-white text-tinta focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100]">
        Saltar la portada
      </a>
      <Nav />
      <main>
        <Hero />
        <Services />
        <Designer />
        <Proceso />
        <Materiales />
        <Familia />
        <Visita />
        <Quote />
      </main>
      <Footer />
    </>
  )
}
