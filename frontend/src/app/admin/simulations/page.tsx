import type { Metadata } from "next"

import { RunsManager } from "@/components/admin/runs-manager"

export const metadata: Metadata = { title: "Simulations" }

export default function AdminRunsPage() {
  return <RunsManager />
}
