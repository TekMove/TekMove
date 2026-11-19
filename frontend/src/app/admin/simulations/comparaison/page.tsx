import type { Metadata } from "next"
import { Suspense } from "react"

import { RunComparison } from "@/components/admin/run-comparison"
import { PageLoading } from "@/components/layout/page-loading"

export const metadata: Metadata = { title: "Comparaison de simulations" }

export default function ComparisonPage() {
  // Suspense : la page lit ?gauche= et ?droite= (useSearchParams)
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <RunComparison />
    </Suspense>
  )
}
