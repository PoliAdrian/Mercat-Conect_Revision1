import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError } from '../api/client'
import type { Points, User } from '../api/types'

interface Auth {
  user: User | null
  points: Points | null
  ready: boolean
  setUser: (u: User | null) => void
  refreshPoints: () => Promise<void>
  logout: () => Promise<void>
  switchDemoAccount: (email: string) => Promise<User | null>
}

const Ctx = createContext<Auth | null>(null)
const VISIT_KEY = 'mc_demo_visit'
const MANUAL_LOGOUT_KEY = 'mc_manual_logout'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null)
  const [points, setPoints] = useState<Points | null>(null)
  const [ready, setReady] = useState(false)

  const setUser = useCallback((u: User | null) => {
    setUserState(u)
    if (!u) setPoints(null)
    else {
      try {
        sessionStorage.removeItem(MANUAL_LOGOUT_KEY)
      } catch {
        /* ignore */
      }
    }
  }, [])

  const refreshPoints = useCallback(async () => {
    try {
      setPoints(await api.points())
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setUser(null)
    }
  }, [setUser])

  // En modo demo: nueva visita (pestaña cerrada y reabierta) reinicia datos si estaban modificados
  // y entra directamente como la consumidora demo (Marta) para cero fricción.
  useEffect(() => {
    let alive = true
    ;(async () => {
      let isNewVisit = false
      let manualLogout = false
      try {
        isNewVisit = !sessionStorage.getItem(VISIT_KEY)
        manualLogout = sessionStorage.getItem(MANUAL_LOGOUT_KEY) === '1'
        if (isNewVisit) sessionStorage.setItem(VISIT_KEY, '1')
      } catch {
        /* sessionStorage puede estar deshabilitado */
      }

      let demoMode = false
      try {
        const h = await api.healthz()
        demoMode = Boolean(h.demo_mode)
      } catch {
        /* ignorar si falla healthz */
      }

      if (demoMode && isNewVisit) {
        try {
          await api.demoResetIfDirty()
        } catch {
          /* si el reset falla o no existe, seguimos con la sesión actual */
        }
        try {
          const u = await api.login({ email: 'marta@demo.test', password: 'demo1234' })
          if (alive) setUserState(u)
          return
        } catch {
          /* fallback a GET /me */
        }
      }

      try {
        const u = await api.me()
        if (alive) setUserState(u)
      } catch {
        if (demoMode && !manualLogout) {
          try {
            const u = await api.login({ email: 'marta@demo.test', password: 'demo1234' })
            if (alive) setUserState(u)
          } catch {
            /* queda sin sesión */
          }
        }
      }
    })().finally(() => {
      if (alive) setReady(true)
    })
    return () => {
      alive = false
    }
  }, [])

  // Tras iniciar sesión o verificar la edad, recarga el saldo.
  const uid = user?.id
  const ageOk = user?.age_verified
  useEffect(() => {
    if (uid) void refreshPoints()
  }, [uid, ageOk, refreshPoints])

  const logout = useCallback(async () => {
    try {
      sessionStorage.setItem(MANUAL_LOGOUT_KEY, '1')
    } catch {
      /* ignore */
    }
    try {
      await api.logout()
    } catch {
      /* la sesión local se limpia igualmente */
    }
    setUser(null)
  }, [setUser])

  const switchDemoAccount = useCallback(
    async (email: string) => {
      try {
        const u = await api.login({ email, password: 'demo1234' })
        setUser(u)
        return u
      } catch {
        return null
      }
    },
    [setUser],
  )

  const value = useMemo(
    () => ({ user, points, ready, setUser, refreshPoints, logout, switchDemoAccount }),
    [user, points, ready, setUser, refreshPoints, logout, switchDemoAccount],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): Auth {
  const c = useContext(Ctx)
  if (!c) throw new Error('AuthProvider ausente')
  return c
}
