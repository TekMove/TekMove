import type { Metadata } from "next"
import { Suspense } from "react"

import { UniversityEditor } from "@/components/admin/university-editor"
import { PageLoading } from "@/components/layout/page-loading"

export const metadata: Metadata = { title: "Modifier une université" }

async function Editor({ params }: { params: PageProps<"/admin/universites/[id]">["params"] }) {
  const { id } = await params
  return <UniversityEditor id={id} />
}

export default function EditUniversityPage({ params }: PageProps<"/admin/universites/[id]">) {
  // Suspense : l'identifiant n'est connu qu'à la requête (cacheComponents)
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <Editor params={params} />
    </Suspense>
  )
}
