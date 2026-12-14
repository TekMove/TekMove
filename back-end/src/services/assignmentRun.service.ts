import { runMatching } from '../algorithms/index.js'
import type { MatchingResult, StudentOutcome } from '../algorithms/types.js'
import type { Prisma } from '../generated/prisma/client.js'
import { NativeCriterion } from '../generated/prisma/enums.js'
import { prisma } from '../lib/prisma.js'
import { z } from 'zod'
import {
  matchingInputSchema,
  roundSummarySchema,
  type AssignmentRun,
  type AssignmentRunResults,
  type AssignmentRunResultsQuery,
  type AssignmentRunStatistics,
  type Comparison,
  type ComparisonQuery,
  type CreateAssignmentRunBody,
  type MatchingInput,
  type ReplayResult,
} from '../schemas/assignmentRun.schema.js'
import { BadRequestError, ConflictError, NotFoundError } from '../utils/http-error.js'
import { round } from '../utils/round.js'
import { formatUniversitySummary, universitySummarySelect } from './university.service.js'

const runSelect = {
  id: true,
  algorithm: true,
  configuration: { select: { id: true, name: true, version: true } },
  sourceRunId: true,
  seed: true,
  studentCount: true,
  successfulAssignments: true,
  firstChoicePercentage: true,
  nonAssignedPercentage: true,
  averageRank: true,
  blockingPairCount: true,
  isStable: true,
  rounds: true,
  nextRound: true,
  durationMs: true,
  inputChecksum: true,
  resultChecksum: true,
  startedAt: true,
  completedAt: true,
  publishedAt: true,
} satisfies Prisma.AlgorithmRunSelect

function formatRun(
  run: Prisma.AlgorithmRunGetPayload<{ select: typeof runSelect }>
): AssignmentRun {
  return {
    ...run,
    firstChoicePercentage: Number(run.firstChoicePercentage),
    nonAssignedPercentage: Number(run.nonAssignedPercentage),
    averageRank: run.averageRank === null ? null : Number(run.averageRank),
    rounds: z.array(roundSummarySchema).parse(run.rounds),
  }
}

async function loadSnapshot(id: string) {
  const run = await prisma.algorithmRun.findUnique({
    where: { id },
    select: { ...runSelect, inputSnapshot: true },
  })
  if (!run) {
    throw new NotFoundError('Assignment run not found')
  }
  const { inputSnapshot, ...fields } = run
  return { run: formatRun(fields), input: matchingInputSchema.parse(inputSnapshot) }
}

async function rulesOf(
  configurationId: string
): Promise<Pick<MatchingInput, 'rules' | 'bonuses' | 'tieBreakers'>> {
  const criterion = {
    select: { id: true, name: true, enabled: true, minValue: true, maxValue: true },
  } as const
  const configuration = await prisma.ruleConfiguration.findUnique({
    where: { id: configurationId },
    select: {
      criterionWeights: {
        orderBy: { criterionId: 'asc' },
        select: {
          weight: true,
          minThreshold: true,
          maxThreshold: true,
          isPenalty: true,
          criterion,
        },
      },
      bonuses: {
        orderBy: [{ criterionId: 'asc' }, { id: 'asc' }],
        select: { operator: true, threshold: true, points: true, criterion },
      },
      tieBreakers: {
        orderBy: { position: 'asc' },
        select: { direction: true, criterion },
      },
    },
  })
  if (!configuration) {
    throw new NotFoundError('Rule configuration not found')
  }

  const rules = configuration.criterionWeights
    .filter((weight) => weight.criterion.enabled)
    .map(
      ({ weight, minThreshold, maxThreshold, isPenalty, criterion: { id, name, ...bounds } }) => ({
        criterionId: id,
        name,
        weight: Number(weight),
        minValue: bounds.minValue,
        maxValue: bounds.maxValue,
        minThreshold: minThreshold === null ? null : Number(minThreshold),
        maxThreshold: maxThreshold === null ? null : Number(maxThreshold),
        isPenalty,
      })
    )
  if (rules.length === 0) {
    throw new BadRequestError('The rule configuration has no enabled criterion')
  }

  return {
    rules,
    bonuses: configuration.bonuses
      .filter((bonus) => bonus.criterion.enabled)
      .map(({ operator, threshold, points, criterion: { id, name } }) => ({
        criterionId: id,
        name,
        operator,
        threshold: Number(threshold),
        points: Number(points),
      })),
    tieBreakers: configuration.tieBreakers
      .filter((tieBreaker) => tieBreaker.criterion.enabled)
      .map(({ direction, criterion: { id, name } }) => ({ criterionId: id, name, direction })),
  }
}

type Population = Pick<MatchingInput, 'nativeCriteria' | 'students' | 'universities'>

async function populationFromDatabase(): Promise<Population> {
  const [natives, profiles, universities] = await Promise.all([
    prisma.criterionDefinition.findMany({
      where: { nativeKey: { not: null } },
      select: { id: true, nativeKey: true },
    }),
    prisma.studentProfile.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        criterionValues: {
          orderBy: { criterionId: 'asc' },
          select: { criterionId: true, value: true },
        },
        wishes: { orderBy: { rank: 'asc' }, select: { universityId: true } },
      },
    }),
    prisma.university.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        placesAvailable: true,
        minGpa: true,
        requiredEnglishLevelType: true,
        requiredEnglishLevelScore: true,
      },
    }),
  ])

  const nativeId = (key: NativeCriterion) =>
    natives.find((criterion) => criterion.nativeKey === key)?.id ?? null

  return {
    nativeCriteria: {
      gpa: nativeId(NativeCriterion.GPA),
      ielts: nativeId(NativeCriterion.IELTS),
      toeic: nativeId(NativeCriterion.TOEIC),
    },
    students: profiles.map(({ id, criterionValues, wishes }) => ({
      id,
      values: Object.fromEntries(
        criterionValues.flatMap(({ criterionId, value }) =>
          typeof value === 'number' || typeof value === 'boolean' ? [[criterionId, value]] : []
        )
      ),
      wishes: wishes.map(({ universityId }) => universityId),
    })),
    universities: universities.map((university) => ({
      id: university.id,
      capacity: university.placesAvailable,
      minGpa: Number(university.minGpa),
      englishType: university.requiredEnglishLevelType,
      englishScore:
        university.requiredEnglishLevelScore === null
          ? null
          : Number(university.requiredEnglishLevelScore),
    })),
  }
}

export async function findAll() {
  const runs = await prisma.algorithmRun.findMany({
    orderBy: { startedAt: 'desc' },
    select: runSelect,
  })
  return runs.map(formatRun)
}

export async function findById(id: string) {
  const run = await prisma.algorithmRun.findUnique({ where: { id }, select: runSelect })
  if (!run) {
    throw new NotFoundError('Assignment run not found')
  }
  return formatRun(run)
}

/** Columns of a run that change each time a round is played. */
function playedColumns({ metrics, rounds, nextRound, resultChecksum, durationMs }: MatchingResult) {
  return {
    ...metrics,
    rounds,
    nextRound,
    resultChecksum,
    durationMs,
    completedAt: nextRound === null ? new Date() : null,
  }
}

/** One row per student; the students and universities deleted since the snapshot are left out. */
async function resultRows(input: MatchingInput, outcomes: StudentOutcome[]) {
  const [existingStudents, existingUniversities] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { id: { in: input.students.map(({ id }) => id) } },
      select: { id: true },
    }),
    prisma.university.findMany({
      where: { id: { in: input.universities.map(({ id }) => id) } },
      select: { id: true },
    }),
  ])
  const studentIds = new Set(existingStudents.map(({ id }) => id))
  const universityIds = new Set(existingUniversities.map(({ id }) => id))

  return outcomes
    .filter(({ studentId }) => studentIds.has(studentId))
    .map(({ studentId, universityId, finalRank, round: assignedRound, score, explanation }) => {
      const known = universityId !== null && universityIds.has(universityId)
      return {
        studentProfileId: studentId,
        universityId: known ? universityId : null,
        finalRank: known ? finalRank : null,
        round: known ? assignedRound : null,
        score,
        explanation,
      }
    })
}

/** Creates a run and plays its first round; `launchNextRound` plays the following ones. */
export async function create({
  algorithm,
  configurationId,
  seed,
  sourceRunId,
}: CreateAssignmentRunBody) {
  const configuration = await rulesOf(configurationId)
  const population: Population = sourceRunId
    ? (await loadSnapshot(sourceRunId)).input
    : await populationFromDatabase()
  const input: MatchingInput = {
    nativeCriteria: population.nativeCriteria,
    ...configuration,
    students: population.students,
    universities: population.universities,
  }
  if (input.students.length === 0) {
    throw new BadRequestError('There is no student to assign')
  }

  const startedAt = new Date()
  const result = runMatching(input, algorithm, seed, 1)
  const rows = await resultRows(input, result.outcomes)

  const run = await prisma.$transaction(
    async (tx) => {
      const created = await tx.algorithmRun.create({
        data: {
          algorithm,
          configurationId,
          sourceRunId: sourceRunId ?? null,
          seed,
          inputSnapshot: input,
          inputChecksum: result.inputChecksum,
          ...playedColumns(result),
          startedAt,
        },
        select: runSelect,
      })
      await tx.assignmentResult.createMany({
        data: rows.map((row) => ({ ...row, algorithmRunId: created.id })),
      })
      return created
    },
    { timeout: 30_000 }
  )

  return formatRun(run)
}

/**
 * Plays the next round of a run. The rounds already played are computed again from the frozen
 * input and the seed: they give the same result, so no student loses the seat they obtained.
 */
export async function launchNextRound(id: string) {
  const { run, input } = await loadSnapshot(id)
  if (run.nextRound === null) {
    throw new ConflictError('This run is complete, it has no round left to launch')
  }

  const result = runMatching(input, run.algorithm, run.seed, run.rounds.length + 1)
  const rows = await resultRows(input, result.outcomes)

  await prisma.$transaction(
    async (tx) => {
      // The result checksum changes with each round: two simultaneous launches play one round.
      const { count } = await tx.algorithmRun.updateMany({
        where: { id, resultChecksum: run.resultChecksum },
        data: playedColumns(result),
      })
      if (count === 0) {
        throw new ConflictError('This run changed in the meantime, reload it')
      }
      await tx.assignmentResult.deleteMany({ where: { algorithmRunId: id } })
      await tx.assignmentResult.createMany({
        data: rows.map((row) => ({ ...row, algorithmRunId: id })),
      })
    },
    { timeout: 30_000 }
  )

  return findById(id)
}

export async function findResults(
  id: string,
  { page, pageSize, status, round: assignedRound, universityId, search }: AssignmentRunResultsQuery
): Promise<AssignmentRunResults> {
  await findById(id)
  const where: Prisma.AssignmentResultWhereInput = {
    algorithmRunId: id,
    AND: [
      status === 'ASSIGNED' ? { universityId: { not: null } } : {},
      status === 'UNASSIGNED' ? { universityId: null } : {},
      assignedRound ? { round: assignedRound } : {},
      universityId ? { universityId } : {},
      search
        ? {
            studentProfile: {
              user: {
                OR: [
                  { name: { contains: search, mode: 'insensitive' } },
                  { email: { contains: search, mode: 'insensitive' } },
                ],
              },
            },
          }
        : {},
    ],
  }

  const [total, rows] = await Promise.all([
    prisma.assignmentResult.count({ where }),
    prisma.assignmentResult.findMany({
      where,
      orderBy: [{ score: 'desc' }, { studentProfileId: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        studentProfileId: true,
        score: true,
        finalRank: true,
        round: true,
        university: { select: universitySummarySelect },
        studentProfile: { select: { user: { select: { name: true, email: true } } } },
      },
    }),
  ])

  return {
    total,
    page,
    pageSize,
    items: rows.map(
      ({ studentProfileId, score, finalRank, round, university, studentProfile }) => ({
        studentProfileId,
        name: studentProfile.user.name,
        email: studentProfile.user.email,
        score,
        finalRank,
        round,
        university: university ? formatUniversitySummary(university) : null,
      })
    ),
  }
}

export async function statistics(id: string): Promise<AssignmentRunStatistics> {
  const { input } = await loadSnapshot(id)
  const [results, universities] = await Promise.all([
    prisma.assignmentResult.findMany({
      where: { algorithmRunId: id },
      select: { universityId: true },
    }),
    prisma.university.findMany({
      where: { id: { in: input.universities.map(({ id: universityId }) => universityId) } },
      select: { id: true, name: true, country: true },
    }),
  ])

  const assignedBy = new Map<string, number>()
  for (const { universityId } of results) {
    if (universityId !== null) {
      assignedBy.set(universityId, (assignedBy.get(universityId) ?? 0) + 1)
    }
  }
  const firstChoiceDemand = new Map<string, number>()
  const totalDemand = new Map<string, number>()
  for (const { wishes } of input.students) {
    wishes.forEach((universityId, index) => {
      totalDemand.set(universityId, (totalDemand.get(universityId) ?? 0) + 1)
      if (index === 0) {
        firstChoiceDemand.set(universityId, (firstChoiceDemand.get(universityId) ?? 0) + 1)
      }
    })
  }

  const names = new Map(universities.map((university) => [university.id, university]))
  const assigned = results.filter(({ universityId }) => universityId !== null).length

  return {
    studentCount: results.length,
    assigned,
    unassigned: results.length - assigned,
    universities: input.universities
      .flatMap(({ id: universityId, capacity }) => {
        const university = names.get(universityId)
        if (!university) {
          return []
        }
        const assignedCount = assignedBy.get(universityId) ?? 0
        const firstChoices = firstChoiceDemand.get(universityId) ?? 0
        return [
          {
            universityId,
            name: university.name,
            country: university.country,
            capacity,
            assigned: assignedCount,
            fillRate: capacity === 0 ? null : round((assignedCount / capacity) * 100, 1),
            firstChoiceDemand: firstChoices,
            totalDemand: totalDemand.get(universityId) ?? 0,
            demandRatio: capacity === 0 ? null : round(firstChoices / capacity, 2),
          },
        ]
      })
      .sort(
        (a, b) => (b.demandRatio ?? -1) - (a.demandRatio ?? -1) || a.name.localeCompare(b.name)
      ),
  }
}

export async function replay(id: string): Promise<ReplayResult> {
  const { run, input } = await loadSnapshot(id)
  const result = runMatching(input, run.algorithm, run.seed, run.rounds.length)
  return {
    identical: result.resultChecksum === run.resultChecksum,
    inputIntact: result.inputChecksum === run.inputChecksum,
    originalChecksum: run.resultChecksum,
    replayChecksum: result.resultChecksum,
    originalDurationMs: run.durationMs,
    durationMs: result.durationMs,
  }
}

function placementsOf(algorithmRunId: string) {
  return prisma.assignmentResult.findMany({
    where: { algorithmRunId },
    select: { studentProfileId: true, universityId: true, finalRank: true, round: true },
  })
}

export async function compare({ left, right, limit }: ComparisonQuery): Promise<Comparison> {
  const [leftRun, rightRun, leftResults, rightResults] = await Promise.all([
    findById(left),
    findById(right),
    placementsOf(left),
    placementsOf(right),
  ])

  const leftBy = new Map(leftResults.map((result) => [result.studentProfileId, result]))
  const rightBy = new Map(rightResults.map((result) => [result.studentProfileId, result]))
  const studentIds = [...new Set([...leftBy.keys(), ...rightBy.keys()])].sort()
  const changed = studentIds.filter(
    (studentId) =>
      (leftBy.get(studentId)?.universityId ?? null) !==
      (rightBy.get(studentId)?.universityId ?? null)
  )
  const shown = changed.slice(0, limit)

  const countBy = (results: typeof leftResults) => {
    const counts = new Map<string, number>()
    for (const { universityId } of results) {
      if (universityId !== null) {
        counts.set(universityId, (counts.get(universityId) ?? 0) + 1)
      }
    }
    return counts
  }
  const leftLoad = countBy(leftResults)
  const rightLoad = countBy(rightResults)
  const universityIds = [...new Set([...leftLoad.keys(), ...rightLoad.keys()])]

  const [universities, students] = await Promise.all([
    prisma.university.findMany({
      where: { id: { in: universityIds } },
      select: { id: true, name: true },
    }),
    prisma.studentProfile.findMany({
      where: { id: { in: shown } },
      select: { id: true, user: { select: { name: true, email: true } } },
    }),
  ])
  const universityNames = new Map(universities.map(({ id, name }) => [id, name]))
  const users = new Map(students.map(({ id, user }) => [id, user]))

  const placement = (result: (typeof leftResults)[number] | undefined) =>
    result && result.universityId !== null
      ? {
          rank: result.finalRank,
          round: result.round ?? 1,
          universityId: result.universityId,
          universityName: universityNames.get(result.universityId) ?? null,
        }
      : null

  return {
    left: leftRun,
    right: rightRun,
    sameInput: leftRun.inputChecksum === rightRun.inputChecksum,
    delta: {
      successfulAssignments: rightRun.successfulAssignments - leftRun.successfulAssignments,
      firstChoicePercentage: round(
        rightRun.firstChoicePercentage - leftRun.firstChoicePercentage,
        3
      ),
      nonAssignedPercentage: round(
        rightRun.nonAssignedPercentage - leftRun.nonAssignedPercentage,
        3
      ),
      averageRank:
        leftRun.averageRank === null || rightRun.averageRank === null
          ? null
          : round(rightRun.averageRank - leftRun.averageRank, 2),
      blockingPairCount: rightRun.blockingPairCount - leftRun.blockingPairCount,
      durationMs: round(rightRun.durationMs - leftRun.durationMs, 3),
    },
    universities: universityIds
      .map((universityId) => {
        const leftAssigned = leftLoad.get(universityId) ?? 0
        const rightAssigned = rightLoad.get(universityId) ?? 0
        return {
          universityId,
          name: universityNames.get(universityId) ?? null,
          leftAssigned,
          rightAssigned,
          delta: rightAssigned - leftAssigned,
        }
      })
      .sort(
        (a, b) =>
          Math.abs(b.delta) - Math.abs(a.delta) || (a.name ?? '').localeCompare(b.name ?? '')
      ),
    changedStudents: {
      total: changed.length,
      items: shown.map((studentProfileId) => ({
        studentProfileId,
        name: users.get(studentProfileId)?.name ?? null,
        email: users.get(studentProfileId)?.email ?? null,
        left: placement(leftBy.get(studentProfileId)),
        right: placement(rightBy.get(studentProfileId)),
      })),
    },
  }
}

/** Publishes a complete run: no student may read a result that a later round would change. */
export async function publish(id: string) {
  const { nextRound } = await findById(id)
  if (nextRound !== null) {
    throw new ConflictError('This run has rounds left, launch them before publishing it')
  }
  const newlyPublished = await prisma.$transaction(async (tx) => {
    const { count } = await tx.algorithmRun.updateMany({
      where: { id, publishedAt: null },
      data: { publishedAt: new Date() },
    })
    if (count === 0) {
      return false
    }
    await tx.algorithmRun.updateMany({
      where: { id: { not: id }, publishedAt: { not: null } },
      data: { publishedAt: null },
    })
    return true
  })
  return { run: await findById(id), newlyPublished }
}

export async function unpublish(id: string) {
  await findById(id)
  const run = await prisma.algorithmRun.update({
    where: { id },
    data: { publishedAt: null },
    select: runSelect,
  })
  return formatRun(run)
}

export async function remove(id: string) {
  const run = await findById(id)
  if (run.publishedAt) {
    throw new ConflictError('A published run cannot be deleted, unpublish it first')
  }
  await prisma.algorithmRun.delete({ where: { id } })
}
