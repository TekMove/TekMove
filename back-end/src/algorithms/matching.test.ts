import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import seedrandom from 'seedrandom'
import { runMatching } from './index.js'
import type { MatchingInput, MatchingResult } from './types.js'

function randomInput(seed: number, studentCount = 300, universityCount = 25): MatchingInput {
  const rng = seedrandom(`instance-${seed}`)
  const universities = Array.from({ length: universityCount }, (_, index) => {
    const englishType = rng() < 0.5 ? ('TOEIC' as const) : ('IELTS' as const)
    const toeicScore = 600 + Math.floor(rng() * 7) * 50
    const ieltsScore = 5 + Math.floor(rng() * 6) * 0.5
    return {
      id: `u${index}`,
      capacity: 1 + Math.floor(rng() * 15),
      minGpa: 2 + Math.round(rng() * 15) / 10,
      englishType,
      englishScore: rng() < 0.2 ? null : englishType === 'TOEIC' ? toeicScore : ieltsScore,
    }
  })

  const students = Array.from({ length: studentCount }, (_, index) => {
    const pool = [...universities]
    const wishes = Array.from(
      { length: 5 },
      () => pool.splice(Math.floor(rng() * pool.length), 1)[0].id
    )
    const values: Record<string, number> = {
      gpa: Math.round((2 + rng() * 2) * 100) / 100,
      associative: Math.floor(rng() * 6),
    }
    if (rng() < 0.75) {
      values.toeic = 550 + Math.floor(rng() * 89) * 5
    } else {
      values.ielts = 4.5 + Math.floor(rng() * 10) * 0.5
    }
    return { id: `s${String(index).padStart(4, '0')}`, values, wishes }
  })

  return {
    nativeCriteria: { gpa: 'gpa', ielts: 'ielts', toeic: 'toeic' },
    rules: [
      {
        criterionId: 'gpa',
        name: 'GPA',
        weight: 5,
        minValue: 0,
        maxValue: 4,
        minThreshold: null,
        maxThreshold: null,
        isPenalty: false,
      },
      {
        criterionId: 'toeic',
        name: 'TOEIC',
        weight: 3,
        minValue: 10,
        maxValue: 990,
        minThreshold: null,
        maxThreshold: null,
        isPenalty: false,
      },
      {
        criterionId: 'ielts',
        name: 'IELTS',
        weight: 3,
        minValue: 0,
        maxValue: 9,
        minThreshold: null,
        maxThreshold: null,
        isPenalty: false,
      },
      {
        criterionId: 'associative',
        name: 'Associative',
        weight: 2,
        minValue: 0,
        maxValue: 5,
        minThreshold: null,
        maxThreshold: null,
        isPenalty: false,
      },
    ],
    bonuses: [],
    tieBreakers: [],
    students,
    universities,
  }
}

function assertConsistent(input: MatchingInput, result: MatchingResult) {
  const capacities = new Map(input.universities.map(({ id, capacity }) => [id, capacity]))
  const load = new Map<string, number>()
  for (const outcome of result.outcomes) {
    if (outcome.universityId === null) {
      continue
    }
    load.set(outcome.universityId, (load.get(outcome.universityId) ?? 0) + 1)
    const obtained = outcome.explanation.find(({ outcome: status }) => status === 'OBTAINED')
    assert.equal(obtained?.universityId, outcome.universityId)
    assert.equal(obtained?.rank, outcome.finalRank)
  }
  for (const [universityId, count] of load) {
    assert.ok(count <= (capacities.get(universityId) ?? 0), `${universityId} is over capacity`)
  }
}

describe('Gale-Shapley', () => {
  it('never leaves a blocking pair', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const input = randomInput(seed)
      const result = runMatching(input, 'GALE_SHAPLEY', seed)
      assert.equal(result.metrics.blockingPairCount, 0, `instance ${seed}`)
      assert.equal(result.metrics.isStable, true)
      assertConsistent(input, result)
    }
  })
})

describe('Boston', () => {
  it('respects capacities and gives at least as many first choices as Gale-Shapley', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const input = randomInput(seed)
      const bostonResult = runMatching(input, 'BOSTON', seed)
      const galeShapleyResult = runMatching(input, 'GALE_SHAPLEY', seed)
      assertConsistent(input, bostonResult)
      assert.ok(
        bostonResult.metrics.firstChoicePercentage >=
          galeShapleyResult.metrics.firstChoicePercentage
      )
    }
  })

  it('can leave a blocking pair that Gale-Shapley avoids', () => {
    const input: MatchingInput = {
      nativeCriteria: { gpa: 'gpa', ielts: null, toeic: null },
      rules: [
        {
          criterionId: 'gpa',
          name: 'GPA',
          weight: 1,
          minValue: null,
          maxValue: null,
          minThreshold: null,
          maxThreshold: null,
          isPenalty: false,
        },
      ],
      bonuses: [],
      tieBreakers: [],
      students: [
        { id: 'high', values: { gpa: 3.9 }, wishes: ['A', 'B'] },
        { id: 'mid', values: { gpa: 3.5 }, wishes: ['A', 'B'] },
        { id: 'low', values: { gpa: 3 }, wishes: ['B', 'A'] },
      ],
      universities: [
        { id: 'A', capacity: 1, minGpa: 2, englishType: 'IELTS', englishScore: null },
        { id: 'B', capacity: 1, minGpa: 2, englishType: 'IELTS', englishScore: null },
      ],
    }

    const bostonResult = runMatching(input, 'BOSTON', 1)
    const placement = (result: MatchingResult) =>
      Object.fromEntries(
        result.outcomes.map(({ studentId, universityId }) => [studentId, universityId])
      )

    assert.deepEqual(placement(bostonResult), { high: 'A', mid: null, low: 'B' })
    assert.equal(bostonResult.metrics.blockingPairCount, 1)
    const mid = bostonResult.outcomes.find(({ studentId }) => studentId === 'mid')
    assert.deepEqual(
      mid?.explanation.map(({ reasons }) => reasons),
      [['CAPACITY_REACHED'], ['FILLED_IN_EARLIER_ROUND']]
    )

    const galeShapleyResult = runMatching(input, 'GALE_SHAPLEY', 1)
    assert.deepEqual(placement(galeShapleyResult), { high: 'A', mid: 'B', low: null })
    assert.equal(galeShapleyResult.metrics.blockingPairCount, 0)
  })
})

describe('explanations', () => {
  it('explains ineligibility and marks wishes after the obtained one as not needed', () => {
    const input: MatchingInput = {
      nativeCriteria: { gpa: 'gpa', ielts: 'ielts', toeic: 'toeic' },
      rules: [
        {
          criterionId: 'gpa',
          name: 'GPA',
          weight: 1,
          minValue: null,
          maxValue: null,
          minThreshold: null,
          maxThreshold: null,
          isPenalty: false,
        },
      ],
      bonuses: [],
      tieBreakers: [],
      students: [
        { id: 's', values: { gpa: 3, toeic: 700 }, wishes: ['strict', 'english', 'open', 'other'] },
      ],
      universities: [
        { id: 'strict', capacity: 5, minGpa: 3.5, englishType: 'TOEIC', englishScore: null },
        { id: 'english', capacity: 5, minGpa: 2, englishType: 'IELTS', englishScore: 6.5 },
        { id: 'open', capacity: 5, minGpa: 2, englishType: 'IELTS', englishScore: 4.5 },
        { id: 'other', capacity: 5, minGpa: 2, englishType: 'TOEIC', englishScore: null },
      ],
    }

    const [outcome] = runMatching(input, 'GALE_SHAPLEY', 1).outcomes
    assert.equal(outcome.universityId, 'open')
    assert.equal(outcome.finalRank, 3)
    assert.deepEqual(
      outcome.explanation.map(({ outcome: status, reasons }) => [status, reasons]),
      [
        ['NOT_OBTAINED', ['GPA_BELOW_MINIMUM']],
        ['NOT_OBTAINED', ['ENGLISH_BELOW_MINIMUM']],
        ['OBTAINED', []],
        ['NOT_NEEDED', []],
      ]
    )
  })

  it('reports a lost tie-break when the last admitted student has the same score', () => {
    const input: MatchingInput = {
      nativeCriteria: { gpa: 'gpa', ielts: null, toeic: null },
      rules: [
        {
          criterionId: 'gpa',
          name: 'GPA',
          weight: 1,
          minValue: null,
          maxValue: null,
          minThreshold: null,
          maxThreshold: null,
          isPenalty: false,
        },
      ],
      bonuses: [],
      tieBreakers: [],
      students: [
        { id: 'a', values: { gpa: 3 }, wishes: ['A'] },
        { id: 'b', values: { gpa: 3 }, wishes: ['A'] },
      ],
      universities: [{ id: 'A', capacity: 1, minGpa: 2, englishType: 'IELTS', englishScore: null }],
    }

    const loser = runMatching(input, 'GALE_SHAPLEY', 3).outcomes.find(
      ({ universityId }) => universityId === null
    )
    assert.deepEqual(loser?.explanation[0].reasons, ['TIE_BREAK_LOST'])
    assert.equal(loser?.explanation[0].cutoffScore, 3)
  })
})

describe('reproducibility', () => {
  it('produces the same checksums for the same input and seed', () => {
    const input = randomInput(7)
    for (const algorithm of ['GALE_SHAPLEY', 'BOSTON'] as const) {
      const first = runMatching(input, algorithm, 42)
      const second = runMatching(structuredClone(input), algorithm, 42)
      assert.equal(first.resultChecksum, second.resultChecksum)
      assert.equal(first.inputChecksum, second.inputChecksum)
      assert.deepEqual(first.metrics, second.metrics)
    }
  })
})
