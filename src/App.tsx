import Nav from './components/Nav'
import Hero from './components/Hero'
import Services from './components/Services'
import Designer from './components/Designer'
import { Familia, Materiales, Proceso, Visita } from './components/Taller'
import Quote from './components/Quote'
import Footer from './components/Footer'

export default function App() {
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
