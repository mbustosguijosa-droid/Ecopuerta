/**
 * Una hoja de arco con un brote calado, como recortado en la madera.
 * De un solo color: toma el del texto. Dibujada para que se lea a 24 px.
 */
export function LogoMark({ className = 's-logo' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="currentColor" aria-hidden="true">
      {/* Hoja partida por el tallo: dos mitades con el hueco de cada brote */}
      <path d="M22.4 46H9V19.5C9 11 15 4.2 22.4 3.1V21.5C20.2 16.7 16.7 14.6 12.6 14.8c-.3 7.4 3.3 11.9 9.8 12.5Z" />
      <path d="M25.6 46H39V19.5C39 11 33 4.2 25.6 3.1V29.6C27.2 25.3 30.6 23.2 35.4 23.5c.4 6.9-3.1 11.3-9.8 11.9Z" />
    </svg>
  )
}
