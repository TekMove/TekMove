import type { Metadata } from "next"

import { CriteriaManager } from "@/components/admin/criteria-manager"

export const metadata: Metadata = { title: "Critères" }

export default function AdminCriteriaPage() {
  return <CriteriaManager />
}
