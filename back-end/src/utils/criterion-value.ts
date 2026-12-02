import { CriterionValueType } from '../generated/prisma/enums.js'

type CriterionBounds = {
  dataType: CriterionValueType
  minValue: number | null
  maxValue: number | null
}

export function criterionValueIssue(
  { dataType, minValue, maxValue }: CriterionBounds,
  value: number | boolean
) {
  if (dataType === CriterionValueType.BOOLEAN) {
    return typeof value === 'boolean' ? null : 'must be a boolean'
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 'must be a number'
  }
  if (dataType === CriterionValueType.INTEGER && !Number.isInteger(value)) {
    return 'must be an integer'
  }
  if (minValue !== null && value < minValue) {
    return `must be at least ${minValue}`
  }
  if (maxValue !== null && value > maxValue) {
    return `must be at most ${maxValue}`
  }
  return null
}
