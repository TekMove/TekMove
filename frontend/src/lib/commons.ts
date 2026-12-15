/*
 * Photos des universités : sous licence libre et sourcées, de Wikimedia Commons ou d'un autre site
 * (sauf un moteur de recherche ou le site d'une université). Traitement à part pour Commons, dont l'auteur et la licence sont publiés. D'un lien vers un fichier de Commons, on déduit :
 * - l'adresse de l'image (Special:FilePath, qui sert aussi les miniatures avec ?width=) ;
 * - l'adresse de la page du fichier, citée dans le crédit de la photo.
 * Le back-end vérifie que ces deux adresses désignent le même fichier de Commons.
 */

const COMMONS = "https://commons.wikimedia.org"
const FILE_PATH = "/wiki/Special:FilePath/"
// Espace de noms des fichiers selon la langue du wiki (Commons, Wikipédia en français, anglais, etc.)
const FILE_TITLE = /^(?:File|Fichier|Image|Datei|Archivo|Ficheiro|Arquivo|Immagine|Bestand):(.+)$/i
const IMAGE_FILE = /\.(?:jpe?g|png|gif|svg|webp|tiff?)$/i

export type CommonsFile = {
  /** Nom du fichier, espaces remplacées par des tirets bas */
  name: string
  /** Adresse de l'image */
  url: string
  /** Page du fichier sur Commons (auteur, licence) */
  credit: string
}

const decode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

const fileFromTitle = (title: string | null) => (title ? (FILE_TITLE.exec(title)?.[1] ?? null) : null)
/* Visionneuse de Wikipédia et de Commons : …#/media/Fichier:Nom.jpg */
const fileFromViewer = (hash: string) => fileFromTitle(decode(hash.replace(/^#\/media\//, "")))

function fileName(link: string) {
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    return null
  }
  const path = decode(url.pathname) ?? ""
  const host = url.hostname

  if (host === "commons.wikimedia.org" || host === "commons.m.wikimedia.org") {
    if (path.startsWith(FILE_PATH)) return path.slice(FILE_PATH.length)
    if (path === "/w/index.php") return fileFromTitle(url.searchParams.get("title"))
    return fileFromViewer(url.hash) ?? (path.startsWith("/wiki/") ? fileFromTitle(path.slice(6)) : null)
  }
  if (host === "upload.wikimedia.org") {
    // /wikipedia/commons/a/ab/Nom.jpg, ou la miniature /wikipedia/commons/thumb/a/ab/Nom.jpg/800px-Nom.jpg
    return /^\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/.exec(path)?.[1] ?? null
  }
  if (host.endsWith(".wikipedia.org")) {
    return fileFromViewer(url.hash) ?? (path.startsWith("/wiki/") ? fileFromTitle(path.slice(6)) : null)
  }
  return null
}

/** Adresse du site Wikimedia Commons, qu'elle désigne ou non un fichier */
export function isCommonsAddress(link: string) {
  try {
    return /^commons\.(?:m\.)?wikimedia\.org$/.test(new URL(link.trim()).hostname)
  } catch {
    return false
  }
}

/** L'adresse de l'image est celle d'un fichier de Commons, qui sait servir des miniatures */
export const hasThumbnails = (url: string) => url.startsWith(`${COMMONS}${FILE_PATH}`)

/** Fichier image de Commons désigné par un lien (page du fichier, image, visionneuse de Wikipédia…), ou null */
export function commonsFile(link: string): CommonsFile | null {
  const name = fileName(link)?.replaceAll(" ", "_")
  if (!name || name.includes("/") || !IMAGE_FILE.test(name)) return null
  const encoded = encodeURI(name).replace(/[?#]/g, encodeURIComponent)
  return { name, url: `${COMMONS}${FILE_PATH}${encoded}`, credit: `${COMMONS}/wiki/File:${encoded}` }
}

export type CommonsMetadata = { author: string; license: string }

type ExtMetadata = Partial<Record<"Artist" | "LicenseShortName", { value?: string }>>
type ImageInfoResponse = {
  query?: { pages?: { missing?: boolean; invalid?: boolean; imageinfo?: { extmetadata?: ExtMetadata }[] }[] }
}

/* L'auteur est publié en HTML (lien vers sa page) : on n'en garde que le texte */
const textOf = (html = "") =>
  (new DOMParser().parseFromString(html, "text/html").body.textContent ?? "").replace(/\s+/g, " ").trim()

/**
 * Auteur et licence d'un fichier, lus sur Commons (API publique, sans compte).
 * null si le fichier n'existe pas sur Commons ; lève une erreur si Commons ne répond pas.
 */
export async function fetchCommonsMetadata(file: CommonsFile): Promise<CommonsMetadata | null> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    origin: "*",
    prop: "imageinfo",
    iiprop: "extmetadata",
    iiextmetadatafilter: "Artist|LicenseShortName",
    titles: `File:${file.name}`,
  })
  const response = await fetch(`${COMMONS}/w/api.php?${params}`, { headers: { Accept: "application/json" } })
  if (!response.ok) throw new Error(`Wikimedia Commons a répondu ${response.status}`)
  const page = ((await response.json()) as ImageInfoResponse).query?.pages?.[0]
  const metadata = page && !page.missing && !page.invalid ? page.imageinfo?.[0]?.extmetadata : undefined
  if (!metadata) return null
  return { author: textOf(metadata.Artist?.value), license: textOf(metadata.LicenseShortName?.value) }
}
