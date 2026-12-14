import { describe, expect, it } from "vitest"

import {
  countryLabel,
  englishLevelLabel,
  englishTier,
  formatEuros,
  languageLabel,
  licenseUrl,
  slugify,
  toDestinationSummary,
  toMapDestination,
  toPhoto,
} from "@/lib/destinations"
import { university } from "@/test/fixtures"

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

describe("conversions de l'API", () => {
  it("traduit les langues, et garde un code inconnu", () => {
    expect(languageLabel("PT")).toBe("Portugais")
    expect(languageLabel("JA")).toBe("JA")
  })

  it("décrit le niveau d'anglais exigé", () => {
    expect(englishLevelLabel("IELTS", 6.5)).toBe("IELTS 6,5")
    expect(englishLevelLabel("TOEIC", null)).toBe("Non exigé")
    expect(englishTier("TOEIC", 600)).toBe(0)
  })

  it("lie les licences particulières", () => {
    expect(licenseUrl("CC0")).toContain("publicdomain/zero")
    expect(licenseUrl("FAL")).toContain("artlibre")
    expect(licenseUrl("KOGL Type 1")).toContain("kogl")
  })

  it("convertit une photo, avec des valeurs par défaut pour les crédits manquants", () => {
    const url = "https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg"
    expect(toPhoto({ id: "p", url, alt: "Campus" })).toEqual({
      src: `${url}?width=960`,
      alt: "Campus",
      author: "Auteur inconnu",
      license: "Licence non précisée",
      licenseUrl: undefined,
      sourceUrl: url,
      sourceName: "Wikimedia Commons",
    })
  })

  it("nomme le site d'une photo venue d'ailleurs, sans demander de miniature", () => {
    const photo = { id: "p", url: "https://images.example.org/a.jpg", alt: "Campus", credit: "https://www.example.org/photos/a" }
    expect(toPhoto(photo)).toMatchObject({ src: photo.url, sourceUrl: photo.credit, sourceName: "example.org" })
  })

  it("prépare une destination pour la carte et pour les cartes de l'accueil", () => {
    const tokyo = university()
    expect(toMapDestination(tokyo)).toMatchObject({
      slug: "university-of-tokyo",
      country: "Japon",
      continent: "Asie",
      language: "Anglais",
      englishLevel: "IELTS 6,5",
      englishTier: 3,
      monthlyCost: 1050,
      photo: { author: "Jane Doe", license: "CC BY-SA 4.0" },
    })
    expect(toMapDestination(university({ photos: undefined })).photo).toBeUndefined()
    expect(toDestinationSummary(tokyo)).toMatchObject({ slug: "university-of-tokyo", continent: "Asie", photo: { alt: "Campus de Hongo" } })
    expect(toDestinationSummary(university({ photos: [] })).photo).toBeUndefined()
  })
})
