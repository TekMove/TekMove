import { ADMIN, ADMIN_STATE, api, expect, field, STUDENT, STUDENT_STATE, test as setup } from "./support"

/* Connecte l'administrateur et un étudiant par le formulaire, puis garde leur session pour les autres tests */

setup("l'administrateur se connecte", async ({ page }) => {
  await page.goto("/login")
  await field(page, "Adresse e-mail").fill(ADMIN.email)
  await field(page, "Mot de passe").fill(ADMIN.password)
  await page.getByRole("button", { name: "Se connecter" }).click()
  await expect(page).toHaveURL("/admin")

  const users = await api<{ id: string; email: string }[]>(page.request, "GET", "/users")
  const student = users.find(({ email }) => email === STUDENT.email)
  await api(page.request, "PATCH", `/users/${student?.id}`, { password: STUDENT.password })
  await page.context().storageState({ path: ADMIN_STATE })
})

setup("un étudiant se connecte", async ({ page }) => {
  await page.goto("/login")
  await field(page, "Adresse e-mail").fill(STUDENT.email)
  await field(page, "Mot de passe").fill(STUDENT.password)
  await page.getByRole("button", { name: "Se connecter" }).click()
  await expect(page).toHaveURL("/etudiant")
  await page.context().storageState({ path: STUDENT_STATE })
})
