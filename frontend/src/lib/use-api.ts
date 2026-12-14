"use client"

import { useCallback, useEffect, useState } from "react"

import { apiFetch, ApiError } from "@/lib/api-client"

type ApiState<T> = { data: T | undefined; error: ApiError | undefined; loading: boolean }

/*
 * Lecture d'une ressource de l'API depuis le navigateur.
 * `reload()` relance la requête (après un enregistrement, par exemple).
 * `setData()` affiche directement la ressource renvoyée par un enregistrement.
 */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<ApiState<T>>({ data: undefined, error: undefined, loading: path !== null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (path === null) return
    let cancelled = false
    apiFetch<T>(path).then(
      (data) => !cancelled && setState({ data, error: undefined, loading: false }),
      (error: unknown) =>
        !cancelled &&
        setState({ data: undefined, error: error instanceof ApiError ? error : new ApiError(0, String(error)), loading: false }),
    )
    return () => {
      cancelled = true
    }
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const setData = useCallback((data: T) => setState({ data, error: undefined, loading: false }), [])
  return { ...state, reload, setData }
}
