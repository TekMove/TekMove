import type { Metadata } from "next"
import { Suspense } from "react"

import { RunDetail } from "@/components/admin/run-detail"
import { PageLoading } from "@/components/layout/page-loading"

export const metadata: Metadata = { title: "Détails d’une simulation" }

async function Detail({ params }: { params: PageProps<"/admin/simulations/[id]">["params"] }) {
  const { id } = await params
  return <RunDetail id={id} />
}

export default function RunPage({ params }: PageProps<"/admin/simulations/[id]">) {
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <Detail params={params} />
    </Suspense>
  )
}
