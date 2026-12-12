import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

const STORAGE_KEY = 'mc_tech_mode'

interface PresentationContextValue {
  techMode: boolean
  setTechMode: (v: boolean) => void
  toggleTechMode: () => void
}

const PresentationCtx = createContext<PresentationContextValue | null>(null)

function readInitialTechMode(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function PresentationProvider({ children }: { children: ReactNode }) {
  const [techMode, setTechModeState] = useState<boolean>(readInitialTechMode)

  const setTechMode = useCallback((next: boolean) => {
    setTechModeState(next)
    try {
      sessionStorage.setItem(STORAGE_KEY, next ? '1' : '0')
    } catch {
      /* sin almacenamiento */
    }
  }, [])

  const toggleTechMode = useCallback(() => {
    setTechModeState((prev) => {
      const next = !prev
      try {
        sessionStorage.setItem(STORAGE_KEY, next ? '1' : '0')
      } catch {
        /* sin almacenamiento */
      }
      return next
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.altKey && !e.ctrlKey && !e.metaKey && (e.code === 'KeyD' || e.key.toLowerCase() === 'd')) {
        e.preventDefault()
        toggleTechMode()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleTechMode])

  const value = useMemo<PresentationContextValue>(
    () => ({ techMode, setTechMode, toggleTechMode }),
    [techMode, setTechMode, toggleTechMode],
  )

  return <PresentationCtx.Provider value={value}>{children}</PresentationCtx.Provider>
}

export function usePresentation(): PresentationContextValue {
  const ctx = useContext(PresentationCtx)
  if (!ctx) throw new Error('PresentationProvider ausente')
  return ctx
}
