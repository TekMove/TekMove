import type { Metadata } from "next"

import { RulesList } from "@/components/admin/rules-list"

export const metadata: Metadata = { title: "Règles d’affectation" }

export default function AdminRulesPage() {
  return <RulesList />
}
