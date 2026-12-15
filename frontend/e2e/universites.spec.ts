import type { Page } from "@playwright/test"

import {
  ADMIN_STATE,
  alertIn,
  answerDialog,
  api,
  cleanUp,
  completeRun,
  createUniversity,
  essentials,
  expect,
  expectAccessible,
  field,
  isolate,
  saveWishes,
  STUDENT_STATE,
  test,
  testName,
} from "./support"

/*
 * Gestion des universités par l'administration, sans toucher au code : ajout, modification, photos et
 * suppression. Chaque changement est vérifié là où les visiteurs et les étudiants le voient.
 */

test.use({ storageState: ADMIN_STATE })
test.beforeEach(({ admin }) => cleanUp(admin))

const row = (page: Page, name: string) => page.getByRole("row").filter({ has: page.getByRole("rowheader", { name }) })
const search = (page: Page, text: string) => page.getByLabel("Rechercher une université").fill(text)

async function fillEssentials(page: Page, name: string) {
  await field(page, "Nom de l’université").fill(name)
  await field(page, "Ville").fill("Lyon")
  await field(page, "Pays").selectOption("France")
  await field(page, "Latitude du campus").fill("45,76")
  await field(page, "Longitude du campus").fill("4,83")
  await field(page, "Présentation de l’université").fill("Grande université publique, au bord du Rhône.")
  await field(page, "Langue des cours pour les étudiants en échange").selectOption("FR")
  await field(page, "Nombre de places").fill("6")
  await field(page, "GPA minimum").fill("3,2")
  await field(page, "Test d’anglais exigé").selectOption("TOEIC")
  await field(page, "Score TOEIC minimum").fill("785")
  await field(page, "Durée (en mois)").fill("5")
  await field(page, "Début du séjour").fill("2027-09-01")
  await field(page, "Fin du séjour").fill("2028-01-31")
}

test.describe("ajouter", () => {
  test("une université ajoutée apparaît dans l'administration, sur le site public et dans les vœux", async ({ page, browser }) => {
    const name = testName("de Lyon")
    await page.goto("/admin/universites")
    await page.getByRole("link", { name: "Ajouter une université" }).click()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajouter une université")
    await fillEssentials(page, name)
    await expect(field(page, "Continent")).toHaveValue("EUROPE")
    await page.getByRole("button", { name: "Ajouter l’université" }).click()
    await expect(page.getByText("Université ajoutée : elle est visible sur le site.")).toBeVisible()

    await page.getByRole("link", { name: "Retour à la liste" }).click()
    await search(page, name)
    await expect(page.getByText(/^1 université sur 101/)).toBeVisible()
    await expect(row(page, name)).toContainText("Lyon, France")
    await expect(row(page, name)).toContainText("TOEIC 785")

    await row(page, name).getByRole("link", { name: "Voir la fiche" }).click()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)
    await expect(page.getByRole("article").getByText("Grande université publique, au bord du Rhône.")).toBeVisible()

    await page.goto("/destinations")
    await page.getByRole("button", { name: "Liste", exact: true }).click()
    await expect(page.getByRole("link", { name })).toBeVisible()

    const studentBrowser = await browser.newContext({ storageState: STUDENT_STATE })
    await isolate(studentBrowser)
    const wishes = await studentBrowser.newPage()
    await wishes.goto("/etudiant/voeux")
    await wishes.getByLabel("Vœu n° 1").selectOption({ label: `${name} (Lyon, France)` })
    await studentBrowser.close()
  })

  test("un formulaire incomplet n'enregistre rien et mène à chaque champ à corriger", async ({ page }) => {
    await page.goto("/admin/universites/nouvelle")
    await page.getByRole("button", { name: "Ajouter l’université" }).click()

    const summary = alertIn(page)
    await expect(summary).toBeFocused()
    await expectAccessible(page)
    await summary.getByRole("link", { name: "Saisissez le nom de l’université." }).click()
    await expect(field(page, "Nom de l’université")).toBeFocused()

    await page.goto("/admin/universites")
    await expect(page.getByText(/^100 universités sur 100/)).toBeVisible()
  })

  test("deux universités ne peuvent pas porter le même nom", async ({ page, admin }) => {
    await createUniversity(admin, "de Lyon")
    await page.goto("/admin/universites/nouvelle")
    // Même nom, aux majuscules et aux accents près
    await fillEssentials(page, testName("de Lyon").toUpperCase().replaceAll("É", "E"))
    await page.getByRole("button", { name: "Ajouter l’université" }).click()
    await expect(alertIn(page).getByRole("link", { name: /Une université porte déjà ce nom/ })).toBeVisible()
    await expect(field(page, "Nom de l’université")).toHaveAttribute("aria-invalid", "true")
  })
})

test.describe("modifier", () => {
  test("une modification est enregistrée et visible tout de suite sur la fiche publique", async ({ page, admin }) => {
    const before = testName("avant modification")
    const after = testName("après modification")
    await createUniversity(admin, "avant modification")
    await page.goto("/admin/universites")
    await search(page, before)
    await row(page, before).getByRole("link", { name: "Modifier" }).click()

    await expect(field(page, "Nom de l’université")).toHaveValue(before)
    await field(page, "Nom de l’université").fill(after)
    await field(page, "Nombre de places").fill("12")
    await field(page, "GPA minimum").fill("3,4")
    await field(page, "Logement, par mois").fill("500")
    await field(page, "Alimentation, par mois").fill("250")
    await field(page, "Transport, par mois").fill("40")
    await page.getByRole("button", { name: "Enregistrer les modifications" }).click()
    await expect(page.getByText("Modifications enregistrées : elles sont visibles sur le site.")).toBeVisible()

    await page.reload()
    await expect(field(page, "Nom de l’université")).toHaveValue(after)
    await expect(field(page, "Nombre de places")).toHaveValue("12")

    await page.getByRole("link", { name: "Voir la fiche publique" }).click()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(after)
    await expect(page.getByRole("main")).toContainText("3,4")
    await expect(page.getByRole("main")).toContainText(/790\s€/)
    // Le bouton de la fiche ramène l'administrateur au formulaire
    await page.getByRole("link", { name: /Modifier la fiche/ }).click()
    await expect(field(page, "Nom de l’université")).toHaveValue(after)
  })

  test("une photo d'un autre site est acceptée une fois sourcée, et créditée sur la fiche", async ({ page, admin }) => {
    const { id } = await createUniversity(admin, "avec photo")
    await page.goto(`/admin/universites/${id}`)
    const campus = page.getByRole("group", { name: "Photo du campus" })
    await field(campus, "Lien de l’image").fill("https://images.example.org/campus.jpg")
    // L'aperçu apparaît pendant ce clic, quand on quitte le champ : il ne doit pas déplacer le bouton
    await page.getByRole("button", { name: "Enregistrer les modifications" }).click()
    const summary = alertIn(page)
    for (const missing of ["la page où la photo est présentée", "décrivez la photo", "indiquez l’auteur", "indiquez la licence"])
      await expect(summary).toContainText(missing)

    await field(campus, "Page source").fill("https://www.example.org/photos/campus")
    await field(campus, "Texte alternatif").fill("Le bâtiment principal du campus")
    await field(campus, "Auteur").fill("Camille Martin")
    await field(campus, "Licence").fill("CC BY 4.0")
    await page.getByRole("button", { name: "Enregistrer les modifications" }).click()
    await expect(page.getByText("Modifications enregistrées : elles sont visibles sur le site.")).toBeVisible()
    await expectAccessible(page)

    await page.getByRole("link", { name: "Voir la fiche publique" }).first().click()
    await expect(page.getByRole("img", { name: "Le bâtiment principal du campus" })).toBeVisible()
    await expect(page.getByText(/Camille Martin/)).toBeVisible()
    await expect(page.getByRole("link", { name: /example\.org/ })).toHaveAttribute("href", "https://www.example.org/photos/campus")
  })

  test("l'auteur et la licence d'une photo de Wikimedia Commons se remplissent d'un clic", async ({ page, admin }) => {
    const { id } = await createUniversity(admin, "avec photo Commons")
    await page.goto(`/admin/universites/${id}`)
    const campus = page.getByRole("group", { name: "Photo du campus" })
    await field(campus, "Lien de l’image").fill("https://commons.wikimedia.org/wiki/File:Campus_La_Doua.jpg")
    await campus.getByRole("button", { name: /Remplir depuis Wikimedia Commons/ }).click()
    await expect(field(campus, "Auteur")).toHaveValue("Cayambe")
    await expect(field(campus, "Licence")).toHaveValue("CC BY-SA 4.0")
    await field(campus, "Texte alternatif").fill("Le campus de la Doua")
    await page.getByRole("button", { name: "Enregistrer les modifications" }).click()
    await expect(page.getByText("Modifications enregistrées : elles sont visibles sur le site.")).toBeVisible()
  })
})

test.describe("supprimer", () => {
  test("une université supprimée depuis la liste disparaît du site, après confirmation seulement", async ({ page, admin }) => {
    const name = testName("à supprimer")
    await createUniversity(admin, "à supprimer")
    await page.goto("/admin/universites")
    await search(page, name)

    const cancelled = answerDialog(page, "dismiss")
    await row(page, name).getByRole("button", { name: "Supprimer" }).click()
    expect(await cancelled).toContain("Cette action est définitive.")
    await expect(row(page, name)).toBeVisible()

    const confirmed = answerDialog(page, "accept")
    await row(page, name).getByRole("button", { name: "Supprimer" }).click()
    await confirmed
    await expect(page.getByText(`« ${name} » a été supprimée.`)).toBeVisible()
    await expect(page.getByText(/^0 université sur 100/)).toBeVisible()

    await page.goto("/destinations/universite-e2e-a-supprimer")
    await expect(page.getByRole("heading", { level: 1, name })).toHaveCount(0)
    await expect(page.getByText("Page introuvable").first()).toBeVisible()
  })

  test("la confirmation annonce les simulations et les vœux touchés, puis les met à jour", async ({ page, admin, student }) => {
    const name = testName("choisie par un étudiant")
    const { id } = await createUniversity(admin, "choisie par un étudiant")
    const others = (await api<{ id: string }[]>(student, "GET", "/universities")).filter((university) => university.id !== id).slice(0, 4)
    await saveWishes(student, [others[0].id, id, others[1].id, others[2].id, others[3].id])
    await completeRun(admin)

    await page.goto(`/admin/universites/${id}`)
    const confirmed = answerDialog(page, "accept")
    await page.getByRole("button", { name: "Supprimer l’université" }).click()
    const message = await confirmed
    expect(message).toContain("1 simulation non publiée l’utilise : elle sera aussi supprimée.")
    expect(message).toContain("1 étudiant l’a dans ses vœux : ce vœu sera retiré et les vœux suivants remonteront d’un rang.")
    await expect(page).toHaveURL(/\/admin\/universites\?suppression=/)
    await expect(page.getByText(`« ${name} » a été supprimée.`)).toBeVisible()

    expect(await api(admin, "GET", "/assignment-runs")).toEqual([])
    const left = await api<{ wishes: { rank: number; universityId: string }[] }>(student, "GET", "/me/wishes")
    expect(left.wishes.map(({ rank, universityId }) => [rank, universityId])).toEqual(others.map((university, index) => [index + 1, university.id]))
  })

  test("une université de la simulation publiée ne peut pas être supprimée tant que la publication n'est pas retirée", async ({ page, admin }) => {
    const name = testName("publiée")
    await createUniversity(admin, "publiée")
    await completeRun(admin, { publish: true })

    await page.goto("/admin/universites")
    await search(page, name)
    await row(page, name).getByRole("button", { name: "Supprimer" }).click()
    await expect(alertIn(page)).toContainText(`« ${name} » est utilisée par la simulation publiée`)
    await expect(row(page, name)).toBeVisible()

    await page.goto("/admin/simulations")
    await page.getByRole("button", { name: /^Dépublier/ }).click()
    await expect(page.getByText(/Publication retirée/)).toBeVisible()
    await page.goto("/admin/universites")
    await search(page, name)
    const confirmed = answerDialog(page, "accept")
    await row(page, name).getByRole("button", { name: "Supprimer" }).click()
    await confirmed
    await expect(page.getByText(`« ${name} » a été supprimée.`)).toBeVisible()
  })
})

test("la liste des universités respecte les règles d'accessibilité", async ({ page }) => {
  await page.goto("/admin/universites")
  await expect(page.getByText(/^100 universités sur 100/)).toBeVisible()
  await expectAccessible(page)
})

test.describe("accès", () => {
  test.describe("sans compte", () => {
    test.use({ storageState: { cookies: [], origins: [] } })
    test("un visiteur est envoyé vers la connexion, et l'API refuse ses modifications", async ({ page }) => {
      await page.goto("/admin/universites")
      await expect(page).toHaveURL(/\/login\?suite=/)
      const response = await page.request.post("/api/universities", { data: essentials("d'un visiteur") })
      expect(response.status()).toBe(401)
    })
  })

  test.describe("étudiant", () => {
    test.use({ storageState: STUDENT_STATE })
    test("un étudiant ne peut ni ouvrir la page, ni modifier les universités par l'API", async ({ page }) => {
      await page.goto("/admin/universites")
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Accès réservé")
      const [first] = await api<{ id: string }[]>(page.request, "GET", "/universities")
      expect((await page.request.post("/api/universities", { data: essentials("d'un étudiant") })).status()).toBe(403)
      expect((await page.request.patch(`/api/universities/${first.id}`, { data: { placesAvailable: 999 } })).status()).toBe(403)
      expect((await page.request.delete(`/api/universities/${first.id}`)).status()).toBe(403)
    })
  })
})
