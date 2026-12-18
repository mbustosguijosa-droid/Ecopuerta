import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

const EASE = [0.22, 1, 0.36, 1] as const

/** Aparición suave al entrar en pantalla (una sola vez). Sin desenfoque: más ligero y nítido. */
export const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.25 },
  transition: { duration: 0.7, ease: EASE },
} as const

export const revealDelay = (i: number) => ({
  ...reveal,
  transition: { ...reveal.transition, delay: i * 0.08 },
})

/** Titular de sección: grande, sin etiquetas encima. */
export function SectionTitle({
  children,
  intro,
  className = '',
}: {
  children: ReactNode
  intro?: ReactNode
  className?: string
}) {
  return (
    <motion.header {...reveal} className={className}>
      <h2 className="font-heading text-[2.6rem] leading-[1.02] tracking-[-0.022em] sm:text-6xl lg:text-[4.75rem]">
        {children}
      </h2>
      {intro && <p className="mt-6 max-w-[46ch] text-[17px] leading-relaxed opacity-80 md:text-lg">{intro}</p>}
    </motion.header>
  )
}

/** Envoltorio de sección: ancho, márgenes y ancla. `tone` cambia el fondo. */
export function Section({
  id,
  children,
  tone = 'paper',
  className = '',
  inner = '',
  label,
}: {
  id?: string
  children: ReactNode
  tone?: 'paper' | 'deep' | 'night'
  className?: string
  inner?: string
  label?: string
}) {
  const bg =
    tone === 'night'
      ? 'bg-night text-white on-dark'
      : tone === 'deep'
        ? 'bg-paper-deep text-ink'
        : 'bg-paper text-ink'
  return (
    <section id={id} aria-label={label} className={`relative scroll-mt-20 ${bg} ${className}`}>
      <div className={`relative mx-auto max-w-page px-5 py-24 sm:px-8 md:py-32 lg:px-12 ${inner}`}>{children}</div>
    </section>
  )
}
