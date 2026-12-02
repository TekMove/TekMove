import type { AlgorithmInput, Matching } from './types.js'

function insertByPriority(list: string[], studentId: string, priorityOf: (id: string) => number) {
  const priority = priorityOf(studentId)
  let low = 0
  let high = list.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (priorityOf(list[middle]) < priority) {
      low = middle + 1
    } else {
      high = middle
    }
  }
  list.splice(low, 0, studentId)
}

export function galeShapley({
  students,
  capacities,
  priorityOf,
  isEligible,
}: AlgorithmInput): Matching {
  const wishesOf = new Map(students.map((student) => [student.id, student.wishes]))
  const nextWish = new Map<string, number>()
  const held = new Map<string, string[]>()
  const free = students.map((student) => student.id).reverse()

  while (free.length > 0) {
    const studentId = free.pop() as string
    const wishes = wishesOf.get(studentId) ?? []
    let index = nextWish.get(studentId) ?? 0

    while (index < wishes.length) {
      const universityId = wishes[index]
      index += 1
      const capacity = capacities.get(universityId) ?? 0
      if (capacity === 0 || !isEligible(studentId, universityId)) {
        continue
      }
      const list = held.get(universityId) ?? []
      held.set(universityId, list)
      if (list.length < capacity) {
        insertByPriority(list, studentId, priorityOf)
        break
      }
      const weakest = list[list.length - 1]
      if (priorityOf(studentId) < priorityOf(weakest)) {
        list.pop()
        insertByPriority(list, studentId, priorityOf)
        free.push(weakest)
        break
      }
    }

    nextWish.set(studentId, index)
  }

  const assignment = new Map<string, string>()
  for (const [universityId, list] of held) {
    for (const studentId of list) {
      assignment.set(studentId, universityId)
    }
  }
  return { assignment, filledAtRank: new Map() }
}
