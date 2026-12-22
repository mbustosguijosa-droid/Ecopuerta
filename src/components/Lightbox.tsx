import { useEffect, useRef } from 'react'
import type { Photo } from '../data'

/** Foto a pantalla completa. Usa <dialog>: el navegador gestiona foco, Escape y vuelta al botón. */
export default function Lightbox({ photo, onClose }: { photo: Photo | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (photo && !d.open) d.showModal()
    document.body.style.overflow = photo ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [photo])

  return (
    <dialog
      ref={ref}
      aria-label={photo?.title}
      onClose={onClose}
      onClick={() => ref.current?.close()}
      className="oscuro m-0 h-full max-h-none w-full max-w-none bg-[#0f2a1c] p-4 text-white backdrop:bg-black md:p-8"
    >
      {photo && (
        <div className="flex h-full flex-col items-center gap-4">
          <div className="flex w-full items-center justify-between gap-4">
            <p className="text-lg">{photo.title}</p>
            <button type="button" className="btn bg-white text-tinta hover:bg-pino">
              Cerrar
            </button>
          </div>
          <img src={photo.src} alt={photo.alt} className="min-h-0 flex-1 object-contain" />
        </div>
      )}
    </dialog>
  )
}
