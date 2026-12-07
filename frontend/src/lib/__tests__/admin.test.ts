import { describe, expect, it } from "vitest"

import { formatDateTime, formatDelta, formatNumber, formatPercent } from "@/lib/admin"

describe("formats de l'administration", () => {
  it("formate nombres et pourcentages à la française", () => {
    expect(formatNumber(1234.567)).toBe("1\u202f234,57")
    expect(formatPercent(40.94)).toBe("40,9 %")
  })

  it("formate une date avec l'heure", () => {
    expect(formatDateTime("2026-11-10T09:30:00.000Z")).toMatch(/10 nov\. 2026.*09:30/)
  })

  it("signe les écarts", () => {
    expect(formatDelta(3)).toBe("+3")
    expect(formatDelta(-1.5)).toBe("−1,5")
    expect(formatDelta(0)).toBe("0")
  })
})
