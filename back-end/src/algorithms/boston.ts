import type { AlgorithmInput, Matching } from './types.js'

export function boston({ students, capacities, priorityOf, isEligible }: AlgorithmInput): Matching {
  const remaining = new Map(capacities)
  const assignment = new Map<string, string>()
  const filledAtRank = new Map<string, number>()
  const rounds = students.reduce((max, student) => Math.max(max, student.wishes.length), 0)

  for (let rank = 1; rank <= rounds; rank += 1) {
    const applicants = new Map<string, string[]>()
    for (const student of students) {
      const universityId = student.wishes[rank - 1]
      if (
        assignment.has(student.id) ||
        universityId === undefined ||
        !isEligible(student.id, universityId)
      ) {
        continue
      }
      const list = applicants.get(universityId) ?? []
      list.push(student.id)
      applicants.set(universityId, list)
    }

    for (const [universityId, candidates] of applicants) {
      const seats = remaining.get(universityId) ?? 0
      if (seats === 0) {
        continue
      }
      const accepted = candidates.sort((a, b) => priorityOf(a) - priorityOf(b)).slice(0, seats)
      for (const studentId of accepted) {
        assignment.set(studentId, universityId)
      }
      remaining.set(universityId, seats - accepted.length)
      if (seats === accepted.length) {
        filledAtRank.set(universityId, rank)
      }
    }
  }

  return { assignment, filledAtRank }
}
