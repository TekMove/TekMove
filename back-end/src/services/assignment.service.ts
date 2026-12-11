import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { wishExplanationSchema, type MyAssignment } from '../schemas/assignmentResult.schema.js'
import { roundSummarySchema, type RoundKind } from '../schemas/assignmentRun.schema.js'
import { NotFoundError } from '../utils/http-error.js'
import { formatUniversitySummary, universitySummarySelect } from './university.service.js'

// The run's round summaries give the kind of each round. Without them, a wish round still gives
// the rank of the wish obtained, a placement round does not.
function assignmentKind(rounds: unknown, round: number, finalRank: number | null): RoundKind {
  const summary = z
    .array(roundSummarySchema)
    .parse(rounds)
    .find((candidate) => candidate.round === round)
  if (summary) {
    return summary.kind
  }
  if (finalRank === null) {
    return 'REMAINING_SEATS'
  }
  return round === 1 ? 'INITIAL_WISHES' : 'NEW_WISHES'
}

export async function findPublishedForUser(userId: string): Promise<MyAssignment> {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId },
    select: { id: true },
  })
  if (!profile) {
    throw new NotFoundError('Student profile not found for this user')
  }

  const run = await prisma.algorithmRun.findFirst({
    where: { publishedAt: { not: null } },
    orderBy: { publishedAt: 'desc' },
    select: { id: true, publishedAt: true, rounds: true },
  })
  if (!run) {
    return { status: 'NOT_PUBLISHED', publishedAt: null, score: null, assignment: null, wishes: [] }
  }

  const result = await prisma.assignmentResult.findUnique({
    where: {
      algorithmRunId_studentProfileId: { algorithmRunId: run.id, studentProfileId: profile.id },
    },
    select: {
      finalRank: true,
      round: true,
      score: true,
      explanation: true,
      university: { select: universitySummarySelect },
    },
  })
  if (!result) {
    return {
      status: 'UNASSIGNED',
      publishedAt: run.publishedAt,
      score: null,
      assignment: null,
      wishes: [],
    }
  }

  const explanation = z.array(wishExplanationSchema).parse(result.explanation)
  const universities = await prisma.university.findMany({
    where: { id: { in: explanation.map(({ universityId }) => universityId) } },
    select: universitySummarySelect,
  })
  const summaries = new Map(
    universities.map((university) => [university.id, formatUniversitySummary(university)])
  )

  return {
    status: result.university ? 'ASSIGNED' : 'UNASSIGNED',
    publishedAt: run.publishedAt,
    score: result.score,
    assignment: result.university
      ? {
          rank: result.finalRank,
          round: result.round ?? 1,
          kind: assignmentKind(run.rounds, result.round ?? 1, result.finalRank),
          university: formatUniversitySummary(result.university),
        }
      : null,
    wishes: explanation.flatMap(({ universityId, ...wish }) => {
      const university = summaries.get(universityId)
      return university ? [{ ...wish, university }] : []
    }),
  }
}
