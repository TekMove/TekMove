import type { Metadata } from "next"
import { Suspense } from "react"

import { WishesEditor } from "@/components/student/wishes-editor"
import { PageLoading } from "@/components/layout/page-loading"

export const metadata: Metadata = { title: "Mes vœux" }

export default function WishesPage() {
  // Suspense : l'éditeur lit le paramètre ?ajout= de l'URL (useSearchParams)
  return (
    <Suspense fallback={<PageLoading label="Chargement de vos vœux…" />}>
      <WishesEditor />
    </Suspense>
  )
}
