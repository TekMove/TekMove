"use client"

import Link from "next/link"

import { homeForRole, useSession } from "@/components/auth/session-provider"
import { buttonVariants } from "@/components/ui/button"

/* Bouton de l'en-tête : « Se connecter », ou « Mon espace » une fois connecté (déconnexion dans l'espace). */
export function AccountLink({ size }: { size?: "lg" }) {
  const { user } = useSession()
  const className = buttonVariants({ variant: size ? "default" : "navy", size })
  return user ? (
    <Link href={homeForRole(user.role)} className={className}>
      Mon espace
    </Link>
  ) : (
    <Link href="/login" className={className}>
      Se connecter
    </Link>
  )
}
