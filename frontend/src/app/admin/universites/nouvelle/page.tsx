import type { Metadata } from "next"
import { Suspense } from "react"

import { UniversityEditor } from "@/components/admin/university-editor"
import { PageLoading } from "@/components/layout/page-loading"

export const metadata: Metadata = { title: "Ajouter une université" }

export default function NewUniversityPage() {
  // Suspense : l'éditeur lit l'URL (useSearchParams)
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <UniversityEditor />
    </Suspense>
  )
}
