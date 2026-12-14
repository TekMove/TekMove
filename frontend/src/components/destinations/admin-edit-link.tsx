"use client"

import Link from "next/link"

import { useSession } from "@/components/auth/session-provider"
import { buttonVariants } from "@/components/ui/button"

/* Sur la fiche publique d'une université : raccourci vers sa modification, pour l'administration seulement */
export function AdminEditLink({ id, name }: { id: string; name: string }) {
  const { user } = useSession()
  if (user?.role !== "ADMIN") return null
  return (
    <Link href={`/admin/universites/${id}`} className={buttonVariants({ variant: "outline" })}>
      Modifier la fiche<span className="sr-only"> de {name}</span>
    </Link>
  )
}
