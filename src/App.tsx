import { MotionConfig } from 'framer-motion'
import Nav from './components/Nav'
import Hero from './components/Hero'
import Intro from './components/Intro'
import Services from './components/Services'
import Works from './components/Works'
import Process from './components/Process'
import Materials from './components/Materials'
import Family from './components/Family'
import Visit from './components/Visit'
import Quote from './components/Quote'
import Footer from './components/Footer'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:text-ink"
      >
        Saltar al contenido
      </a>
      <Nav />
      <main id="contenido" className="font-body">
        <Hero />
        <Intro />
        <Services />
        <Works />
        <Process />
        <Materials />
        <Family />
        <Visit />
        <Quote />
      </main>
      <Footer />
    </MotionConfig>
  )
}
