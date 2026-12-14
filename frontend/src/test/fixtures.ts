import type { ApiAssignmentRun, ApiComparison, ApiRuleConfiguration, ApiUser } from "@/lib/admin-types"
import type {
  ApiCriterion,
  ApiMyAssignment,
  ApiUniversity,
  ApiUniversitySummary,
  MapDestination,
  SessionUser,
} from "@/lib/types"

/* Données de test : chaque fabrique renvoie un objet complet, modifiable avec `overrides`. */

export const student = (overrides: Partial<SessionUser> = {}): SessionUser => ({
  id: "u-student",
  email: "student1@eccsys.com",
  name: "Alex Martin",
  role: "STUDENT",
  ...overrides,
})

export const admin = (overrides: Partial<SessionUser> = {}): SessionUser => ({
  id: "u-admin",
  email: "admin@eccsys.com",
  name: "Camille Admin",
  role: "ADMIN",
  ...overrides,
})

export const university = (overrides: Partial<ApiUniversity> = {}): ApiUniversity => ({
  id: "uni-tokyo",
  name: "University of Tokyo",
  country: "Japan",
  city: "Tokyo",
  latitude: 35.71,
  longitude: 139.76,
  continent: "ASIA",
  description: "Grande université publique japonaise.",
  language: "EN",
  placesAvailable: 4,
  minGpa: 3.5,
  requiredEnglishLevelType: "IELTS",
  requiredEnglishLevelScore: 6.5,
  durationMonths: 5,
  periodStart: "2027-09-01T00:00:00.000Z",
  periodEnd: "2028-01-31T00:00:00.000Z",
  fees: null,
  costAccommodation: 600,
  costFood: 400,
  costTransport: 50,
  totalMonthlyCost: 1050,
  photos: [
    {
      id: "p1",
      url: "https://commons.wikimedia.org/wiki/Special:FilePath/Tokyo.jpg",
      alt: "Campus de Hongo",
      license: "CC BY-SA 4.0",
      author: "Jane Doe",
      credit: "https://commons.wikimedia.org/wiki/File:Tokyo.jpg",
    },
  ],
  sources: [
    {
      fields: ["IDENTITY", "COORDINATES"],
      title: "Site officiel",
      url: "https://www.u-tokyo.ac.jp/",
      accessedAt: "2026-10-20T00:00:00.000Z",
    },
  ],
  ...overrides,
})

export const summary = (uni: ApiUniversity = university()): ApiUniversitySummary => ({
  id: uni.id,
  name: uni.name,
  city: uni.city,
  country: uni.country,
  continent: uni.continent,
  minGpa: uni.minGpa,
  requiredEnglishLevelType: uni.requiredEnglishLevelType,
  requiredEnglishLevelScore: uni.requiredEnglishLevelScore,
})

/** Six universités, une par continent */
export const UNIVERSITIES: ApiUniversity[] = [
  university(),
  university({ id: "uni-sorbonne", name: "Sorbonne Université", city: "Paris", country: "France", continent: "EUROPE", language: "FR", latitude: 48.85, longitude: 2.34, photos: [], sources: [] }),
  university({ id: "uni-cape", name: "University of Cape Town", city: "Cape Town", country: "South Africa", continent: "AFRICA", latitude: -33.96, longitude: 18.46, requiredEnglishLevelType: "TOEIC", requiredEnglishLevelScore: 800 }),
  university({ id: "uni-mcgill", name: "McGill University", city: "Montréal", country: "Canada", continent: "NORTH_AMERICA", latitude: 45.5, longitude: -73.57, totalMonthlyCost: null }),
  university({ id: "uni-chile", name: "Universidad de Chile", city: "Santiago", country: "Chile", continent: "SOUTH_AMERICA", language: "ES", latitude: -33.44, longitude: -70.65, requiredEnglishLevelScore: null }),
  university({ id: "uni-melbourne", name: "University of Melbourne", city: "Melbourne", country: "Australia", continent: "OCEANIA", latitude: -37.8, longitude: 144.96 }),
]

export const destination = (overrides: Partial<MapDestination> = {}): MapDestination => ({
  slug: "university-of-tokyo",
  name: "University of Tokyo",
  city: "Tokyo",
  country: "Japon",
  continent: "Asie",
  lat: 35.71,
  lon: 139.76,
  language: "Anglais",
  placesAvailable: 4,
  englishLevel: "IELTS 6,5",
  englishTier: 3,
  monthlyCost: 1050,
  ...overrides,
})

export const criterion = (overrides: Partial<ApiCriterion> = {}): ApiCriterion => ({
  id: "c-gpa",
  enabled: true,
  name: "GPA",
  nativeKey: "GPA",
  description: null,
  dataType: "FLOAT",
  minValue: 0,
  maxValue: 4,
  ...overrides,
})

export const CRITERIA: ApiCriterion[] = [
  criterion(),
  criterion({ id: "c-toeic", name: "TOEIC", nativeKey: "TOEIC", dataType: "INTEGER", minValue: 10, maxValue: 990 }),
  criterion({ id: "c-asso", name: "Associative Skill", nativeKey: null, dataType: "INTEGER", minValue: 0, maxValue: 5, description: "Engagement associatif" }),
  criterion({ id: "c-abs", name: "Absences", nativeKey: null, dataType: "INTEGER", minValue: null, maxValue: null, enabled: false }),
  criterion({ id: "c-projet", name: "Projet personnel", nativeKey: null, dataType: "BOOLEAN", minValue: null, maxValue: null }),
]

export const ruleConfig = (overrides: Partial<ApiRuleConfiguration> = {}): ApiRuleConfiguration => ({
  id: "r1",
  lineageId: "r1",
  name: "Mérite académique",
  description: "Priorité au GPA",
  version: 2,
  isHistorical: false,
  criterionWeights: [
    { criterionId: "c-gpa", weight: 5, minThreshold: 2.5, maxThreshold: null, isPenalty: false },
    { criterionId: "c-abs", weight: 1.5, minThreshold: null, maxThreshold: 10, isPenalty: true },
  ],
  bonuses: [{ criterionId: "c-asso", operator: "GTE", threshold: 4, points: 2 }],
  tieBreakers: [
    { criterionId: "c-toeic", position: 2, direction: "ASC" },
    { criterionId: "c-gpa", position: 1, direction: "DESC" },
  ],
  createdAt: "2026-11-02T10:00:00.000Z",
  updatedAt: "2026-11-02T10:00:00.000Z",
  ...overrides,
})

export const run = (overrides: Partial<ApiAssignmentRun> = {}): ApiAssignmentRun => ({
  id: "run-1",
  algorithm: "GALE_SHAPLEY",
  configuration: { id: "r1", name: "Mérite académique", version: 2 },
  sourceRunId: null,
  seed: 42,
  studentCount: 1000,
  successfulAssignments: 950,
  firstChoicePercentage: 40.9,
  nonAssignedPercentage: 5,
  averageRank: 1.8,
  blockingPairCount: 0,
  isStable: true,
  rounds: [
    {
      round: 1,
      kind: "INITIAL_WISHES",
      unassignedBefore: 1000,
      participants: 1000,
      assigned: 700,
      seatsBefore: 1100,
      rankDistribution: [
        { rank: 1, count: 409 },
        { rank: 2, count: 150 },
        { rank: 3, count: 80 },
        { rank: 4, count: 40 },
        { rank: 5, count: 21 },
      ],
      outsideConditions: 0,
    },
    {
      round: 2,
      kind: "NEW_WISHES",
      unassignedBefore: 300,
      participants: 120,
      assigned: 30,
      seatsBefore: 400,
      rankDistribution: [
        { rank: 1, count: 20 },
        { rank: 2, count: 6 },
        { rank: 3, count: 2 },
        { rank: 4, count: 1 },
        { rank: 5, count: 1 },
      ],
      outsideConditions: 0,
    },
    {
      round: 3,
      kind: "REMAINING_SEATS",
      unassignedBefore: 270,
      participants: 220,
      assigned: 220,
      seatsBefore: 370,
      rankDistribution: [],
      outsideConditions: 215,
    },
  ],
  nextRound: null,
  durationMs: 120,
  inputChecksum: "abcdef0123456789abcdef",
  resultChecksum: "0123456789abcdef012345",
  startedAt: "2026-11-10T09:30:00.000Z",
  completedAt: "2026-11-10T09:30:01.000Z",
  publishedAt: null,
  ...overrides,
})

export const user = (overrides: Partial<ApiUser> = {}): ApiUser => ({
  id: "u1",
  email: "student1@eccsys.com",
  name: "Alex Martin",
  role: "STUDENT",
  student: { id: "s1" },
  ...overrides,
})

export const assignment = (overrides: Partial<ApiMyAssignment> = {}): ApiMyAssignment => ({
  status: "ASSIGNED",
  publishedAt: "2026-12-01T14:00:00.000Z",
  score: 12.5,
  assignment: { rank: 1, round: 1, kind: "INITIAL_WISHES", university: summary() },
  wishes: [{ round: 1, rank: 1, university: summary(), outcome: "OBTAINED", reasons: [], cutoffScore: 11 }],
  ...overrides,
})

export const comparison = (overrides: Partial<ApiComparison> = {}): ApiComparison => ({
  left: run(),
  right: run({ id: "run-2", algorithm: "BOSTON", isStable: false, blockingPairCount: 3, averageRank: null }),
  sameInput: true,
  delta: {
    successfulAssignments: 10,
    firstChoicePercentage: 5.5,
    nonAssignedPercentage: -1,
    averageRank: null,
    blockingPairCount: 3,
    durationMs: 0,
  },
  universities: [
    { universityId: "uni-tokyo", name: "University of Tokyo", leftAssigned: 4, rightAssigned: 3, delta: -1 },
    { universityId: "uni-gone", name: null, leftAssigned: 0, rightAssigned: 1, delta: 1 },
    { universityId: "uni-same", name: "Same", leftAssigned: 2, rightAssigned: 2, delta: 0 },
  ],
  changedStudents: {
    total: 3,
    items: [
      { studentProfileId: "s1", name: "Alex Martin", email: "a@eccsys.com", left: { rank: 1, round: 1, universityId: "uni-tokyo", universityName: "University of Tokyo" }, right: null },
      { studentProfileId: "s2", name: null, email: null, left: null, right: { rank: null, round: 3, universityId: "uni-gone", universityName: "Gone" } },
    ],
  },
  ...overrides,
})
