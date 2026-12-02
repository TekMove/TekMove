import { CriterionValueType, NativeCriterion } from '../generated/prisma/enums.js'

export const NATIVE_CRITERIA = [
  {
    nativeKey: NativeCriterion.GPA,
    name: 'GPA',
    description: 'Grade Point Average',
    dataType: CriterionValueType.FLOAT,
    minValue: 0,
    maxValue: 4,
  },
  {
    nativeKey: NativeCriterion.IELTS,
    name: 'IELTS Score',
    description: 'IELTS English Proficiency Test Score',
    dataType: CriterionValueType.FLOAT,
    minValue: 0,
    maxValue: 9,
  },
  {
    nativeKey: NativeCriterion.TOEIC,
    name: 'TOEIC Score',
    description: 'TOEIC English Proficiency Test Score',
    dataType: CriterionValueType.INTEGER,
    minValue: 10,
    maxValue: 990,
  },
] as const

export const ASSOCIATIVE_SKILL_DEFINITION = {
  name: 'Associative Skill',
  description: 'Extracurricular & Association Involvement Level',
  dataType: CriterionValueType.INTEGER,
  minValue: 0,
  maxValue: 5,
} as const
