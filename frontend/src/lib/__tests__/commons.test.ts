import { describe, expect, it } from "vitest"

import { commonsFile, fetchCommonsMetadata, hasThumbnails, isCommonsAddress } from "@/lib/commons"
import { httpError, mockApi, networkError } from "@/test/api"

const FOURVIERE = {
  name: "Lyon_Fourvière.jpg",
  url: "https://commons.wikimedia.org/wiki/Special:FilePath/Lyon_Fourvi%C3%A8re.jpg",
  credit: "https://commons.wikimedia.org/wiki/File:Lyon_Fourvi%C3%A8re.jpg",
}

describe("adresses de Commons", () => {
  it("reconnaît le site, même pour une page qui n'est pas un fichier", () => {
    expect(isCommonsAddress(" https://commons.wikimedia.org/wiki/Category:Lyon ")).toBe(true)
    expect(isCommonsAddress("https://commons.m.wikimedia.org/wiki/File:Lyon.jpg")).toBe(true)
    expect(isCommonsAddress("https://example.com/commons.wikimedia.org")).toBe(false)
    expect(isCommonsAddress("Lyon")).toBe(false)
  })

  it("ne demande une miniature qu'aux images de Commons", () => {
    expect(hasThumbnails(FOURVIERE.url)).toBe(true)
    expect(hasThumbnails("https://images.example.org/lyon.jpg")).toBe(false)
  })
})

describe("commonsFile", () => {
  it.each([
    ["la page du fichier", "https://commons.wikimedia.org/wiki/File:Lyon_Fourvi%C3%A8re.jpg"],
    ["la page du fichier, nom non encodé et espaces", "  https://commons.wikimedia.org/wiki/File:Lyon Fourvière.jpg?uselang=fr "],
    ["la version mobile", "https://commons.m.wikimedia.org/wiki/File:Lyon_Fourvière.jpg"],
    ["l'adresse de l'image", "https://commons.wikimedia.org/wiki/Special:FilePath/Lyon_Fourvi%C3%A8re.jpg"],
    ["l'ancienne adresse de page", "https://commons.wikimedia.org/w/index.php?title=File:Lyon_Fourvière.jpg&uselang=fr"],
    ["la visionneuse de Commons", "https://commons.wikimedia.org/wiki/Category:Lyon#/media/File:Lyon_Fourvière.jpg"],
    ["le fichier original", "https://upload.wikimedia.org/wikipedia/commons/a/ab/Lyon_Fourvi%C3%A8re.jpg"],
    ["une miniature", "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Lyon_Fourvi%C3%A8re.jpg/800px-Lyon_Fourvi%C3%A8re.jpg"],
    ["la visionneuse de Wikipédia", "https://fr.wikipedia.org/wiki/Lyon#/media/Fichier:Lyon_Fourvière.jpg"],
    ["la page de fichier de Wikipédia", "https://fr.wikipedia.org/wiki/Fichier:Lyon_Fourvière.jpg"],
  ])("reconnaît %s", (_, link) => {
    expect(commonsFile(link)).toEqual(FOURVIERE)
  })

  it("encode les caractères qui couperaient l'adresse", () => {
    expect(commonsFile("https://commons.wikimedia.org/wiki/File:Quoi%3F_(2020).png")?.url).toBe(
      "https://commons.wikimedia.org/wiki/Special:FilePath/Quoi%3F_(2020).png",
    )
  })

  it.each([
    ["un texte", "campus de Lyon"],
    ["un autre site", "https://example.com/wiki/File:Lyon.jpg"],
    ["un document qui n'est pas une image", "https://commons.wikimedia.org/wiki/File:Rapport.pdf"],
    ["une page qui n'est pas un fichier", "https://commons.wikimedia.org/wiki/Category:Lyon"],
    ["une page de Wikipédia sans fichier", "https://fr.wikipedia.org/wiki/Lyon"],
    ["une ancienne adresse sans titre", "https://commons.wikimedia.org/w/index.php?search=Lyon"],
    ["une image d'un autre wiki", "https://upload.wikimedia.org/wikipedia/fr/a/ab/Lyon.jpg"],
    ["un encodage illisible", "https://commons.wikimedia.org/wiki/File:%E0%A4%A.jpg"],
  ])("refuse %s", (_, link) => {
    expect(commonsFile(link)).toBeNull()
  })
})

describe("fetchCommonsMetadata", () => {
  const file = commonsFile(FOURVIERE.credit)!

  it("lit l'auteur (texte seul) et la licence du fichier", async () => {
    const api = mockApi({
      "GET /w/api.php": {
        query: {
          pages: [
            {
              imageinfo: [
                {
                  extmetadata: {
                    Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:Ana">Ana</a>,\n <span>Léo</span>' },
                    LicenseShortName: { value: "CC BY-SA 4.0" },
                  },
                },
              ],
            },
          ],
        },
      },
    })
    await expect(fetchCommonsMetadata(file)).resolves.toEqual({ author: "Ana, Léo", license: "CC BY-SA 4.0" })
    const url = new URL(String(api.fetch.mock.calls[0][0]))
    expect(url.origin).toBe("https://commons.wikimedia.org")
    expect(url.searchParams.get("titles")).toBe("File:Lyon_Fourvière.jpg")
    expect(url.searchParams.get("origin")).toBe("*")
  })

  it("rend des champs vides quand Commons ne les donne pas", async () => {
    mockApi({ "GET /w/api.php": { query: { pages: [{ imageinfo: [{ extmetadata: {} }] }] } } })
    await expect(fetchCommonsMetadata(file)).resolves.toEqual({ author: "", license: "" })
  })

  it("rend null pour un fichier absent de Commons", async () => {
    mockApi({ "GET /w/api.php": { query: { pages: [{ missing: true }] } } })
    await expect(fetchCommonsMetadata(file)).resolves.toBeNull()
  })

  it("échoue quand Commons ne répond pas", async () => {
    mockApi({ "GET /w/api.php": httpError(503) })
    await expect(fetchCommonsMetadata(file)).rejects.toThrow("Wikimedia Commons a répondu 503")
    mockApi({ "GET /w/api.php": networkError() })
    await expect(fetchCommonsMetadata(file)).rejects.toThrow()
  })
})
