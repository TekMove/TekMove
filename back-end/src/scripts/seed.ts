import { prisma } from '../lib/prisma.js'
import { seedDemoData } from '../services/demoData.service.js'

const summary = await seedDemoData()
console.log('Demo data reset:', summary)
await prisma.$disconnect()
