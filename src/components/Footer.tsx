import { LogoMark } from './Logo'
import { Container } from './ui'
import { ADDRESS } from '../data'

export default function Footer() {
  return (
    <footer className="oscuro bg-[#103522] py-10 text-white">
      <Container className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="flex items-center gap-3">
          <LogoMark className="h-10 w-10" />
          <span className="titulo text-[1.6rem]">Ecopuerta Factory</span>
        </p>
        <p className="text-[17px] text-white/85">
          Carpintería y montaje a medida desde 2007. {ADDRESS.street}, Chozas de Canales (Toledo).
        </p>
      </Container>
    </footer>
  )
}
