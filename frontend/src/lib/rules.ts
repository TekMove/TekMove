import { DIRECTION_LABELS, formatNumber, OPERATOR_LABELS } from "@/lib/admin"
import type { ApiRuleConfiguration, BonusOperator, RuleConfigurationBody, TieBreakDirection } from "@/lib/admin-types"
import { criterionLabel } from "@/lib/student"
import type { ApiCriterion } from "@/lib/types"

/* État du formulaire de règles : des chaînes, pour laisser l'utilisateur taper librement */
export type WeightRow = { criterionId: string; used: boolean; weight: string; min: string; max: string; isPenalty: boolean }
export type BonusRow = { key: string; criterionId: string; operator: BonusOperator; threshold: string; points: string }
export type TieRow = { key: string; criterionId: string; direction: TieBreakDirection }
export type RuleForm = { name: string; description: string; weights: WeightRow[]; bonuses: BonusRow[]; ties: TieRow[] }

let counter = 0
export const rowKey = () => `ligne-${++counter}`

const str = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value).replace(".", ",")

/** Formulaire vide (nouvelle configuration) ou rempli à partir d'une configuration existante */
export function toForm(criteria: ApiCriterion[], source?: ApiRuleConfiguration, copy = false): RuleForm {
  return {
    name: source ? (copy ? `${source.name} (copie)` : source.name) : "",
    description: source?.description ?? "",
    weights: criteria.map((criterion) => {
      const weight = source?.criterionWeights.find((w) => w.criterionId === criterion.id)
      return {
        criterionId: criterion.id,
        used: Boolean(weight),
        weight: weight ? str(weight.weight) : "1",
        min: str(weight?.minThreshold),
        max: str(weight?.maxThreshold),
        isPenalty: weight?.isPenalty ?? false,
      }
    }),
    bonuses: (source?.bonuses ?? []).map((b) => ({
      key: rowKey(),
      criterionId: b.criterionId,
      operator: b.operator,
      threshold: str(b.threshold),
      points: str(b.points),
    })),
    ties: [...(source?.tieBreakers ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((t) => ({ key: rowKey(), criterionId: t.criterionId, direction: t.direction })),
  }
}

const parse = (value: string) => (value.trim() === "" ? null : Number(value.replace(",", ".")))

/**
 * Vérifie le formulaire et le convertit en corps d'API.
 * Les erreurs sont indexées par l'id du champ concerné, pour être reliées à lui.
 */
export function toBody(form: RuleForm): { body?: RuleConfigurationBody; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  if (!form.name.trim()) errors.name = "Donnez un nom à la configuration, par exemple « Mérite académique »."

  const used = form.weights.filter((w) => w.used)
  if (used.length === 0) errors.weights = "Cochez au moins un critère à prendre en compte dans le score."
  for (const w of used) {
    const weight = parse(w.weight)
    if (weight === null || Number.isNaN(weight) || weight < 0 || weight > 999.99)
      errors[`weight-${w.criterionId}`] = "Le poids doit être un nombre entre 0 et 999,99."
    const min = parse(w.min)
    const max = parse(w.max)
    if ((min !== null && Number.isNaN(min)) || (max !== null && Number.isNaN(max)))
      errors[`threshold-${w.criterionId}`] = "Les seuils doivent être des nombres, ou rester vides."
    else if (min !== null && max !== null && min > max)
      errors[`threshold-${w.criterionId}`] = "Le seuil minimal doit être inférieur ou égal au seuil maximal."
  }

  form.bonuses.forEach((b) => {
    const threshold = parse(b.threshold)
    const points = parse(b.points)
    if (!b.criterionId) errors[`bonus-${b.key}`] = "Choisissez le critère du bonus."
    else if (threshold === null || Number.isNaN(threshold)) errors[`bonus-${b.key}`] = "Saisissez le seuil du bonus, par exemple 4."
    else if (points === null || Number.isNaN(points) || points <= 0 || points > 9999.99)
      errors[`bonus-${b.key}`] = "Les points du bonus doivent être un nombre positif, par exemple 0,5."
  })

  const seen = new Set<string>()
  form.ties.forEach((t) => {
    if (!t.criterionId) errors[`tie-${t.key}`] = "Choisissez le critère de départage."
    else if (seen.has(t.criterionId)) errors[`tie-${t.key}`] = "Ce critère est déjà utilisé pour départager : choisissez-en un autre."
    seen.add(t.criterionId)
  })

  if (Object.keys(errors).length > 0) return { errors }
  return {
    errors,
    body: {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      criterionWeights: used.map((w) => ({
        criterionId: w.criterionId,
        weight: parse(w.weight)!,
        minThreshold: parse(w.min),
        maxThreshold: parse(w.max),
        isPenalty: w.isPenalty,
      })),
      bonuses: form.bonuses.map((b) => ({
        criterionId: b.criterionId,
        operator: b.operator,
        threshold: parse(b.threshold)!,
        points: parse(b.points)!,
      })),
      tieBreakers: form.ties.map((t) => ({ criterionId: t.criterionId, direction: t.direction })),
    },
  }
}

/** Résumé lisible d'une configuration, pour la liste */
export function summarize(config: ApiRuleConfiguration, criteria: ApiCriterion[]) {
  const name = (id: string) => {
    const criterion = criteria.find((c) => c.id === id)
    return criterion ? criterionLabel(criterion) : "Critère supprimé"
  }
  return {
    weights: config.criterionWeights.map((w) => {
      const thresholds = [
        w.minThreshold !== null ? `minimum ${formatNumber(w.minThreshold)}` : null,
        w.maxThreshold !== null ? `maximum ${formatNumber(w.maxThreshold)}` : null,
      ].filter(Boolean)
      return `${name(w.criterionId)} : poids ${formatNumber(w.weight)}${w.isPenalty ? " (malus)" : ""}${thresholds.length ? `, seuil ${thresholds.join(" et ")}` : ""}`
    }),
    bonuses: config.bonuses.map(
      (b) => `${name(b.criterionId)} ${OPERATOR_LABELS[b.operator]} ${formatNumber(b.threshold)} : +${formatNumber(b.points)} point${b.points > 1 ? "s" : ""}`,
    ),
    ties: [...config.tieBreakers]
      .sort((a, b) => a.position - b.position)
      .map((t) => `${name(t.criterionId)} (${DIRECTION_LABELS[t.direction]})`),
  }
}
