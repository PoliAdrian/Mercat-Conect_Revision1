import { useState, type ReactNode } from 'react'
import type { Offer } from '../api/types'
import { productPhoto } from '../lib/photos'

interface Look { emoji: string; from: string; to: string }

/** Degradado suave y símbolo de respaldo por categoría (solo cuando un producto nuevo aún no tiene foto). */
const LOOKS: Record<string, Look> = {
  fruta: { emoji: '🍊', from: '#fef5dc', to: '#f9e3a8' },
  verdura: { emoji: '🥬', from: '#e6f6ee', to: '#c5e8d6' },
  carne: { emoji: '🥩', from: '#fdecec', to: '#f7d1d1' },
  pescado: { emoji: '🐟', from: '#e6f1f8', to: '#c5dff0' },
  panaderia: { emoji: '🥖', from: '#fcf3df', to: '#f2ddb2' },
  charcuteria: { emoji: '🧀', from: '#fef5dc', to: '#f7df9d' },
  lacteos: { emoji: '🥛', from: '#eef4fa', to: '#d7e5f2' },
  despensa: { emoji: '🫘', from: '#f5efe6', to: '#e6d8c3' },
}
const FALLBACK: Look = { emoji: '🧺', from: '#f1f5f9', to: '#e2e8f0' }

export function categoryLook(category: string): Look {
  return LOOKS[category] ?? FALLBACK
}

/** Zona superior de la tarjeta: foto propia del producto (photo_url o catálogo local); respaldo sutil si no existe. */
export function ProductArt({ offer, className = 'h-44', children }: { offer: Offer; className?: string; children?: ReactNode }) {
  const look = categoryLook(offer.stall.category)
  const photo = offer.product.photo_url || productPhoto(offer.product.name)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showPhoto = Boolean(photo && failedSrc !== photo)

  return (
    <div
      className={`relative w-full overflow-hidden rounded-t-[inherit] bg-paper-2 ${className}`}
      style={showPhoto ? undefined : { background: `linear-gradient(135deg, ${look.from}, ${look.to})` }}
    >
      {showPhoto && photo ? (
        <img
          src={photo}
          alt={offer.product.name}
          onError={() => setFailedSrc(photo)}
          className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out motion-safe:group-hover:scale-[1.03]"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center text-[4rem] leading-none opacity-80"
          role="img"
          aria-label={offer.product.name}
        >
          <span aria-hidden="true">{look.emoji}</span>
        </div>
      )}
      {children}
    </div>
  )
}
