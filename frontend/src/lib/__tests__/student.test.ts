import { describe, expect, it } from "vitest"

import { criterionLabel, formatCriterionValue, formatScore } from "@/lib/student"
import { criterion } from "@/test/fixtures"

describe("libellés de l'espace étudiant", () => {
  it("traduit les critères natifs et nommés, garde les autres tels quels", () => {
    expect(criterionLabel(criterion({ nativeKey: "GPA" }))).toBe("GPA (moyenne sur 4)")
    expect(criterionLabel(criterion({ nativeKey: "IELTS", name: "IELTS" }))).toBe("Score IELTS")
    expect(criterionLabel(criterion({ nativeKey: null, name: "Associative Skill" }))).toBe("Vie associative (sur 5)")
    expect(criterionLabel(criterion({ nativeKey: "UNKNOWN", name: "Autre" }))).toBe("Autre")
    expect(criterionLabel(criterion({ nativeKey: null, name: "Absences" }))).toBe("Absences")
  })

  it("affiche oui / non pour un critère booléen, un nombre sinon", () => {
    const bool = criterion({ dataType: "BOOLEAN" })
    expect(formatCriterionValue(bool, 1)).toBe("Oui")
    expect(formatCriterionValue(bool, 0)).toBe("Non")
    expect(formatCriterionValue(criterion(), 3.456)).toBe("3,46")
    expect(formatScore(12.5)).toBe("12,5")
  })
})
