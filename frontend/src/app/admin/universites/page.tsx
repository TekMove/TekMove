import type { Metadata } from "next"
import { Suspense } from "react"

import { UniversitiesManager } from "@/components/admin/universities-manager"
import { PageLoading } from "@/components/layout/page-loading"

export const metadata: Metadata = { title: "Universités" }

export default function AdminUniversitiesPage() {
  // Suspense : la liste lit ?suppression= (message après la suppression depuis la fiche)
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <UniversitiesManager />
    </Suspense>
  )
}
