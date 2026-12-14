import type { AlgorithmName, BonusOperator, RoundKind, Scenario, TieBreakDirection } from "@/lib/admin-types"

export const SCENARIO_LABELS: Record<Scenario, { label: string; description: string }> = {
  BASELINE: { label: "Référence", description: "Cohorte standard, sans tension particulière." },
  OVERSUBSCRIBED: {
    label: "Destinations surdemandées",
    description: "Les vœux se concentrent sur quelques destinations très demandées.",
  },
  LOW_ENGLISH: { label: "Cohorte faible en anglais", description: "Scores d’anglais plus bas que la référence." },
  LOW_GPA: { label: "Cohorte faible académiquement", description: "GPA plus bas que la référence." },
}

export const ALGORITHM_LABELS: Record<AlgorithmName, string> = {
  GALE_SHAPLEY: "Gale-Shapley (mariage stable)",
  BOSTON: "Boston (acceptation immédiate)",
}

/* Le back-end décrit les algorithmes en anglais : descriptions traduites ici */
export const ALGORITHM_DESCRIPTIONS: Record<AlgorithmName, string> = {
  GALE_SHAPLEY:
    "Acceptation différée : chaque étudiant postule dans l’ordre de ses vœux, chaque université garde provisoirement ses meilleurs candidats. Le résultat est stable (aucune paire bloquante).",
  BOSTON:
    "Acceptation immédiate : à l’étape k, chaque université remplit définitivement ses places avec les meilleurs étudiants qui l’ont classée en k-ième vœu. Favorise les premiers vœux, mais peut laisser des paires bloquantes.",
}

export const ROUND_KIND_LABELS: Record<RoundKind, string> = {
  INITIAL_WISHES: "Vœux des étudiants",
  NEW_WISHES: "Nouveaux vœux",
  REMAINING_SEATS: "Répartition sur les places restantes",
  ELIMINATED_STUDENTS: "Placement des étudiants écartés par un seuil",
}

export const ROUND_KIND_DESCRIPTIONS: Record<RoundKind, string> = {
  INITIAL_WISHES: "L’algorithme choisi affecte les étudiants selon les vœux qu’ils ont classés.",
  NEW_WISHES:
    "Pour chaque étudiant encore sans place, la plateforme tire au sort jusqu’à 5 nouveaux vœux parmi les universités qui ont encore des places, dont il remplit les conditions d’accès et qu’il n’a pas déjà demandées. Les universités les plus demandées au tour 1 ont plus de chances d’être tirées, et la même graine donne toujours le même tirage. L’algorithme choisi affecte ensuite les étudiants selon ces vœux.",
  REMAINING_SEATS:
    "Les étudiants qui n’ont plus aucun vœu possible reçoivent, du meilleur score au plus faible, la place libre dont les conditions d’accès sont les plus proches de leur profil : le moins de conditions non remplies, puis le plus petit écart de GPA, puis le plus petit écart de niveau d’anglais.",
  ELIMINATED_STUDENTS:
    "Tout à la fin, les étudiants écartés par un seuil éliminatoire, qui ne pouvaient obtenir aucun vœu, reçoivent du meilleur score au plus faible une place restée libre : dans l’université dont ils remplissent le plus de conditions d’accès, puis avec le plus petit écart de GPA, puis de niveau d’anglais.",
}

/** « tour 1, vœu n° 2 » ou « tour 3, places restantes » */
export const obtainedLabel = (round: number, rank: number | null) =>
  rank === null ? `tour ${round}, places restantes` : `tour ${round}, vœu n° ${rank}`

export const OPERATOR_LABELS: Record<BonusOperator, string> = {
  GTE: "supérieur ou égal à",
  LTE: "inférieur ou égal à",
}

export const DIRECTION_LABELS: Record<TieBreakDirection, string> = {
  DESC: "la valeur la plus haute l’emporte",
  ASC: "la valeur la plus basse l’emporte",
}

export const DATA_TYPE_LABELS = {
  FLOAT: "Nombre décimal",
  INTEGER: "Nombre entier",
  BOOLEAN: "Oui / non",
} as const

const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 })
const percent = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 })
const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" })

export const formatNumber = (value: number) => decimal.format(value)
/** 40.9 → « 40,9 % » (le back-end renvoie déjà des pourcentages) */
export const formatPercent = (value: number) => `${percent.format(value)} %`
export const formatDateTime = (value: string) => dateTime.format(new Date(value))
/** Écart signé : « +3 », « −1,5 », « 0 » */
export const formatDelta = (value: number) =>
  value > 0 ? `+${decimal.format(value)}` : value < 0 ? `−${decimal.format(-value)}` : "0"
