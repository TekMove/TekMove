import type { Metadata } from "next"

import { StudentGenerator } from "@/components/admin/student-generator"

export const metadata: Metadata = { title: "Étudiants" }

export default function AdminStudentsPage() {
  return <StudentGenerator />
}
