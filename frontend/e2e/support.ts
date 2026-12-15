import AxeBuilder from "@axe-core/playwright"
import { test as base, expect, type APIRequestContext, type BrowserContext, type Locator, type Page } from "@playwright/test"

/* Plateforme de docker-compose.e2e.yml : adresse et compte administrateur */
export const BASE_URL = "http://localhost:8088"
export const ADMIN = { email: "admin@eccsys.com", password: "e2e-admin-password" }
/* Le mot de passe de cet étudiant est fixé par auth.setup.ts */
export const STUDENT = { email: "student1@eccsys.com", password: "e2e-student-password" }

/* Sessions enregistrées par auth.setup.ts : un test choisit la sienne avec `test.use({ storageState })` */
export const ADMIN_STATE = "e2e/.auth/admin.json"
export const STUDENT_STATE = "e2e/.auth/student.json"

const IMAGE = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="#0f2a43"/></svg>')
const COMMONS_METADATA = {
  query: {
    pages: [{ imageinfo: [{ extmetadata: { Artist: { value: "<a href='/wiki/User:Cayambe'>Cayambe</a>" }, LicenseShortName: { value: "CC BY-SA 4.0" } } }] }],
  },
}

/** Remplace les sites externes (photos, fond de carte, Wikimedia Commons) : les tests ne dépendent pas d'Internet */
export async function isolate(context: BrowserContext) {
  await context.route(
    (url) => url.origin !== BASE_URL,
    (route) => {
      const url = new URL(route.request().url())
      if (url.pathname === "/w/api.php") return route.fulfill({ json: COMMONS_METADATA, headers: { "access-control-allow-origin": "*" } })
      if (route.request().resourceType() === "image") return route.fulfill({ body: IMAGE, contentType: "image/svg+xml" })
      return route.abort()
    },
  )
}

type Fixtures = {
  /** Accès direct à l'API, pour préparer et vérifier les données, quelle que soit la session de la page */
  admin: APIRequestContext
  student: APIRequestContext
}

export const test = base.extend<Fixtures>({
  context: async ({ context }, provide) => {
    await isolate(context)
    await provide(context)
  },
  admin: async ({ playwright }, provide) => {
    const request = await playwright.request.newContext({ baseURL: BASE_URL, storageState: ADMIN_STATE })
    await provide(request)
    await request.dispose()
  },
  student: async ({ playwright }, provide) => {
    const request = await playwright.request.newContext({ baseURL: BASE_URL, storageState: STUDENT_STATE })
    await provide(request)
    await request.dispose()
  },
})
export { expect }

/* ---------- Données ---------- */

/* Les universités créées par les tests portent ce préfixe, pour être retirées par `cleanUp` */
const PREFIX = "Université e2e"
export const testName = (name: string) => `${PREFIX} ${name}`

/** Champs obligatoires d'une université, au format de l'API. Ses conditions d'accès conviennent à tout étudiant. */
export const essentials = (name: string) => ({
  name: testName(name),
  country: "France",
  city: "Lyon",
  latitude: 45.76,
  longitude: 4.83,
  continent: "EUROPE",
  description: "Université créée par les tests de bout en bout.",
  language: "FR",
  placesAvailable: 50,
  minGpa: 1,
  requiredEnglishLevelType: "IELTS",
  requiredEnglishLevelScore: null,
  durationMonths: 5,
  periodStart: "2027-09-01T00:00:00.000Z",
  periodEnd: "2028-01-31T00:00:00.000Z",
})

type University = { id: string; name: string }
type Run = { id: string; nextRound: string | null; publishedAt: string | null }

/** Appelle l'API, et échoue tout de suite si elle refuse */
export async function api<T>(request: APIRequestContext, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, data?: object) {
  const response = await request.fetch(`/api${path}`, { method, data })
  expect(response.ok(), `${method} ${path} : ${response.status()} ${await response.text()}`).toBe(true)
  return (response.status() === 204 ? null : await response.json()) as T
}

export const createUniversity = (request: APIRequestContext, name: string, changes: object = {}) =>
  api<University>(request, "POST", "/universities", { ...essentials(name), ...changes })

/** Lance une simulation et tous ses tours, puis la publie si demandé */
export async function completeRun(request: APIRequestContext, { publish = false } = {}) {
  const [configuration] = await api<{ id: string }[]>(request, "GET", "/rules")
  let run = await api<Run>(request, "POST", "/assignment-runs", { algorithm: "GALE_SHAPLEY", configurationId: configuration.id, seed: 42 })
  while (run.nextRound) run = await api<Run>(request, "POST", `/assignment-runs/${run.id}/rounds`)
  if (publish) await api(request, "POST", `/assignment-runs/${run.id}/publication`)
  return run
}

/** Retire les simulations et les universités laissées par un autre test : chaque test part du même état */
export async function cleanUp(request: APIRequestContext) {
  for (const run of await api<Run[]>(request, "GET", "/assignment-runs")) {
    if (run.publishedAt) await api(request, "DELETE", `/assignment-runs/${run.id}/publication`)
    await api(request, "DELETE", `/assignment-runs/${run.id}`)
  }
  for (const { id, name } of await api<University[]>(request, "GET", "/universities"))
    if (name.startsWith(PREFIX)) await api(request, "DELETE", `/universities/${id}`)
}

/** Vœux de l'étudiant connecté, du premier au cinquième */
export const saveWishes = (request: APIRequestContext, universityIds: string[]) =>
  api(request, "PUT", "/me/wishes", { wishes: universityIds.map((universityId, index) => ({ universityId, rank: index + 1 })) })

/* ---------- Pages ---------- */

/** Répond à la prochaine boîte de confirmation du navigateur, et renvoie son texte */
export function answerDialog(page: Page, answer: "accept" | "dismiss") {
  return new Promise<string>((resolve) =>
    page.once("dialog", async (dialog) => {
      resolve(dialog.message())
      await dialog[answer]()
    }),
  )
}

/** Champ d'un formulaire, par son libellé ; celui des champs obligatoires se termine par un astérisque */
export const field = (parent: Page | Locator, label: string) =>
  parent.getByLabel(new RegExp(`^${label.replace(/[()]/g, "\\$&")}( \\*)?$`))

/** Message d'erreur de la page. Next.js a sa propre zone `alert`, hors du contenu principal, pour annoncer les changements de page. */
export const alertIn = (page: Page) => page.getByRole("main").getByRole("alert")

/** Aucun défaut WCAG 2.2 AA détecté par axe sur la page affichée */
export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()
  expect(violations.map(({ id, nodes }) => `${id} : ${nodes.map(({ target }) => target.join(" ")).join(", ")}`)).toEqual([])
}
