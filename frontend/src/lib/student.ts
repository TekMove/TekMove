import type { ApiCriterion, ApiWishReason } from "@/lib/types"

/*
 * Libellés de l'espace étudiant. Le back-end nomme les critères en anglais ; les critères
 * natifs sont traduits, ceux ajoutés par l'administration gardent le nom saisi.
 */
const NATIVE_LABELS: Record<string, string> = {
  GPA: "GPA (moyenne sur 4)",
  TOEIC: "Score TOEIC",
  IELTS: "Score IELTS",
}

const NAMED_LABELS: Record<string, string> = {
  "Associative Skill": "Vie associative (sur 5)",
}

export function criterionLabel(criterion: ApiCriterion) {
  return (criterion.nativeKey && NATIVE_LABELS[criterion.nativeKey]) ?? NAMED_LABELS[criterion.name] ?? criterion.name
}

const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 })

export function formatCriterionValue(criterion: ApiCriterion, value: number) {
  if (criterion.dataType === "BOOLEAN") return value ? "Oui" : "Non"
  return decimal.format(value)
}

export function formatScore(score: number) {
  return decimal.format(score)
}

/* Motifs pour lesquels un vœu n'a pas été obtenu (GET /api/me/assignment) */
export const WISH_REASON_LABELS: Record<ApiWishReason, string> = {
  GPA_BELOW_MINIMUM: "Votre GPA est inférieur au minimum demandé par l’université.",
  ENGLISH_BELOW_MINIMUM: "Votre niveau d’anglais est inférieur au minimum demandé par l’université.",
  RULE_THRESHOLD_NOT_MET: "Vous n’atteignez pas un seuil éliminatoire fixé par les règles d’affectation.",
  CAPACITY_REACHED: "Toutes les places ont été attribuées à des candidats au score plus élevé que le vôtre.",
  TIE_BREAK_LOST: "À score égal, la règle de départage a favorisé un autre candidat.",
  FILLED_IN_EARLIER_ROUND: "Les places ont été pourvues par des étudiants qui avaient placé cette université plus haut dans leurs vœux.",
}

export const WISH_OUTCOME_LABELS = {
  OBTAINED: "Obtenu",
  NOT_OBTAINED: "Non obtenu",
  NOT_NEEDED: "Non examiné",
} as const
