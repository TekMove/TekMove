import type { Metadata } from "next"

import { AssignmentResult } from "@/components/student/assignment-result"

export const metadata: Metadata = { title: "Mon résultat" }

export default function ResultPage() {
  return <AssignmentResult />
}
