import type { AlgorithmName, BonusOperator, Scenario, TieBreakDirection } from "@/lib/admin-types"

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
    "Acceptation immédiate : au tour k, chaque université remplit définitivement ses places avec les meilleurs étudiants qui l’ont classée en k-ième vœu. Favorise les premiers vœux, mais peut laisser des paires bloquantes.",
}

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
