import { describe, expect, it } from "vitest"

import { countryLabel, englishTier, formatEuros, licenseUrl, slugify } from "@/lib/destinations"

describe("englishTier", () => {
  it("place chaque exigence dans le palier commun IELTS / TOEIC", () => {
    expect(englishTier("IELTS", 5.5)).toBe(1)
    expect(englishTier("TOEIC", 800)).toBe(3)
    expect(englishTier("IELTS", 7.5)).toBe(5)
    expect(englishTier("TOEIC", 900)).toBe(5)
  })

  it("renvoie 0 quand aucun niveau n'est exigé", () => {
    expect(englishTier("TOEIC", null)).toBe(0)
  })
})

describe("licenseUrl", () => {
  it("construit le lien Creative Commons, avec la déclinaison nationale", () => {
    expect(licenseUrl("CC BY-SA 4.0")).toBe("https://creativecommons.org/licenses/by-sa/4.0/deed.fr")
    expect(licenseUrl("CC BY-SA 3.0 de")).toBe("https://creativecommons.org/licenses/by-sa/3.0/de/deed.fr")
  })

  it("n'invente pas de lien pour le domaine public", () => {
    expect(licenseUrl("Public domain")).toBeUndefined()
  })
})

describe("libellés", () => {
  it("slugify retire accents et ponctuation", () => {
    expect(slugify("Universidad de los Andes (Colombia)")).toBe("universidad-de-los-andes-colombia")
    expect(slugify("École Polytechnique Fédérale de Lausanne")).toBe("ecole-polytechnique-federale-de-lausanne")
  })

  it("traduit les pays et garde les inconnus tels quels", () => {
    expect(countryLabel("South Korea")).toBe("Corée du Sud")
    expect(countryLabel("Atlantis")).toBe("Atlantis")
  })

  it("formate les euros avec une espace insécable visible", () => {
    expect(formatEuros(1191)).toBe("1 191 €")
  })
})
