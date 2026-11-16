import seedrandom from 'seedrandom'
import { round } from '../utils/round.js'
import type { MatchingInput, RankedStudent, SnapshotRule, SnapshotStudent } from './types.js'

function toNumber(value: number | boolean) {
  return typeof value === 'boolean' ? Number(value) : value
}

function normalize(value: number | boolean, { minValue, maxValue }: SnapshotRule) {
  if (typeof value === 'boolean') {
    return Number(value)
  }
  if (minValue === null || maxValue === null || maxValue <= minValue) {
    return value
  }
  return Math.min(Math.max((value - minValue) / (maxValue - minValue), 0), 1)
}

export function scoreStudent(student: SnapshotStudent, rules: SnapshotRule[]) {
  let score = 0
  let eliminated = false

  for (const rule of rules) {
    const value = student.values[rule.criterionId]
    // A missing value neither scores nor eliminates: a student with an IELTS score has no TOEIC value.
    if (value === undefined) {
      continue
    }
    const raw = toNumber(value)
    if (
      (rule.minThreshold !== null && raw < rule.minThreshold) ||
      (rule.maxThreshold !== null && raw > rule.maxThreshold)
    ) {
      eliminated = true
    }
    score += (rule.isPenalty ? -1 : 1) * rule.weight * normalize(value, rule)
  }

  return { score: round(score, 6), eliminated }
}

export function tieBreakDraw(seed: number, studentId: string) {
  return seedrandom(`${seed}:${studentId}`)()
}

export function rankStudents(input: MatchingInput, seed: number): Map<string, RankedStudent> {
  const scored = input.students.map((student) => ({
    id: student.id,
    ...scoreStudent(student, input.rules),
    draw: tieBreakDraw(seed, student.id),
  }))

  scored.sort((a, b) => b.score - a.score || a.draw - b.draw || (a.id < b.id ? -1 : 1))

  return new Map(
    scored.map(({ id, score, eliminated }, priority) => [id, { score, eliminated, priority }])
  )
}
