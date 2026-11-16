import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { rankStudents, scoreStudent } from './scoring.js'
import type { MatchingInput, SnapshotRule } from './types.js'

const rule = (
  overrides: Partial<SnapshotRule> & Pick<SnapshotRule, 'criterionId'>
): SnapshotRule => ({
  name: overrides.criterionId,
  weight: 1,
  minValue: null,
  maxValue: null,
  minThreshold: null,
  maxThreshold: null,
  isPenalty: false,
  ...overrides,
})

describe('scoreStudent', () => {
  it('normalizes each value between its bounds before applying the weight', () => {
    const rules = [rule({ criterionId: 'gpa', weight: 4, minValue: 0, maxValue: 4 })]
    assert.deepEqual(scoreStudent({ id: 's', values: { gpa: 3 }, wishes: [] }, rules), {
      score: 3,
      eliminated: false,
    })
  })

  it('subtracts penalties and counts booleans as 0 or 1', () => {
    const rules = [
      rule({ criterionId: 'project', weight: 2 }),
      rule({ criterionId: 'absences', weight: 1, minValue: 0, maxValue: 10, isPenalty: true }),
    ]
    const { score } = scoreStudent(
      { id: 's', values: { project: true, absences: 5 }, wishes: [] },
      rules
    )
    assert.equal(score, 1.5)
  })

  it('eliminates a student outside a threshold', () => {
    const rules = [rule({ criterionId: 'gpa', minThreshold: 2.5 })]
    assert.equal(scoreStudent({ id: 's', values: { gpa: 2 }, wishes: [] }, rules).eliminated, true)
    assert.equal(scoreStudent({ id: 's', values: { gpa: 3 }, wishes: [] }, rules).eliminated, false)
  })

  it('ignores missing values for both score and thresholds', () => {
    const rules = [rule({ criterionId: 'ielts', minThreshold: 6, weight: 5 })]
    assert.deepEqual(scoreStudent({ id: 's', values: {}, wishes: [] }, rules), {
      score: 0,
      eliminated: false,
    })
  })
})

describe('rankStudents', () => {
  const input = (scores: Record<string, number>): MatchingInput => ({
    nativeCriteria: { gpa: 'gpa', ielts: null, toeic: null },
    rules: [rule({ criterionId: 'gpa' })],
    students: Object.entries(scores).map(([id, gpa]) => ({ id, values: { gpa }, wishes: [] })),
    universities: [],
  })

  it('orders students by decreasing score', () => {
    const ranking = rankStudents(input({ a: 2, b: 3.5, c: 3 }), 1)
    assert.deepEqual(
      ['a', 'b', 'c'].map((id) => ranking.get(id)?.priority),
      [2, 0, 1]
    )
  })

  it('breaks ties with a draw that depends on the seed only', () => {
    const tied = input({ a: 3, b: 3 })
    const winners = new Set<string>()
    for (let seed = 0; seed < 20; seed += 1) {
      const ranking = rankStudents(tied, seed)
      assert.deepEqual(rankStudents(tied, seed), ranking)
      winners.add(ranking.get('a')?.priority === 0 ? 'a' : 'b')
    }
    assert.equal(winners.size, 2)
  })
})
