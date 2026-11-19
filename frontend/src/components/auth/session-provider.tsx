"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import { apiFetch, ApiError } from "@/lib/api-client"
import type { SessionUser } from "@/lib/types"

type SessionState = {
  /** undefined : en cours de chargement ; null : non connecté */
  user: SessionUser | null | undefined
  login: (email: string, password: string) => Promise<SessionUser>
  logout: () => Promise<void>
  /** Relit la session (après une 401, par exemple) */
  refresh: () => Promise<void>
  /** true après une déconnexion volontaire (pas de « page de retour » à mémoriser) */
  signedOut: boolean
}

const SessionContext = createContext<SessionState | null>(null)

/*
 * Session de l'utilisateur, partagée par toutes les pages.
 * Le cookie de session est httpOnly et limité à /api : le front ne le lit jamais, il demande
 * simplement à l'API qui est connecté (GET /api/auth/me).
 */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined)
  const [signedOut, setSignedOut] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setUser(await apiFetch<SessionUser>("/auth/me"))
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) console.error("[session]", error)
      setUser(null)
    }
  }, [])

  useEffect(() => {
    // Lecture initiale de la session : l'état vient d'un système externe (l'API)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  const login = useCallback(async (email: string, password: string) => {
    const loggedIn = await apiFetch<SessionUser>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    })
    setUser(loggedIn)
    setSignedOut(false)
    return loggedIn
  }, [])

  const logout = useCallback(async () => {
    await apiFetch<void>("/auth/logout", { method: "POST" }).catch(() => undefined)
    setSignedOut(true)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, login, logout, refresh, signedOut }),
    [user, login, logout, refresh, signedOut],
  )
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error("useSession doit être utilisé dans <SessionProvider>")
  return context
}

/** Page d'accueil de l'espace de chaque rôle */
export function homeForRole(role: SessionUser["role"]) {
  return role === "ADMIN" ? "/admin" : "/etudiant"
}

/**
 * Page où aller après la connexion : la page demandée avant (paramètre ?suite=) si elle est sur
 * ce site et accessible à ce rôle, sinon l'accueil de l'espace du rôle.
 */
export function afterLogin(role: SessionUser["role"], next: string | null) {
  const sameSite = next?.startsWith("/") && !next.startsWith("//")
  const otherSpace = role === "ADMIN" ? "/etudiant" : "/admin"
  return next && sameSite && !next.startsWith(otherSpace) ? next : homeForRole(role)
}
