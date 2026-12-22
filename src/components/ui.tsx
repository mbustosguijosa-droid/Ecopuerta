import { useEffect, useState, type ReactNode } from 'react'

export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-page px-5 sm:px-8 lg:px-12 ${className}`}>{children}</div>
}

/**
 * Hueco reservado para una foto que aún no tenemos.
 * Los visitantes no lo ven. Se enseña abriendo la web con ?fotos al final de la dirección.
 */
export function HuecoFoto({ children, className = '' }: { children: ReactNode; className?: string }) {
  const [ver, setVer] = useState(false)
  useEffect(() => setVer(new URLSearchParams(window.location.search).has('fotos')), [])
  if (!ver) return null
  return (
    <div className={`flex items-center justify-center border-2 border-dashed border-current p-6 text-center text-base ${className}`}>
      <p className="max-w-[28ch]">
        <strong className="block">Falta una foto</strong>
        {children}
      </p>
    </div>
  )
}
