"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"

import { homeForRole, useSession } from "@/components/auth/session-provider"
import { buttonVariants } from "@/components/ui/button"
import type { SessionUser } from "@/lib/types"

/*
 * Garde d'accès d'un espace (étudiant ou administration).
 * C'est un confort d'interface : les permissions sont vérifiées côté serveur par l'API,
 * qui refuse toute requête d'un rôle non autorisé.
 */
export function RoleGuard({ role, children }: { role: SessionUser["role"]; children: React.ReactNode }) {
  const { user, signedOut } = useSession()
  const router = useRouter()
  const pathname = usePathname()

  // Non connecté : direction la page de connexion, avec retour ici après
  // (sauf après une déconnexion volontaire)
  useEffect(() => {
    if (user === null) router.replace(signedOut ? "/login" : `/login?suite=${encodeURIComponent(pathname)}`)
  }, [user, signedOut, router, pathname])

  if (user === undefined || user === null) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <p role="status" className="text-muted-foreground">
          {user === null ? "Redirection vers la page de connexion…" : "Vérification de votre session…"}
        </p>
      </div>
    )
  }

  if (user.role !== role) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h1>Accès réservé</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Cet espace est réservé {role === "ADMIN" ? "à l’administration" : "aux étudiants"}.
        </p>
        <Link href={homeForRole(user.role)} className={`${buttonVariants()} mt-6`}>
          Aller à mon espace
        </Link>
      </div>
    )
  }

  return children
}
