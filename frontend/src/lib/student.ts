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

/* Tours d'affectation, vus par l'étudiant (GET /api/me/assignment) */
export const ROUND_TITLES = {
  INITIAL_WISHES: "vos vœux",
  NEW_WISHES: "nouveaux vœux",
  REMAINING_SEATS: "répartition sur les places restantes",
  ELIMINATED_STUDENTS: "placement après un seuil éliminatoire",
} as const

export const ROUND_EXPLANATIONS = {
  INITIAL_WISHES: "Vos vœux sont examinés dans l’ordre où vous les avez classés.",
  NEW_WISHES:
    "Sans affectation à l’issue du tour précédent, de nouveaux vœux ont été formulés parmi les universités qui avaient encore des places et dont vous remplissiez les conditions d’accès.",
  REMAINING_SEATS:
    "Aucune université dont vous remplissez les conditions d’accès n’avait encore de place. Les étudiants restants reçoivent, dans l’ordre de leur score, la place libre dont les conditions d’accès sont les plus proches de leur profil.",
  ELIMINATED_STUDENTS:
    "Vous n’atteignez pas un seuil éliminatoire fixé par les règles d’affectation : aucun vœu ne pouvait vous être attribué. Vous passez donc après tous les autres étudiants : une place restée libre vous a été attribuée, dans l’université dont vous remplissez le plus de conditions d’accès.",
} as const

export const WISH_OUTCOME_LABELS = {
  OBTAINED: "Obtenu",
  NOT_OBTAINED: "Non obtenu",
  NOT_NEEDED: "Non examiné",
} as const
