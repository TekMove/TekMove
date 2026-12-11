import type { ApiDeletionImpact } from "@/lib/admin-types"
import { apiFetch, ApiError } from "@/lib/api-client"

/*
 * Suppression d'une université par l'administration. Avant de confirmer, on annonce ce qu'elle
 * emporte (GET /universities/:id/deletion-impact) : les simulations non publiées qui l'utilisent
 * et le vœu des étudiants qui l'avaient choisie. Tant que la simulation publiée l'utilise,
 * la suppression est impossible.
 */

const plural = (count: number, singular: string, pluralForm: string) => `${count} ${count > 1 ? pluralForm : singular}`

export const blockedMessage = (name: string) =>
  `« ${name} » est utilisée par la simulation publiée : retirez d’abord la publication (page Simulations), puis supprimez l’université.`

/** Texte de la confirmation : ce qui sera supprimé en même temps que l'université */
export function deletionMessage(name: string, { simulations, students }: ApiDeletionImpact) {
  const lines = [`Supprimer « ${name} » ? Cette action est définitive.`]
  if (simulations > 0)
    lines.push(
      `${plural(simulations, "simulation non publiée l’utilise : elle sera aussi supprimée", "simulations non publiées l’utilisent : elles seront aussi supprimées")}.`,
    )
  if (students > 0)
    lines.push(
      `${plural(students, "étudiant l’a dans ses vœux", "étudiants l’ont dans leurs vœux")} : ce vœu sera retiré et les vœux suivants remonteront d’un rang.`,
    )
  return lines.join("\n\n")
}

export type DeletionOutcome = { status: "deleted" | "cancelled" } | { status: "blocked" | "failed"; message: string }

/** Annonce l'impact, demande confirmation, puis supprime */
export async function deleteUniversity(university: { id: string; name: string }): Promise<DeletionOutcome> {
  try {
    const impact = await apiFetch<ApiDeletionImpact>(`/universities/${university.id}/deletion-impact`)
    if (impact.publishedRun) return { status: "blocked", message: blockedMessage(university.name) }
    if (!window.confirm(deletionMessage(university.name, impact))) return { status: "cancelled" }
    await apiFetch(`/universities/${university.id}`, { method: "DELETE" })
    return { status: "deleted" }
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return { status: "blocked", message: blockedMessage(university.name) }
    return { status: "failed", message: error instanceof ApiError ? error.message : ApiError.frenchMessage(0) }
  }
}
