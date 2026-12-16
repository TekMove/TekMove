import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { FastifyInstance } from 'fastify'
import { deriveStudentPassword } from '../utils/student-password.js'
import {
  client,
  login,
  skipWithoutDatabase,
  startTestApp,
  TEST_ADMIN,
  TEST_STUDENT_SECRET,
} from './helpers.js'

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'
const STUDENT_EMAIL = 'student1@eccsys.com'
const PASSWORD = 'Password12345'

type Identified = { id: string }

describe('Administration API', { skip: skipWithoutDatabase }, () => {
  let app: FastifyInstance
  let admin: ReturnType<typeof client>
  let student: ReturnType<typeof client>
  let prisma: (typeof import('../lib/prisma.js'))['prisma']
  let universityIds: string[]

  const criterionId = async (name: string) => {
    const { body } = await admin.get('/api/criteria')
    return body.find((criterion: { name: string }) => criterion.name === name).id as string
  }
  const defaultConfigurationId = async () => {
    const { body } = await admin.get('/api/rules')
    return body.find(({ name }: { name: string }) => name === 'Configuration par défaut')
      .id as string
  }
  const createStudent = (email: string, extra: object = {}) =>
    admin.post('/api/users', { email, password: PASSWORD, name: 'Camille Martin', ...extra })
  /** Creates a run and launches its rounds until the last one. */
  const completeRun = async (extra: object = {}) => {
    let response = await admin.post('/api/assignment-runs', {
      algorithm: 'GALE_SHAPLEY',
      configurationId: await defaultConfigurationId(),
      ...extra,
    })
    assert.equal(response.status, 201)
    while (response.body.nextRound) {
      response = await admin.post(`/api/assignment-runs/${response.body.id}/rounds`)
      assert.equal(response.status, 200)
    }
    return response.body
  }

  before(async () => {
    app = await startTestApp()
    prisma = (await import('../lib/prisma.js')).prisma
    admin = client(app, (await login(app, TEST_ADMIN.email, TEST_ADMIN.password)).session)
    const password = deriveStudentPassword(TEST_STUDENT_SECRET, STUDENT_EMAIL)
    student = client(app, (await login(app, STUDENT_EMAIL, password)).session)
    universityIds = (await admin.get('/api/universities')).body.map(({ id }: Identified) => id)
  })

  after(async () => {
    await app?.close()
  })

  describe('accounts', () => {
    it('finds an account and its student profile by their identifiers', async () => {
      const { body: profile } = await student.get('/api/me/profile')

      const account = await admin.get(`/api/users/${profile.userId}`)
      assert.equal(account.body.email, STUDENT_EMAIL)
      assert.equal(account.body.student.id, profile.id)
      assert.equal((await admin.get(`/api/users/${profile.userId}/student`)).body.id, profile.id)
      assert.equal((await admin.get(`/api/student/${profile.id}`)).body.user.email, STUDENT_EMAIL)
    })

    it('answers 404 for an unknown account, an unknown profile or an account without one', async () => {
      const { body: me } = await admin.get('/api/auth/me')

      assert.equal((await admin.get(`/api/users/${UNKNOWN_ID}`)).status, 404)
      assert.equal((await admin.patch(`/api/users/${UNKNOWN_ID}`, { name: 'X' })).status, 404)
      assert.equal((await admin.delete(`/api/users/${UNKNOWN_ID}`)).status, 404)
      assert.equal((await admin.get(`/api/student/${UNKNOWN_ID}`)).status, 404)
      assert.equal((await admin.get(`/api/users/${me.id}/student`)).status, 404)
    })

    it('creates a student with criterion values and wishes, then replaces them', async () => {
      const gpa = await criterionId('GPA')
      const created = await createStudent('with.profile@eccsys.com', {
        studentProfile: {
          criterionValues: [{ criterionId: gpa, value: 3.1 }],
          wishes: [
            { universityId: universityIds[0], rank: 1 },
            { universityId: universityIds[1], rank: 2 },
          ],
        },
      })
      assert.equal(created.status, 201)
      const url = `/api/users/${created.body.id}`
      const profile = async () => (await admin.get(`${url}/student`)).body

      const initial = await profile()
      assert.equal(initial.criterionValues[0].value, 3.1)
      assert.equal(initial.wishes.length, 2)

      const updated = await admin.patch(url, {
        studentProfile: {
          criterionValues: [{ criterionId: gpa, value: 3.7 }],
          wishes: [{ universityId: universityIds[2], rank: 1 }],
        },
      })
      assert.equal(updated.status, 200)
      const replaced = await profile()
      assert.equal(replaced.id, initial.id)
      assert.deepEqual(
        replaced.criterionValues.map(({ value }: { value: number }) => value),
        [3.7]
      )
      assert.deepEqual(
        replaced.wishes.map(({ universityId }: { universityId: string }) => universityId),
        [universityIds[2]]
      )

      // A change of name alone keeps the profile content
      assert.equal((await admin.patch(url, { name: 'Camille Durand' })).body.name, 'Camille Durand')
      assert.deepEqual((await profile()).wishes, replaced.wishes)
      assert.equal((await admin.delete(url)).status, 204)
    })

    it('refuses invalid profile content, an unknown destination and an email already used', async () => {
      const gpa = await criterionId('GPA')
      const withValues = (...values: number[]) =>
        createStudent('refused@eccsys.com', {
          studentProfile: {
            criterionValues: values.map((value) => ({ criterionId: gpa, value })),
          },
        })

      const outOfBounds = await withValues(99)
      assert.equal(outOfBounds.status, 400)
      assert.match(outOfBounds.body.message, /studentProfile\/criterionValues\/0\/value GPA/)
      const repeated = await withValues(3, 3.5)
      assert.equal(repeated.status, 400)
      assert.match(repeated.body.message, /criterionValues\/1\/criterionId .*only be set once/)
      const unknownDestination = await createStudent('refused@eccsys.com', {
        studentProfile: { wishes: [{ universityId: UNKNOWN_ID, rank: 1 }] },
      })
      assert.equal(unknownDestination.status, 409)
      assert.equal((await createStudent(STUDENT_EMAIL)).status, 409)

      const emails = (await admin.get('/api/users')).body.map(
        ({ email }: { email: string }) => email
      )
      assert.ok(!emails.includes('refused@eccsys.com'))
    })

    it('closes the sessions of an account when its password changes', async () => {
      const email = 'new.password@eccsys.com'
      const { body: created } = await createStudent(email)
      const opened = client(app, (await login(app, email, PASSWORD)).session)
      assert.equal((await opened.get('/api/auth/me')).status, 200)

      const changed = await admin.patch(`/api/users/${created.id}`, { password: 'Another12345' })
      assert.equal(changed.status, 200)
      assert.equal((await opened.get('/api/auth/me')).status, 401)
      assert.equal((await login(app, email, PASSWORD)).response.statusCode, 401)
      assert.equal((await login(app, email, 'Another12345')).response.statusCode, 200)
      assert.equal((await admin.delete(`/api/users/${created.id}`)).status, 204)
    })

    it('removes the student profile of an account promoted to administrator', async () => {
      const { body: created } = await createStudent('promoted@eccsys.com')
      const promoted = await admin.patch(`/api/users/${created.id}`, { role: 'ADMIN' })
      assert.equal(promoted.status, 200)
      assert.equal(promoted.body.student, null)
      assert.equal((await admin.get(`/api/student/${created.student.id}`)).status, 404)

      const renamed = await admin.patch(`/api/users/${created.id}`, { name: 'Admin' })
      assert.equal(renamed.body.role, 'ADMIN')
      assert.equal(renamed.body.student, null)
      assert.equal((await admin.delete(`/api/users/${created.id}`)).status, 204)
    })

    it('answers 404 in the student space of an account that lost its profile', async () => {
      const email = 'without.profile@eccsys.com'
      const { body: created } = await createStudent(email)
      const { session } = await login(app, email, PASSWORD)
      await prisma.studentProfile.delete({ where: { id: created.student.id } })

      for (const path of ['profile', 'wishes', 'assignment']) {
        assert.equal((await client(app, session).get(`/api/me/${path}`)).status, 404, path)
      }
      assert.equal((await admin.delete(`/api/users/${created.id}`)).status, 204)
    })
  })

  describe('criteria and their values', () => {
    it('reads a criterion and refuses inverted bounds', async () => {
      const gpa = await criterionId('GPA')
      assert.equal((await admin.get(`/api/criteria/${gpa}`)).body.nativeKey, 'GPA')
      assert.equal((await admin.get(`/api/criteria/${UNKNOWN_ID}`)).status, 404)

      const inverted = await admin.post('/api/criteria', {
        name: 'Bornes inversées',
        description: '',
        dataType: 'INTEGER',
        minValue: 10,
        maxValue: 1,
      })
      assert.equal(inverted.status, 400)
      const bounds = { minValue: 0, maxValue: 4 }
      const updated = await admin.patch(`/api/criteria/${gpa}`, bounds)
      assert.equal(updated.status, 200)
      assert.equal(updated.body.maxValue, 4)
    })

    it('sets, lists and removes the values of a student', async () => {
      const gpa = await criterionId('GPA')
      const { body: profile } = await student.get('/api/me/profile')
      const url = `/api/student/${profile.id}/values`

      const { body: absences } = await admin.post('/api/criteria', {
        name: 'Absences',
        description: "Demi-journées d'absence",
        dataType: 'INTEGER',
        minValue: 0,
      })
      const decimal = await admin.put(url, { criterionId: absences.id, value: 2.5 })
      assert.equal(decimal.status, 400)
      assert.match(decimal.body.message, /Absences must be an integer/)

      const saved = await admin.post(`${url}/batch`, [
        { criterionId: gpa, value: 3.2 },
        { criterionId: absences.id, value: 4 },
      ])
      assert.equal(saved.status, 200)
      const values = (await admin.get(url)).body as { criterionId: string; value: number }[]
      assert.equal(values.find((item) => item.criterionId === gpa)?.value, 3.2)
      assert.equal(values.find((item) => item.criterionId === absences.id)?.value, 4)

      // The type only changes while no student has a value
      const criterionUrl = `/api/criteria/${absences.id}`
      assert.equal((await admin.patch(criterionUrl, { dataType: 'FLOAT' })).status, 409)
      assert.equal((await admin.delete(`${url}/${absences.id}`)).status, 204)
      assert.equal((await admin.delete(`${url}/${absences.id}`)).status, 404)
      assert.equal((await admin.patch(criterionUrl, { dataType: 'FLOAT' })).body.dataType, 'FLOAT')

      assert.equal((await admin.get(`/api/student/${UNKNOWN_ID}/values`)).status, 404)
      assert.equal((await admin.delete(criterionUrl)).status, 204)
    })

    it('refuses the same student twice when a criterion is filled in one go', async () => {
      const gpa = await criterionId('GPA')
      const { body: profile } = await student.get('/api/me/profile')
      const value = { studentId: profile.id, value: 3 }
      const repeated = await admin.put(`/api/criteria/${gpa}/values`, { values: [value, value] })

      assert.equal(repeated.status, 400)
      assert.match(repeated.body.message, /values\/1\/studentId/)
    })

    it('keeps a criterion used by a rule configuration', async () => {
      const { body: criterion } = await admin.post('/api/criteria', {
        name: 'Projet associatif',
        description: '',
        dataType: 'BOOLEAN',
      })
      const { body: configuration } = await admin.post('/api/rules', {
        name: 'Avec projet associatif',
        criterionWeights: [{ criterionId: criterion.id }],
      })
      assert.equal((await admin.delete(`/api/criteria/${criterion.id}`)).status, 409)

      assert.equal((await admin.delete(`/api/rules/${configuration.id}`)).status, 204)
      assert.equal((await admin.delete(`/api/criteria/${criterion.id}`)).status, 204)
    })
  })

  describe('rule configurations', () => {
    it('keeps the content that an update leaves out, then deletes an old version alone', async () => {
      const gpa = await criterionId('GPA')
      const { body: first } = await admin.post('/api/rules', {
        name: 'Version initiale',
        description: 'Description initiale',
        criterionWeights: [{ criterionId: gpa, weight: 4, minThreshold: 1, maxThreshold: 4 }],
        bonuses: [{ criterionId: gpa, operator: 'LTE', threshold: 2, points: 1 }],
        tieBreakers: [{ criterionId: gpa, direction: 'ASC' }],
      })
      const { body: second } = await admin.patch(`/api/rules/${first.id}`, { name: 'Renommée' })

      assert.equal(second.version, 2)
      assert.equal(second.name, 'Renommée')
      assert.equal(second.description, 'Description initiale')
      assert.equal(second.criterionWeights[0].maxThreshold, 4)
      assert.equal(second.bonuses[0].operator, 'LTE')
      assert.equal(second.tieBreakers[0].direction, 'ASC')

      assert.equal((await admin.delete(`/api/rules/${first.id}`)).status, 204)
      assert.equal((await admin.get(`/api/rules/${first.id}`)).status, 404)
      assert.equal((await admin.get(`/api/rules/${second.id}`)).body.isHistorical, false)
      assert.equal((await admin.delete(`/api/rules/${second.id}`)).status, 204)
    })

    it('refuses to break ties twice with the same criterion', async () => {
      const gpa = await criterionId('GPA')
      const repeated = await admin.post('/api/rules', {
        name: 'Départage répété',
        criterionWeights: [{ criterionId: gpa }],
        tieBreakers: [{ criterionId: gpa }, { criterionId: gpa }],
      })
      assert.equal(repeated.status, 400)
    })
  })

  describe('destinations', () => {
    it('keeps the required English score on the scale of its test', async () => {
      const requiring = async (type: string, score: number) =>
        (
          await admin.patch(`/api/universities/${universityIds[5]}`, {
            requiredEnglishLevelType: type,
            requiredEnglishLevelScore: score,
          })
        ).status

      assert.equal(await requiring('IELTS', 9.5), 400)
      assert.equal(await requiring('TOEIC', 5), 400)
      assert.equal(await requiring('IELTS', 9), 200)
      assert.equal(await requiring('TOEIC', 10), 200)
    })
  })

  describe('simulations', () => {
    it('lists the algorithms and tells which one is stable', async () => {
      const { body } = await admin.get('/api/algorithms')
      assert.deepEqual(
        body.map(({ id, stable }: { id: string; stable: boolean }) => [id, stable]).sort(),
        [
          ['BOSTON', false],
          ['GALE_SHAPLEY', true],
        ]
      )
    })

    it('answers 404 for an unknown configuration, source run or run', async () => {
      const launch = async (extra: object) =>
        admin.post('/api/assignment-runs', {
          algorithm: 'BOSTON',
          configurationId: await defaultConfigurationId(),
          ...extra,
        })
      assert.equal((await launch({ configurationId: UNKNOWN_ID })).status, 404)
      assert.equal((await launch({ sourceRunId: UNKNOWN_ID })).status, 404)
      assert.equal((await admin.get(`/api/assignment-runs/${UNKNOWN_ID}`)).status, 404)
      assert.equal((await admin.get(`/api/assignment-runs/${UNKNOWN_ID}/results`)).status, 404)
    })

    it('searches the results by student and by destination', async () => {
      const { id, studentCount } = await completeRun()
      const results = async (query: string) =>
        (await admin.get(`/api/assignment-runs/${id}/results?${query}`)).body

      const found = await results(`search=${STUDENT_EMAIL.toUpperCase()}`)
      assert.equal(found.total, 1)
      assert.equal(found.items[0].email, STUDENT_EMAIL)

      const universityId = found.items[0].university.id
      const sameDestination = await results(`universityId=${universityId}`)
      assert.ok(sameDestination.total >= 1)
      assert.ok(
        sameDestination.items.every(
          ({ university }: { university: Identified }) => university.id === universityId
        )
      )
      assert.equal((await results('status=ASSIGNED')).total, studentCount)
      assert.equal((await results('status=UNASSIGNED')).total, 0)
    })

    it('publishes one run at a time', async () => {
      const [first, second] = [await completeRun(), await completeRun({ algorithm: 'BOSTON' })]
      const publishedAt = async (id: string) =>
        (await admin.get(`/api/assignment-runs/${id}`)).body.publishedAt

      await admin.post(`/api/assignment-runs/${first.id}/publication`)
      assert.ok(await publishedAt(first.id))
      await admin.post(`/api/assignment-runs/${second.id}/publication`)
      assert.equal(await publishedAt(first.id), null)
      assert.ok(await publishedAt(second.id))
      await admin.delete(`/api/assignment-runs/${second.id}/publication`)
    })

    it('gives the kind of round of results stored without round summaries', async () => {
      const run = await completeRun()
      const profileId = (await student.get('/api/me/profile')).body.id
      const result = {
        algorithmRunId_studentProfileId: { algorithmRunId: run.id, studentProfileId: profileId },
      }
      await admin.post(`/api/assignment-runs/${run.id}/publication`)
      await prisma.algorithmRun.update({ where: { id: run.id }, data: { rounds: [] } })
      const kindOf = async (round: number | null, finalRank: number | null) => {
        await prisma.assignmentResult.update({ where: result, data: { round, finalRank } })
        return (await student.get('/api/me/assignment')).body.assignment.kind
      }

      assert.equal(await kindOf(null, 1), 'INITIAL_WISHES')
      assert.equal(await kindOf(2, 3), 'NEW_WISHES')
      assert.equal(await kindOf(3, null), 'REMAINING_SEATS')
      await admin.delete(`/api/assignment-runs/${run.id}/publication`)
      assert.equal((await admin.delete(`/api/assignment-runs/${run.id}`)).status, 204)
    })
  })

  describe('push notifications', () => {
    const summary = { enabled: true, sent: 0, failed: 0, removed: 0 }

    it('reads the Apple key written on one line or encoded in base64', async () => {
      const { env } = await import('../config/env.js')
      const { notifyResultsPublished } = await import('../services/push.service.js')
      const initial = { ...env }
      const key = '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----'
      const keyRead = async (privateKey: string) => {
        env.APNS_PRIVATE_KEY = privateKey
        let read = ''
        const sent = await notifyResultsPublished(undefined, async (config) => {
          assert.equal(config.origin, 'https://api.push.apple.com')
          read = config.privateKey
          return []
        })
        assert.deepEqual(sent, summary)
        return read
      }

      try {
        Object.assign(env, {
          APNS_KEY_ID: 'KEY',
          APNS_TEAM_ID: 'TEAM',
          APNS_BUNDLE_ID: 'com.eccsys.mobility',
          APNS_ENVIRONMENT: 'production',
        })
        assert.equal(await keyRead(key.replaceAll('\n', '\\n')), key)
        assert.equal(await keyRead(Buffer.from(key).toString('base64')), key)
      } finally {
        Object.assign(env, initial, { APNS_PRIVATE_KEY: initial.APNS_PRIVATE_KEY })
      }
    })

    it('only lets a student remove their own device', async () => {
      const { body: device } = await student.post('/api/me/push-tokens', {
        token: 'device-to-remove',
        platform: 'IOS',
      })
      const email = 'other.student@eccsys.com'
      const { body: created } = await createStudent(email)
      const other = client(app, (await login(app, email, PASSWORD)).session)

      assert.equal((await other.delete(`/api/me/push-tokens/${device.id}`)).status, 404)
      assert.equal((await student.delete(`/api/me/push-tokens/${device.id}`)).status, 204)
      assert.equal((await student.delete(`/api/me/push-tokens/${device.id}`)).status, 404)
      assert.equal((await admin.delete(`/api/users/${created.id}`)).status, 204)
    })
  })

  // These tests change the seats and the students for good: they stay last.
  describe('missing seats and students', () => {
    it('compares the current demand with the seats of each destination', async () => {
      const closed = universityIds[0]
      const refused = await admin.patch(`/api/universities/${closed}`, { placesAvailable: 0 })
      assert.equal(refused.status, 400)
      // The API always asks for a seat: a destination without any only comes from the database
      await prisma.university.update({ where: { id: closed }, data: { placesAvailable: 0 } })
      const { status, body } = await admin.get('/api/statistics/wishes')
      const wishes = await prisma.wish.findMany({ select: { universityId: true, rank: true } })

      assert.equal(status, 200)
      assert.equal(body.totalStudents, 40)
      assert.equal(body.universities.length, 100)
      for (const item of body.universities) {
        const received = wishes.filter(({ universityId }) => universityId === item.universityId)
        assert.equal(item.totalDemand, received.length)
        assert.equal(item.firstChoiceDemand, received.filter(({ rank }) => rank === 1).length)
      }
      const last = body.universities.at(-1)
      assert.equal(last.universityId, closed)
      assert.equal(last.demandRatio, null)
    })

    it('leaves students without a destination when there are not enough seats', async () => {
      const complete = await completeRun()
      await prisma.university.updateMany({ data: { placesAvailable: 0 } })
      await admin.patch(`/api/universities/${universityIds[0]}`, { placesAvailable: 2 })
      const { body: withoutWishes } = await createStudent('no.wishes@eccsys.com')

      for (const algorithm of ['GALE_SHAPLEY', 'BOSTON']) {
        const run = await completeRun({ algorithm })
        assert.equal(run.successfulAssignments, 2)
        const url = `/api/assignment-runs/${run.id}`
        const { body: unassigned } = await admin.get(`${url}/results?status=UNASSIGNED`)
        assert.equal(unassigned.total, run.studentCount - 2)
        assert.equal(unassigned.items[0].university, null)

        const { body: statistics } = await admin.get(`${url}/statistics`)
        assert.equal(statistics.unassigned, run.studentCount - 2)
        const rateOf = (id: string) =>
          statistics.universities.find(
            ({ universityId }: { universityId: string }) => universityId === id
          ).fillRate
        assert.equal(rateOf(universityIds[0]), 100)
        assert.equal(rateOf(universityIds[1]), null)
        assert.equal((await admin.post(`${url}/replay`)).body.identical, true)

        const { body: comparison } = await admin.get(
          `/api/assignment-runs/comparison?left=${complete.id}&right=${run.id}`
        )
        assert.equal(comparison.sameInput, false)
        assert.equal(comparison.delta.successfulAssignments, 2 - complete.successfulAssignments)
        assert.ok(comparison.changedStudents.total >= complete.studentCount - 2)
        assert.ok(
          comparison.changedStudents.items.some(
            ({ left, right }: { left: object | null; right: object | null }) => left && !right
          )
        )
      }
      assert.equal((await admin.delete(`/api/users/${withoutWishes.id}`)).status, 204)
    })

    it('tells a student that they have no destination in the published result', async () => {
      await prisma.university.updateMany({ data: { placesAvailable: 0 } })
      const full = await completeRun()
      assert.equal(full.successfulAssignments, 0)
      assert.equal(full.averageRank, null)
      await admin.post(`/api/assignment-runs/${full.id}/publication`)

      const { body: refused } = await student.get('/api/me/assignment')
      assert.equal(refused.status, 'UNASSIGNED')
      assert.equal(refused.assignment, null)
      assert.ok(refused.wishes.length >= 5)
      assert.ok(
        refused.wishes.every(({ outcome }: { outcome: string }) => outcome === 'NOT_OBTAINED')
      )

      // An account created after the simulation is not part of its results
      const email = 'late.student@eccsys.com'
      await createStudent(email)
      const late = client(app, (await login(app, email, PASSWORD)).session)
      const { body: absent } = await late.get('/api/me/assignment')
      assert.equal(absent.status, 'UNASSIGNED')
      assert.deepEqual(absent.wishes, [])

      const { body: same } = await admin.get(
        `/api/assignment-runs/comparison?left=${full.id}&right=${full.id}`
      )
      assert.equal(same.delta.averageRank, null)
      assert.equal(same.changedStudents.total, 0)
      await admin.delete(`/api/assignment-runs/${full.id}/publication`)
    })

    it('replaces every student and keeps the administrators when regenerating', async () => {
      const before = (await admin.get('/api/assignment-runs')).body[0]
      const withoutEnglish = { requiredEnglishLevelScore: null }
      await admin.patch(`/api/universities/${universityIds[0]}`, withoutEnglish)
      const generated = await admin.post('/api/student/generate', { count: 15, seed: 7 })
      assert.deepEqual(generated, { status: 200, body: { success: true, count: 15 } })

      const users = (await admin.get('/api/users')).body as { role: string }[]
      assert.equal(users.filter(({ role }) => role === 'STUDENT').length, 15)
      assert.equal(users.filter(({ role }) => role === 'ADMIN').length, 1)
      const profiles = await prisma.studentProfile.findMany({
        include: { wishes: true, criterionValues: true },
      })
      assert.ok(profiles.every(({ wishes }) => wishes.length === 5))
      assert.ok(profiles.every(({ criterionValues }) => criterionValues.length === 3))

      // A run replayed on deleted students keeps its input but has no one left to list
      const whatIf = await completeRun({ sourceRunId: before.id })
      assert.equal(whatIf.inputChecksum, before.inputChecksum)
      const results = await admin.get(`/api/assignment-runs/${whatIf.id}/results`)
      assert.equal(results.body.total, 0)
    })

    it('refuses to launch a simulation without any student', async () => {
      await prisma.user.deleteMany({ where: { role: 'STUDENT' } })
      const refused = await admin.post('/api/assignment-runs', {
        algorithm: 'GALE_SHAPLEY',
        configurationId: await defaultConfigurationId(),
      })
      assert.equal(refused.status, 400)
      assert.match(refused.body.message, /no student/)
    })

    it('creates the administrator of the environment only when it is missing', async () => {
      const { ensureAdminFromEnv } = await import('../services/demoData.service.js')
      assert.equal(await ensureAdminFromEnv(), false)
      await prisma.user.deleteMany()
      assert.equal(await ensureAdminFromEnv(), true)
      const { response } = await login(app, TEST_ADMIN.email, TEST_ADMIN.password)
      assert.equal(response.json().role, 'ADMIN')
    })
  })
})
