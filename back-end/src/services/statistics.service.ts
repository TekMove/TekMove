import { prisma } from '../lib/prisma.js'
import type { WishDemand } from '../schemas/statistics.schema.js'
import { round } from '../utils/round.js'

export async function wishDemand(): Promise<WishDemand> {
  const [universities, demand, totalStudents] = await Promise.all([
    prisma.university.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, country: true, placesAvailable: true },
    }),
    prisma.wish.groupBy({ by: ['universityId', 'rank'], _count: { _all: true } }),
    prisma.studentProfile.count(),
  ])

  const firstChoiceDemand = new Map<string, number>()
  const totalDemand = new Map<string, number>()
  for (const { universityId, rank, _count } of demand) {
    totalDemand.set(universityId, (totalDemand.get(universityId) ?? 0) + _count._all)
    if (rank === 1) {
      firstChoiceDemand.set(universityId, _count._all)
    }
  }

  return {
    totalStudents,
    totalCapacity: universities.reduce((sum, { placesAvailable }) => sum + placesAvailable, 0),
    universities: universities
      .map(({ id, name, country, placesAvailable }) => {
        const firstChoices = firstChoiceDemand.get(id) ?? 0
        return {
          universityId: id,
          name,
          country,
          capacity: placesAvailable,
          firstChoiceDemand: firstChoices,
          totalDemand: totalDemand.get(id) ?? 0,
          demandRatio: placesAvailable === 0 ? null : round(firstChoices / placesAvailable, 2),
        }
      })
      .sort((a, b) => (b.demandRatio ?? -1) - (a.demandRatio ?? -1)),
  }
}
