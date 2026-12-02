import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { wishExplanationSchema, type MyAssignment } from '../schemas/assignmentResult.schema.js'
import { NotFoundError } from '../utils/http-error.js'
import { formatUniversitySummary, universitySummarySelect } from './university.service.js'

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
    select: { id: true, publishedAt: true },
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
    assignment:
      result.university && result.finalRank !== null
        ? { rank: result.finalRank, university: formatUniversitySummary(result.university) }
        : null,
    wishes: explanation.flatMap(({ universityId, ...wish }) => {
      const university = summaries.get(universityId)
      return university ? [{ ...wish, university }] : []
    }),
  }
}
