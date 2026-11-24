import type { Metadata } from "next"
import { Suspense } from "react"

import { RuleEditor } from "@/components/admin/rule-editor"
import { PageLoading } from "@/components/layout/page-loading"

export const metadata: Metadata = { title: "Modifier une configuration de règles" }

async function Editor({ params }: { params: PageProps<"/admin/regles/[id]">["params"] }) {
  const { id } = await params
  return <RuleEditor id={id} />
}

export default function EditRulePage({ params }: PageProps<"/admin/regles/[id]">) {
  // Suspense : l'identifiant n'est connu qu'à la requête (cacheComponents)
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <Editor params={params} />
    </Suspense>
  )
}
