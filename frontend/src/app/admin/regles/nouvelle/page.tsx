import type { Metadata } from "next"
import { Suspense } from "react"

import { RuleEditor } from "@/components/admin/rule-editor"
import { PageLoading } from "@/components/layout/page-loading"

export const metadata: Metadata = { title: "Nouvelle configuration de règles" }

export default function NewRulePage() {
  // Suspense : l'éditeur lit ?depuis= (duplication d'une configuration existante)
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <RuleEditor />
    </Suspense>
  )
}
