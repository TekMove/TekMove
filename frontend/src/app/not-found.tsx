import type { Metadata } from "next"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Page introuvable",
}

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <h1>Page introuvable</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Cette page n’existe pas ou n’est pas encore disponible. Vérifiez l’adresse, ou revenez à
        l’accueil pour explorer les destinations.
      </p>
      <div className="mt-8">
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          Retourner à l’accueil
        </Link>
      </div>
    </div>
  )
}
