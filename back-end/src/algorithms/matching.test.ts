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

const GPA_RULE = {
  criterionId: 'gpa',
  name: 'GPA',
  weight: 1,
  minValue: null,
  maxValue: null,
  minThreshold: null,
  maxThreshold: null,
  isPenalty: false,
}

function assertConsistent(input: MatchingInput, result: MatchingResult) {
  const capacities = new Map(input.universities.map(({ id, capacity }) => [id, capacity]))
  const load = new Map<string, number>()
  for (const outcome of result.outcomes) {
    const obtained = outcome.explanation.filter(({ outcome: status }) => status === 'OBTAINED')
    if (outcome.universityId === null) {
      assert.equal(obtained.length, 0)
      assert.equal(outcome.round, null)
      continue
    }
    load.set(outcome.universityId, (load.get(outcome.universityId) ?? 0) + 1)
    assert.equal(obtained.length, 1)
    assert.equal(obtained[0].universityId, outcome.universityId)
    assert.equal(obtained[0].round, outcome.round)
    assert.equal(obtained[0].rank, outcome.finalRank ?? 1)
  }
  for (const [universityId, count] of load) {
    assert.ok(count <= (capacities.get(universityId) ?? 0), `${universityId} is over capacity`)
  }

  const { rounds, metrics } = result
  assert.deepEqual(
    rounds.map(({ round }) => round),
    rounds.map((_, index) => index + 1)
  )
  assert.match(
    rounds.map(({ kind }) => kind).join(' '),
    /^INITIAL_WISHES( NEW_WISHES)*( REMAINING_SEATS)?( ELIMINATED_STUDENTS)?$/
  )
  assert.equal(
    rounds.reduce((sum, { assigned }) => sum + assigned, 0),
    metrics.successfulAssignments
  )
  for (const summary of rounds) {
    const assignedInRound = result.outcomes.filter(({ round }) => round === summary.round)
    assert.equal(summary.assigned, assignedInRound.length)
    assert.ok(summary.assigned <= summary.participants)
    assert.ok(summary.participants <= summary.unassignedBefore)
  }
}

/**
 * Blocking pairs of round 1, counted from their definition and not by the code under test: a student
 * and a university they wished more than their own, whose conditions they meet, with a seat that is
 * free or taken by a student with a lower score. The inputs must not require any English score.
 */
function countBlockingPairs(input: MatchingInput, { outcomes }: MatchingResult) {
  const universities = new Map(input.universities.map((university) => [university.id, university]))
  const outcomeOf = new Map(outcomes.map((outcome) => [outcome.studentId, outcome]))
  let count = 0
  for (const student of input.students) {
    const own = outcomeOf.get(student.id)
    const preferred = student.wishes.slice(0, (own?.finalRank ?? Number.POSITIVE_INFINITY) - 1)
    for (const universityId of preferred) {
      const university = universities.get(universityId)
      if (!university || Number(student.values.gpa) < university.minGpa) {
        continue
      }
      const admitted = outcomes.filter((outcome) => outcome.universityId === universityId)
      if (
        admitted.length < university.capacity ||
        admitted.some(({ score }) => score < (own?.score ?? 0))
      ) {
        count += 1
      }
    }
  }
  return count
}

const withoutEnglish = (input: MatchingInput): MatchingInput => ({
  ...input,
  universities: input.universities.map((university) => ({ ...university, englishScore: null })),
})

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

  it('is stable according to an independent count, which does find the blocking pairs of Boston', () => {
    let bostonPairs = 0
    for (let seed = 1; seed <= 20; seed += 1) {
      const input = withoutEnglish(randomInput(seed))
      const galeShapley = runMatching(input, 'GALE_SHAPLEY', seed, 1)
      assert.equal(countBlockingPairs(input, galeShapley), 0, `instance ${seed}`)
      const boston = runMatching(input, 'BOSTON', seed, 1)
      const pairs = countBlockingPairs(input, boston)
      // Equal scores are separated by a draw, which only the code under test knows
      assert.ok(pairs <= boston.metrics.blockingPairCount, `instance ${seed}`)
      bostonPairs += pairs
    }
    assert.ok(bostonPairs > 0)
  })

  it('never gives a student a worse wish when a university opens more seats', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const input = randomInput(seed)
      const [first, ...others] = input.universities
      const larger = {
        ...input,
        universities: [{ ...first, capacity: first.capacity + 5 }, ...others],
      }
      const before = runMatching(input, 'GALE_SHAPLEY', seed, 1).outcomes
      const after = runMatching(larger, 'GALE_SHAPLEY', seed, 1).outcomes
      const rankOf = (rank: number | null) => rank ?? Number.POSITIVE_INFINITY
      after.forEach(({ studentId, finalRank }, index) => {
        assert.equal(studentId, before[index].studentId)
        assert.ok(rankOf(finalRank) <= rankOf(before[index].finalRank), `instance ${seed}`)
      })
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

describe('successive rounds', () => {
  it('assigns every student when there are more seats than students', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const input = randomInput(seed, 120)
      const seats = input.universities.reduce((sum, { capacity }) => sum + capacity, 0)
      assert.ok(seats >= 120, `instance ${seed} has ${seats} seats`)
      for (const algorithm of ['GALE_SHAPLEY', 'BOSTON'] as const) {
        const result = runMatching(input, algorithm, seed)
        assertConsistent(input, result)
        assert.equal(result.metrics.successfulAssignments, 120, `${algorithm} instance ${seed}`)
        assert.equal(result.metrics.nonAssignedPercentage, 0)
      }
    }
  })

  it('fills every seat when there are fewer seats than students', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const input = randomInput(seed, 400)
      const seats = input.universities.reduce((sum, { capacity }) => sum + capacity, 0)
      const result = runMatching(input, 'GALE_SHAPLEY', seed)
      assertConsistent(input, result)
      assert.equal(result.metrics.successfulAssignments, Math.min(seats, 400))
    }
  })

  it('draws new wishes among eligible universities with free seats not wished yet', () => {
    const input: MatchingInput = {
      nativeCriteria: { gpa: 'gpa', ielts: null, toeic: null },
      rules: [GPA_RULE],
      bonuses: [],
      tieBreakers: [],
      students: [
        { id: 'best', values: { gpa: 3.9 }, wishes: ['A'] },
        { id: 'other', values: { gpa: 3 }, wishes: ['A'] },
      ],
      universities: [
        { id: 'A', capacity: 1, minGpa: 2, englishType: 'IELTS', englishScore: null },
        { id: 'B', capacity: 1, minGpa: 2, englishType: 'IELTS', englishScore: null },
        { id: 'C', capacity: 1, minGpa: 3.5, englishType: 'IELTS', englishScore: null },
        { id: 'D', capacity: 2, minGpa: 2, englishType: 'IELTS', englishScore: null },
      ],
    }

    for (const algorithm of ['GALE_SHAPLEY', 'BOSTON'] as const) {
      const result = runMatching(input, algorithm, 5)
      const other = result.outcomes.find(({ studentId }) => studentId === 'other')
      const newWishes = other?.explanation.filter(({ round }) => round === 2) ?? []

      assert.deepEqual(
        newWishes.map(({ universityId }) => universityId).sort(),
        ['B', 'D'],
        algorithm
      )
      assert.equal(other?.round, 2)
      assert.equal(other?.finalRank, 1)
      assert.equal(newWishes[0].outcome, 'OBTAINED')
      assert.deepEqual(
        result.rounds.map(({ kind, participants, assigned }) => [kind, participants, assigned]),
        [
          ['INITIAL_WISHES', 2, 1],
          ['NEW_WISHES', 1, 1],
        ]
      )
      // Rank metrics describe the students' own wishes: round 1 only.
      assert.equal(result.metrics.successfulAssignments, 2)
      assert.equal(result.metrics.firstChoicePercentage, 50)
      assert.equal(result.metrics.averageRank, 1)
    }
  })

  it('gives the students left the free seat with the closest entry conditions', () => {
    const input: MatchingInput = {
      nativeCriteria: { gpa: 'gpa', ielts: null, toeic: 'toeic' },
      rules: [GPA_RULE],
      bonuses: [],
      tieBreakers: [],
      students: [{ id: 's', values: { gpa: 2.5, toeic: 700 }, wishes: ['selective'] }],
      universities: [
        { id: 'selective', capacity: 3, minGpa: 3.5, englishType: 'TOEIC', englishScore: null },
        { id: 'english', capacity: 3, minGpa: 2.6, englishType: 'TOEIC', englishScore: 900 },
        { id: 'far', capacity: 3, minGpa: 3, englishType: 'TOEIC', englishScore: null },
        { id: 'close', capacity: 3, minGpa: 2.8, englishType: 'TOEIC', englishScore: null },
      ],
    }

    const result = runMatching(input, 'GALE_SHAPLEY', 1)
    const [outcome] = result.outcomes
    assertConsistent(input, result)
    assert.equal(outcome.universityId, 'close')
    assert.equal(outcome.finalRank, null)
    assert.equal(outcome.round, 2)
    assert.deepEqual(outcome.explanation.at(-1), {
      round: 2,
      rank: 1,
      universityId: 'close',
      outcome: 'OBTAINED',
      reasons: ['GPA_BELOW_MINIMUM'],
      cutoffScore: null,
    })
    assert.deepEqual(result.rounds[1], {
      round: 2,
      kind: 'REMAINING_SEATS',
      unassignedBefore: 1,
      participants: 1,
      assigned: 1,
      seatsBefore: 12,
      rankDistribution: [],
      outsideConditions: 1,
    })
  })

  it('places the students eliminated by a rule threshold at the very end, closest first', () => {
    const input: MatchingInput = {
      nativeCriteria: { gpa: 'gpa', ielts: null, toeic: 'toeic' },
      rules: [
        GPA_RULE,
        { ...GPA_RULE, criterionId: 'absences', name: 'Absences', weight: 0, maxThreshold: 10 },
      ],
      bonuses: [],
      tieBreakers: [],
      students: [
        { id: 'kept', values: { gpa: 3.6, toeic: 950, absences: 0 }, wishes: ['A'] },
        { id: 'late', values: { gpa: 2.6, toeic: 700, absences: 0 }, wishes: ['A'] },
        // Better score than `late`, but eliminated by the absences threshold
        { id: 'eliminated', values: { gpa: 3.2, toeic: 700, absences: 20 }, wishes: ['A'] },
      ],
      universities: [
        { id: 'A', capacity: 1, minGpa: 0, englishType: 'TOEIC', englishScore: null },
        { id: 'B', capacity: 1, minGpa: 3.5, englishType: 'TOEIC', englishScore: null },
        { id: 'C', capacity: 1, minGpa: 0, englishType: 'TOEIC', englishScore: 900 },
        { id: 'D', capacity: 1, minGpa: 3.9, englishType: 'TOEIC', englishScore: 900 },
      ],
    }

    const result = runMatching(input, 'GALE_SHAPLEY', 1)
    assertConsistent(input, result)
    const placement = Object.fromEntries(
      result.outcomes.map(({ studentId, universityId, round }) => [
        studentId,
        [universityId, round],
      ])
    )
    // `late` takes C first, although `eliminated` would also have chosen it
    assert.deepEqual(placement, { kept: ['A', 1], late: ['C', 2], eliminated: ['B', 3] })
    assert.equal(result.metrics.nonAssignedPercentage, 0)

    const eliminated = result.outcomes.find(({ studentId }) => studentId === 'eliminated')
    assert.deepEqual(eliminated?.explanation[0].reasons, ['RULE_THRESHOLD_NOT_MET'])
    assert.deepEqual(eliminated?.explanation.at(-1), {
      round: 3,
      rank: 1,
      universityId: 'B',
      outcome: 'OBTAINED',
      reasons: ['GPA_BELOW_MINIMUM'],
      cutoffScore: null,
    })
    assert.deepEqual(
      result.rounds.map(({ kind, participants, assigned, outsideConditions }) => [
        kind,
        participants,
        assigned,
        outsideConditions,
      ]),
      [
        ['INITIAL_WISHES', 3, 1, 0],
        ['REMAINING_SEATS', 1, 1, 1],
        ['ELIMINATED_STUDENTS', 1, 1, 1],
      ]
    )
  })

  it('plays the rounds one by one with the same result as all at once', () => {
    for (const algorithm of ['GALE_SHAPLEY', 'BOSTON'] as const) {
      for (let seed = 0; seed < 20; seed += 1) {
        const input = randomInput(seed)
        const full = runMatching(input, algorithm, seed)
        assert.equal(full.nextRound, null)

        let previous = runMatching(input, algorithm, seed, 1)
        assert.equal(previous.rounds.length, 1)
        while (previous.nextRound !== null) {
          const next = runMatching(input, algorithm, seed, previous.rounds.length + 1)
          // The launch plays the announced round and keeps the seats already obtained
          assert.equal(next.rounds.length, previous.rounds.length + 1)
          assert.equal(next.rounds.at(-1)?.kind, previous.nextRound)
          assert.deepEqual(next.rounds.slice(0, -1), previous.rounds)
          const after = new Map(next.outcomes.map((outcome) => [outcome.studentId, outcome]))
          for (const { studentId, universityId, round } of previous.outcomes) {
            if (universityId !== null) {
              assert.equal(after.get(studentId)?.universityId, universityId)
              assert.equal(after.get(studentId)?.round, round)
            }
          }
          previous = next
        }
        assert.equal(previous.resultChecksum, full.resultChecksum)
        assert.deepEqual(previous.outcomes, full.outcomes)
        assert.deepEqual(previous.rounds, full.rounds)
      }
    }
  })

  it('leaves students unassigned only when no seat is left', () => {
    const input: MatchingInput = {
      nativeCriteria: { gpa: 'gpa', ielts: null, toeic: null },
      rules: [{ ...GPA_RULE, minThreshold: 2.5 }],
      bonuses: [],
      tieBreakers: [],
      students: [
        { id: 'kept', values: { gpa: 3 }, wishes: ['A'] },
        { id: 'eliminated', values: { gpa: 2 }, wishes: ['A'] },
      ],
      universities: [{ id: 'A', capacity: 1, minGpa: 0, englishType: 'IELTS', englishScore: null }],
    }

    const result = runMatching(input, 'GALE_SHAPLEY', 1)
    assertConsistent(input, result)
    const eliminated = result.outcomes.find(({ studentId }) => studentId === 'eliminated')
    assert.equal(eliminated?.universityId, null)
    assert.equal(result.rounds.length, 1)
  })

  it('never assigns a wish for a university missing from the snapshot', () => {
    const input: MatchingInput = {
      nativeCriteria: { gpa: 'gpa', ielts: null, toeic: null },
      rules: [GPA_RULE],
      bonuses: [],
      tieBreakers: [],
      students: [{ id: 'a', values: { gpa: 3 }, wishes: ['deleted', 'A'] }],
      universities: [{ id: 'A', capacity: 1, minGpa: 0, englishType: 'IELTS', englishScore: null }],
    }

    for (const algorithm of ['GALE_SHAPLEY', 'BOSTON'] as const) {
      const { outcomes, metrics } = runMatching(input, algorithm, 1)
      assert.equal(outcomes[0].universityId, 'A')
      assert.equal(outcomes[0].finalRank, 2)
      assert.deepEqual(outcomes[0].explanation[0], {
        round: 1,
        rank: 1,
        universityId: 'deleted',
        outcome: 'NOT_OBTAINED',
        reasons: ['CAPACITY_REACHED'],
        cutoffScore: null,
      })
      assert.equal(metrics.blockingPairCount, 0)
    }
  })

  it('gives empty metrics when there is no student', () => {
    const result = runMatching({ ...randomInput(1), students: [] }, 'BOSTON', 1)
    assert.deepEqual(result.metrics, {
      studentCount: 0,
      successfulAssignments: 0,
      firstChoicePercentage: 0,
      nonAssignedPercentage: 0,
      averageRank: null,
      blockingPairCount: 0,
      isStable: true,
    })
    assert.equal(result.nextRound, null)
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
      assert.deepEqual(first.rounds, second.rounds)
      assert.deepEqual(first.outcomes, second.outcomes)
    }
  })
})
