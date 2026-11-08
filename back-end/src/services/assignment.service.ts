import { prisma } from '../lib/prisma.js'
import type { MyAssignment, WishReason } from '../schemas/assignmentResult.schema.js'
import { NotFoundError } from '../utils/http-error.js'
import { formatUniversitySummary, universitySummarySelect } from './university.service.js'

export async function findPublishedForUser(userId: string): Promise<MyAssignment> {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      gpa: true,
      englishScoreType: true,
      englishScoreValue: true,
      wishes: {
        orderBy: { rank: 'asc' },
        select: { rank: true, university: { select: universitySummarySelect } },
      },
    },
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
    return { status: 'NOT_PUBLISHED', publishedAt: null, assignment: null, wishes: [] }
  }

  const result = await prisma.assignmentResult.findFirst({
    where: { algorithmRunId: run.id, studentProfileId: profile.id },
    select: { finalRank: true, university: { select: universitySummarySelect } },
  })

  const gpa = Number(profile.gpa)
  const englishScore = Number(profile.englishScoreValue)

  const wishes = profile.wishes.map(({ rank, university }) => {
    const summary = formatUniversitySummary(university)

    if (result && summary.id === result.university.id) {
      return { rank, university: summary, outcome: 'OBTAINED' as const, reasons: [] }
    }
    if (result && rank > result.finalRank) {
      return { rank, university: summary, outcome: 'NOT_NEEDED' as const, reasons: [] }
    }

    const reasons: WishReason[] = []
    if (gpa < summary.minGpa) {
      reasons.push('GPA_BELOW_MINIMUM')
    }
    if (
      summary.requiredEnglishLevelScore !== null &&
      summary.requiredEnglishLevelType === profile.englishScoreType &&
      englishScore < summary.requiredEnglishLevelScore
    ) {
      reasons.push('ENGLISH_BELOW_MINIMUM')
    }
    if (reasons.length === 0) {
      reasons.push('CAPACITY_REACHED')
    }
    return { rank, university: summary, outcome: 'NOT_OBTAINED' as const, reasons }
  })

  return {
    status: result ? 'ASSIGNED' : 'UNASSIGNED',
    publishedAt: run.publishedAt,
    assignment: result
      ? { rank: result.finalRank, university: formatUniversitySummary(result.university) }
      : null,
    wishes,
  }
}
