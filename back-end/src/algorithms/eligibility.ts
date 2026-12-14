import { EnglishScoreType } from '../generated/prisma/enums.js'
import { meetsEnglishRequirement, type EnglishScore } from './english.js'
import type {
  MatchingInput,
  SnapshotStudent,
  SnapshotUniversity,
  RankedStudent,
  WishReason,
} from './types.js'

type NativeCriteria = MatchingInput['nativeCriteria']

export function numericValue(student: SnapshotStudent, criterionId: string | null) {
  const value = criterionId ? student.values[criterionId] : undefined
  return typeof value === 'number' ? value : null
}

export function englishScoresOf(student: SnapshotStudent, native: NativeCriteria) {
  const scores: EnglishScore[] = []
  const ielts = numericValue(student, native.ielts)
  const toeic = numericValue(student, native.toeic)
  if (ielts !== null) {
    scores.push({ type: EnglishScoreType.IELTS, score: ielts })
  }
  if (toeic !== null) {
    scores.push({ type: EnglishScoreType.TOEIC, score: toeic })
  }
  return scores
}

export function ineligibilityReasons(
  student: SnapshotStudent,
  university: SnapshotUniversity,
  native: NativeCriteria,
  ranked: RankedStudent
) {
  const reasons: WishReason[] = []
  if (ranked.eliminated) {
    reasons.push('RULE_THRESHOLD_NOT_MET')
  }
  const gpa = numericValue(student, native.gpa)
  if (gpa === null || gpa < university.minGpa) {
    reasons.push('GPA_BELOW_MINIMUM')
  }
  const requirement = { type: university.englishType, score: university.englishScore }
  if (!meetsEnglishRequirement(englishScoresOf(student, native), requirement)) {
    reasons.push('ENGLISH_BELOW_MINIMUM')
  }
  return reasons
}

export function buildEligibility(input: MatchingInput, ranking: Map<string, RankedStudent>) {
  const universities = new Map(input.universities.map((university) => [university.id, university]))
  const reasonsByStudent = new Map<string, Map<string, WishReason[]>>()

  for (const student of input.students) {
    const ranked = ranking.get(student.id)
    const reasonsByUniversity = new Map<string, WishReason[]>()
    for (const universityId of student.wishes) {
      const university = universities.get(universityId)
      if (university && ranked) {
        reasonsByUniversity.set(
          universityId,
          ineligibilityReasons(student, university, input.nativeCriteria, ranked)
        )
      }
    }
    reasonsByStudent.set(student.id, reasonsByUniversity)
  }

  return {
    reasonsFor: (studentId: string, universityId: string) =>
      reasonsByStudent.get(studentId)?.get(universityId) ?? null,
    isEligible: (studentId: string, universityId: string) =>
      reasonsByStudent.get(studentId)?.get(universityId)?.length === 0,
  }
}
