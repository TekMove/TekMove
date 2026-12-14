import { describe, expect, it } from "vitest"

import { monthlyTotal, OTHER_COUNTRY, toBody, toForm, type UniversityForm } from "@/lib/university-form"
import { university } from "@/test/fixtures"

/* Formulaire complet et valide, à modifier champ par champ */
const valid = (patch: Partial<UniversityForm> = {}): UniversityForm => ({
  ...toForm(),
  name: " Université de Lyon ",
  city: "Lyon",
  country: "France",
  continent: "EUROPE",
  latitude: "45,76",
  longitude: "4.83",
  description: "Grande université publique.",
  language: "FR",
  places: "6",
  minGpa: "3,25",
  english: "TOEIC",
  englishScore: "785",
  durationMonths: "5",
  periodStart: "2027-09-01",
  periodEnd: "2028-01-31",
  ...patch,
})

describe("toForm", () => {
  it("part d'un formulaire vide pour un ajout", () => {
    const form = toForm()
    expect(form).toMatchObject({ name: "", country: "", continent: "", english: "", englishTypeWhenNone: "IELTS", modules: [], sources: [] })
    expect(form.photos.map((photo) => photo.link)).toEqual(["", ""])
  })

  it("reprend une université existante, nombres à la française", () => {
    const form = toForm(
      university({
        fees: 0,
        modules: [{ id: "m1", name: "Réseaux", code: "RES312", description: "TCP/IP.", ECTS: 5 }],
      }),
    )
    expect(form).toMatchObject({
      country: "Japan",
      otherCountry: "",
      latitude: "35,71",
      minGpa: "3,5",
      english: "IELTS",
      englishScore: "6,5",
      periodStart: "2027-09-01",
      fees: "0",
      costFood: "400",
    })
    expect(form.photos[0]).toEqual({
      link: "https://commons.wikimedia.org/wiki/File:Tokyo.jpg",
      source: "",
      alt: "Campus de Hongo",
      author: "Jane Doe",
      license: "CC BY-SA 4.0",
      caption: null,
    })
    expect(form.photos[1].link).toBe("")
    expect(form.modules[0]).toMatchObject({ name: "Réseaux", code: "RES312", ects: "5" })
    expect(form.sources[0]).toMatchObject({ title: "Site officiel", accessedAt: "2026-10-20", fields: ["IDENTITY", "COORDINATES"] })
  })

  it("garde un pays hors liste, une exigence d'anglais absente et des photos sans crédit", () => {
    const form = toForm(
      university({
        country: "Iceland",
        requiredEnglishLevelType: "TOEIC",
        requiredEnglishLevelScore: null,
        fees: null,
        photos: [{ id: "p1", url: "https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg", alt: "A", caption: "Légende" }],
        modules: undefined,
        sources: null,
      }),
    )
    expect(form).toMatchObject({ country: OTHER_COUNTRY, otherCountry: "Iceland", english: "NONE", englishScore: "", englishTypeWhenNone: "TOEIC", fees: "" })
    expect(form.photos[0]).toMatchObject({ link: "https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg", author: "", license: "", caption: "Légende" })
    expect(form.modules).toEqual([])
    expect(form.sources).toEqual([])
  })

  it("sépare le lien de l'image et la page source d'une photo hors Commons", () => {
    const form = toForm(
      university({
        photos: [
          { id: "p1", url: "https://images.example.org/a.jpg", credit: "https://www.example.org/a", alt: "A", author: "Ana", license: "CC0" },
          { id: "p2", url: "https://images.example.org/b.jpg", alt: "B" },
        ],
      }),
    )
    expect(form.photos[0]).toMatchObject({ link: "https://images.example.org/a.jpg", source: "https://www.example.org/a" })
    expect(form.photos[1]).toMatchObject({ link: "https://images.example.org/b.jpg", source: "" })
  })
})

describe("toBody", () => {
  it("convertit un formulaire complet en corps d'API", () => {
    const form = valid({
      fees: "1 200,50",
      costAccommodation: "500",
      costFood: "",
      photos: [
        { link: "https://commons.wikimedia.org/wiki/File:Lyon Fourvière.jpg", source: "", alt: " Fourvière ", author: "Ana", license: "CC BY 4.0", caption: "Ancienne" },
        { link: "", source: "", alt: "", author: "", license: "", caption: null },
      ],
      modules: [{ key: "m", name: " Réseaux ", code: "RES", ects: "5", description: "TCP/IP." }],
      sources: [{ key: "s", title: "Site", url: " https://lyon.fr ", accessedAt: "2026-12-01", fields: ["IDENTITY"] }],
    })
    const { body, errors } = toBody(form)
    expect(errors).toEqual({})
    expect(body).toEqual({
      name: "Université de Lyon",
      country: "France",
      city: "Lyon",
      latitude: 45.76,
      longitude: 4.83,
      continent: "EUROPE",
      description: "Grande université publique.",
      language: "FR",
      placesAvailable: 6,
      minGpa: 3.25,
      requiredEnglishLevelType: "TOEIC",
      requiredEnglishLevelScore: 785,
      durationMonths: 5,
      periodStart: "2027-09-01T00:00:00.000Z",
      periodEnd: "2028-01-31T00:00:00.000Z",
      fees: 1200.5,
      costAccommodation: 500,
      costFood: null,
      costTransport: null,
      photos: [
        {
          url: "https://commons.wikimedia.org/wiki/Special:FilePath/Lyon_Fourvi%C3%A8re.jpg",
          credit: "https://commons.wikimedia.org/wiki/File:Lyon_Fourvi%C3%A8re.jpg",
          alt: "Fourvière",
          author: "Ana",
          license: "CC BY 4.0",
          caption: "Ancienne",
        },
      ],
      modules: [{ name: "Réseaux", code: "RES", ECTS: 5, description: "TCP/IP." }],
      sources: [{ title: "Site", url: "https://lyon.fr", accessedAt: "2026-12-01", fields: ["IDENTITY"] }],
    })
  })

  it("enregistre « non exigé » avec le test d'origine et un pays saisi en toutes lettres", () => {
    const { body } = toBody(valid({ english: "NONE", englishScore: "", englishTypeWhenNone: "IELTS", country: OTHER_COUNTRY, otherCountry: " Islande " }))
    expect(body).toMatchObject({ requiredEnglishLevelType: "IELTS", requiredEnglishLevelScore: null, country: "Islande" })
  })

  it("signale chaque champ obligatoire manquant", () => {
    expect(Object.keys(toBody(toForm()).errors)).toEqual([
      "name",
      "city",
      "country",
      "continent",
      "latitude",
      "longitude",
      "description",
      "language",
      "places",
      "minGpa",
      "english",
      "durationMonths",
      "periodStart",
      "periodEnd",
    ])
    expect(toBody(valid({ country: OTHER_COUNTRY, otherCountry: " " })).errors).toEqual({
      otherCountry: "Saisissez le nom du pays, tel qu’il doit s’afficher sur le site.",
    })
  })

  it("vérifie les bornes, les décimales et l'échelle du test d'anglais", () => {
    const errors = toBody(
      valid({ latitude: "95", longitude: "abc", places: "2,5", minGpa: "3,255", durationMonths: "0", english: "IELTS", englishScore: "6,3" }),
    ).errors
    expect(errors).toMatchObject({
      latitude: expect.stringContaining("entre -90 et 90"),
      longitude: expect.stringContaining("entre -180 et 180"),
      places: expect.stringContaining("nombre entier"),
      minGpa: expect.stringContaining("au plus deux décimales"),
      durationMonths: expect.stringContaining("entre 1 et 120"),
      englishScore: "Le score IELTS va de 0 à 9 par pas de 0,5, par exemple 6,5.",
    })
    expect(toBody(valid({ englishScore: "787" })).errors.englishScore).toBe(
      "Le score TOEIC va de 10 à 990 par pas de 5, par exemple 785.",
    )
  })

  it("refuse une période qui finit avant de commencer et des montants illisibles", () => {
    expect(toBody(valid({ periodEnd: "2027-09-01" })).errors).toEqual({ periodEnd: "La fin du séjour doit être après son début." })
    expect(toBody(valid({ periodStart: "" })).errors).toEqual({ periodStart: "Indiquez la date de début du séjour." })
    expect(Object.keys(toBody(valid({ fees: "-1", costFood: "beaucoup", costTransport: "1,234" })).errors)).toEqual([
      "fees",
      "costFood",
      "costTransport",
    ])
  })

  const photo = { link: "", source: "", alt: "", author: "", license: "", caption: null }
  const elsewhere = {
    link: " https://images.example.org/lyon.jpg?w=1600 ",
    source: " https://www.example.org/photos/lyon ",
    alt: "Fourvière",
    author: "Ana",
    license: "CC BY 4.0",
    caption: null,
  }

  it("accepte une photo de n'importe quel site, avec sa page source", () => {
    const { body, errors } = toBody(valid({ photos: [elsewhere, photo] }))
    expect(errors).toEqual({})
    expect(body?.photos).toEqual([
      {
        url: "https://images.example.org/lyon.jpg?w=1600",
        credit: "https://www.example.org/photos/lyon",
        alt: "Fourvière",
        author: "Ana",
        license: "CC BY 4.0",
        caption: null,
      },
    ])
  })

  it("exige pour chaque photo ajoutée un lien, une page source, un texte alternatif, un auteur et une licence", () => {
    const city = { ...photo, link: "lyon.jpg" }
    expect(toBody(valid({ photos: [photo, city] })).errors).toEqual({
      "photo-0-link": "La photo de la ville s’affiche après celle du campus : ajoutez d’abord la photo du campus.",
      "photo-1-link": "Photo de la ville : collez le lien de l’image, qui commence par https://.",
      "photo-1-source":
        "Photo de la ville : collez l’adresse de la page où la photo est présentée avec son auteur et sa licence. Elle commence par https:// et diffère du lien de l’image.",
      "photo-1-alt": "Photo de la ville : décrivez la photo pour les personnes qui ne la voient pas.",
      "photo-1-author": "Photo de la ville : indiquez l’auteur de la photo.",
      "photo-1-license": "Photo de la ville : indiquez la licence de la photo, par exemple CC BY-SA 4.0.",
    })
  })

  it.each([
    ["un lien non sécurisé", { link: "http://images.example.org/lyon.jpg" }, "photo-0-link", /commence par https/],
    ["un lien de Commons qui n'est pas une image", { link: "https://commons.wikimedia.org/wiki/Category:Lyon" }, "photo-0-link", /ne mène pas à une image/],
    ["une page source égale à l'image", { source: elsewhere.link }, "photo-0-source", /diffère du lien de l’image/],
    ["une page source qui n'est pas une adresse", { source: "Flickr" }, "photo-0-source", /commence par https/],
    ["une page source sur Commons pour une image d'ailleurs", { source: "https://commons.wikimedia.org/wiki/File:Lyon.jpg" }, "photo-0-source", /Collez cette adresse dans « Lien de l’image »/],
  ])("refuse %s", (_, change, key, message) => {
    const { errors } = toBody(valid({ photos: [{ ...elsewhere, ...change }, photo] }))
    expect(Object.keys(errors)).toEqual([key])
    expect(errors[key]).toMatch(message)
  })

  it("vérifie les modules et les sources ligne par ligne", () => {
    const errors = toBody(
      valid({
        modules: [{ key: "m", name: "", code: "", ects: "61", description: "" }],
        sources: [{ key: "s", title: "", url: "lyon.fr", accessedAt: "", fields: [] }],
      }),
    ).errors
    expect(errors).toEqual({
      "module-m-name": "Module n° 1 : saisissez son nom.",
      "module-m-code": "Module n° 1 : saisissez son code, par exemple INF-101.",
      "module-m-ects": "Module n° 1 : les crédits ECTS sont un nombre entier de 0 à 60.",
      "module-m-description": "Module n° 1 : décrivez son contenu.",
      "source-s-title": "Source n° 1 : saisissez son titre.",
      "source-s-url": "Source n° 1 : saisissez l’adresse de la page, qui commence par https://.",
      "source-s-accessedAt": "Source n° 1 : indiquez la date de consultation.",
      "source-s-fields": "Source n° 1 : cochez au moins une information qu’elle justifie.",
    })
    expect(toBody(valid({ sources: [{ key: "s", title: "Site", url: "ftp://lyon.fr", accessedAt: "2026-12-01", fields: ["IDENTITY"] }] })).errors).toHaveProperty(
      "source-s-url",
    )
  })
})

describe("monthlyTotal", () => {
  it("additionne les trois coûts, seulement s'ils sont tous renseignés", () => {
    expect(monthlyTotal({ costAccommodation: "500", costFood: "250,5", costTransport: "40" })).toBe(790.5)
    expect(monthlyTotal({ costAccommodation: "500", costFood: "", costTransport: "40" })).toBeNull()
    expect(monthlyTotal({ costAccommodation: "500", costFood: "-3", costTransport: "40" })).toBeNull()
  })
})
