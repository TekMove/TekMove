import {
  ADMIN_STATE,
  alertIn,
  answerDialog,
  api,
  cleanUp,
  createUniversity,
  expect,
  expectAccessible,
  isolate,
  saveWishes,
  STUDENT_STATE,
  test,
  testName,
} from "./support"

/*
 * Affectation, de l'université ajoutée par l'administration au résultat lu par l'étudiant :
 * les tours se lancent un par un, et la publication attend le dernier.
 */

test.use({ storageState: ADMIN_STATE })
test.beforeEach(({ admin }) => cleanUp(admin))

const STUDENT_COUNT = 300

for (const algorithm of ["Gale-Shapley", "Boston"]) {
  test(`${algorithm} : un étudiant obtient l'université ajoutée, après des tours lancés un par un`, async ({ page, browser, admin, student }) => {
    const name = testName("des vœux")
    const { id } = await createUniversity(admin, "des vœux")
    const others = (await api<{ id: string }[]>(student, "GET", "/universities")).filter((university) => university.id !== id).slice(0, 5)
    await saveWishes(student, others.map((university) => university.id))

    const studentBrowser = await browser.newContext({ storageState: STUDENT_STATE })
    await isolate(studentBrowser)
    const studentPage = await studentBrowser.newPage()

    await test.step("l'étudiant met l'université ajoutée en premier vœu", async () => {
      await studentPage.goto("/etudiant/voeux")
      await studentPage.getByLabel("Vœu n° 1").selectOption({ label: `${name} (Lyon, France)` })
      await studentPage.getByRole("button", { name: "Enregistrer mes vœux" }).click()
      await expect(studentPage.getByText("Vos vœux sont enregistrés.")).toBeVisible()
    })

    const title = page.getByRole("heading", { name: /^Tour \d+ terminé/ })
    const assignedInRound = async () => Number((await title.textContent())?.match(/: (\d+) étudiant/)?.[1])

    await test.step("l'administrateur lance le tour 1 et voit les étudiants affectés", async () => {
      await page.goto("/admin/simulations")
      await page.getByRole("radio", { name: algorithm }).check()
      await page.getByRole("button", { name: "Lancer le tour 1" }).click()
      await expect(title).toHaveText(/^Tour 1 terminé/)
      await expect(page.getByLabel("Tour d’affectation")).toHaveValue("1")
      await expectAccessible(page)
    })

    await test.step("la publication n'est pas proposée tant qu'il reste un tour", async () => {
      await page.getByRole("navigation", { name: "Fil d’Ariane" }).getByRole("link", { name: "Simulations" }).click()
      await expect(page.getByRole("link", { name: /^Continuer \(tour 2\)/ })).toBeVisible()
      await expect(page.getByRole("button", { name: /^Publier/ })).toHaveCount(0)
      await page.getByRole("link", { name: /^Continuer \(tour 2\)/ }).click()
      await expect(title).toHaveText(/^Tour 1 terminé/)
    })

    await test.step("les tours suivants finissent d'affecter tous les étudiants", async () => {
      let total = await assignedInRound()
      const next = page.getByRole("button", { name: /^Lancer le tour \d+$/ })
      for (let round = 2; await next.isVisible(); round += 1) {
        await next.click()
        await expect(title).toHaveText(new RegExp(`^Tour ${round} terminé`))
        await expect(title).toBeFocused()
        total += await assignedInRound()
      }
      expect(total).toBe(STUDENT_COUNT)
      await expect(page.getByText("Il ne reste aucun tour à lancer : tous les étudiants sont affectés.")).toBeVisible()
    })

    await test.step("l'étudiant ne voit rien avant la publication", async () => {
      await studentPage.goto("/etudiant/resultat")
      await expect(studentPage.getByText("Les résultats ne sont pas encore publiés.")).toBeVisible()
    })

    await test.step("l'administrateur publie", async () => {
      await page.goto("/admin/simulations")
      const confirmed = answerDialog(page, "accept")
      await page.getByRole("button", { name: /^Publier/ }).click()
      expect(await confirmed).toContain("Les étudiants verront leur résultat")
      await expect(page.getByText(/Simulation publiée/)).toBeVisible()
      await expect(alertIn(page)).toHaveCount(0)
    })

    await test.step("l'étudiant obtient son premier vœu, et ses vœux sont verrouillés", async () => {
      await studentPage.goto("/etudiant/resultat")
      await expect(studentPage.getByRole("main")).toContainText(name)
      await expect(studentPage.getByRole("main")).toContainText("votre vœu n° 1")
      await expectAccessible(studentPage)
      await studentPage.goto("/etudiant/voeux")
      await expect(studentPage.getByText(/vos vœux ne peuvent plus être modifiés/)).toBeVisible()
    })
    await studentBrowser.close()
  })
}
