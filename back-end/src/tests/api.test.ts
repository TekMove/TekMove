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
  type Session,
} from './helpers.js'

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'
const STUDENT_EMAIL = 'student1@eccsys.com'

const ADMIN_ROUTES = [
  'GET /users',
  `GET /users/${UNKNOWN_ID}`,
  `GET /users/${UNKNOWN_ID}/student`,
  'POST /users',
  `PATCH /users/${UNKNOWN_ID}`,
  `DELETE /users/${UNKNOWN_ID}`,
  `GET /student/${UNKNOWN_ID}`,
  `GET /student/${UNKNOWN_ID}/values`,
  `PUT /student/${UNKNOWN_ID}/values`,
  `POST /student/${UNKNOWN_ID}/values/batch`,
  `DELETE /student/${UNKNOWN_ID}/values/${UNKNOWN_ID}`,
  'GET /criteria',
  'POST /criteria',
  `PATCH /criteria/${UNKNOWN_ID}`,
  `DELETE /criteria/${UNKNOWN_ID}`,
  `GET /criteria/${UNKNOWN_ID}/values`,
  `PUT /criteria/${UNKNOWN_ID}/values`,
  'GET /rules',
  'POST /rules',
  `GET /rules/${UNKNOWN_ID}/versions`,
  `PATCH /rules/${UNKNOWN_ID}`,
  `DELETE /rules/${UNKNOWN_ID}`,
  'GET /algorithms',
  'GET /assignment-runs',
  'POST /assignment-runs',
  'GET /assignment-runs/comparison',
  `GET /assignment-runs/${UNKNOWN_ID}/results`,
  `GET /assignment-runs/${UNKNOWN_ID}/statistics`,
  `POST /assignment-runs/${UNKNOWN_ID}/rounds`,
  `POST /assignment-runs/${UNKNOWN_ID}/replay`,
  `POST /assignment-runs/${UNKNOWN_ID}/publication`,
  `DELETE /assignment-runs/${UNKNOWN_ID}/publication`,
  `DELETE /assignment-runs/${UNKNOWN_ID}`,
  'GET /statistics/wishes',
  'POST /universities',
  `PATCH /universities/${UNKNOWN_ID}`,
  `DELETE /universities/${UNKNOWN_ID}`,
  `GET /universities/${UNKNOWN_ID}/deletion-impact`,
]

describe('API', { skip: skipWithoutDatabase }, () => {
  let app: FastifyInstance
  let adminSession: Session
  let studentSession: Session
  let admin: ReturnType<typeof client>
  let student: ReturnType<typeof client>
  let anonymous: ReturnType<typeof client>

  const criterionId = async (name: string) => {
    const { body } = await admin.get('/api/criteria')
    return body.find((criterion: { name: string }) => criterion.name === name).id as string
  }
  const defaultConfiguration = async () => {
    const { body } = await admin.get('/api/rules')
    return body.find(({ name }: { name: string }) => name === 'Configuration par défaut')
  }
  /** Creates a run: only its first round is played. */
  const launch = (configurationId: string, extra: object = {}) =>
    admin.post('/api/assignment-runs', { algorithm: 'GALE_SHAPLEY', configurationId, ...extra })
  const launchNextRound = (id: string) => admin.post(`/api/assignment-runs/${id}/rounds`)
  /** Creates a run and launches its rounds until the last one. */
  const run = async (configurationId: string, extra: object = {}) => {
    let response = await launch(configurationId, extra)
    while (response.body.nextRound) {
      response = await launchNextRound(response.body.id)
      assert.equal(response.status, 200)
    }
    return response
  }

  before(async () => {
    app = await startTestApp()
    anonymous = client(app)
    adminSession = (await login(app, TEST_ADMIN.email, TEST_ADMIN.password)).session
    studentSession = (
      await login(app, STUDENT_EMAIL, deriveStudentPassword(TEST_STUDENT_SECRET, STUDENT_EMAIL))
    ).session
    admin = client(app, adminSession)
    student = client(app, studentSession)
  })

  after(async () => {
    await app?.close()
  })

  describe('authentication', () => {
    it('rejects a wrong password without revealing whether the account exists', async () => {
      const wrongPassword = await login(app, STUDENT_EMAIL, 'wrong-password')
      const unknownAccount = await login(app, 'nobody@eccsys.com', 'wrong-password')
      assert.equal(wrongPassword.response.statusCode, 401)
      assert.equal(unknownAccount.response.statusCode, 401)
      assert.deepEqual(wrongPassword.response.json(), unknownAccount.response.json())
    })

    it('opens a session in an HttpOnly cookie and never returns the password hash', async () => {
      const { response } = await login(app, TEST_ADMIN.email, TEST_ADMIN.password)
      const cookie = response.cookies.find(({ name }) => name === 'session')
      assert.equal(response.statusCode, 200)
      assert.equal(cookie?.httpOnly, true)
      assert.equal(cookie?.sameSite, 'Lax')
      assert.equal(response.json().role, 'ADMIN')
      assert.ok(!response.body.includes('passwordHash'))
    })

    it('closes the session on logout', async () => {
      const { session } = await login(app, TEST_ADMIN.email, TEST_ADMIN.password)
      const temporary = client(app, session)
      assert.equal((await temporary.get('/api/auth/me')).status, 200)
      assert.equal((await temporary.post('/api/auth/logout')).status, 204)
      assert.equal((await temporary.get('/api/auth/me')).status, 401)
    })

    it('sends security headers', async () => {
      const response = await app.inject({ method: 'GET', url: '/api/health' })
      assert.equal(response.headers['x-content-type-options'], 'nosniff')
      assert.ok(response.headers['x-frame-options'])
      assert.ok(response.headers['content-security-policy'])
    })
  })

  describe('access control', () => {
    it('requires a session on every protected route and the ADMIN role on admin routes', async () => {
      for (const route of ADMIN_ROUTES) {
        const [method, path] = route.split(' ')
        const url = `/api${path}`
        const withoutSession = await app.inject({ method: method as 'GET', url })
        const asStudent = await app.inject({
          method: method as 'GET',
          url,
          cookies: studentSession,
        })
        assert.equal(withoutSession.statusCode, 401, `${route} without session`)
        assert.equal(asStudent.statusCode, 403, `${route} as a student`)
      }
    })

    it('keeps the student space for students', async () => {
      for (const path of ['/api/me/profile', '/api/me/wishes', '/api/me/assignment']) {
        assert.equal((await anonymous.get(path)).status, 401)
        assert.equal((await admin.get(path)).status, 403)
        assert.equal((await student.get(path)).status, 200)
      }
    })

    it('only shows a student their own profile', async () => {
      const { body } = await student.get('/api/me/profile')
      assert.equal(body.user.email, STUDENT_EMAIL)
      assert.ok(!JSON.stringify(body).includes('passwordHash'))
    })
  })

  describe('catalogue', () => {
    it('is public and lists the 100 destinations', async () => {
      const { status, body } = await anonymous.get('/api/universities')
      assert.equal(status, 200)
      assert.equal(body.length, 100)
      assert.equal(body[0].photos.length, 2)
      for (const university of body) {
        assert.ok(university.modules.length >= 4, `${university.name} has no modules`)
      }
    })

    it('filters by continent, country, language and search', async () => {
      const oceania = await anonymous.get('/api/universities?continent=OCEANIA')
      assert.equal(oceania.body.length, 8)
      assert.ok(
        oceania.body.every(({ continent }: { continent: string }) => continent === 'OCEANIA')
      )

      const japan = await anonymous.get('/api/universities?country=japan')
      assert.ok(japan.body.length > 0 && japan.body.length < 100)
      assert.ok(japan.body.every(({ country }: { country: string }) => country === 'Japan'))

      const french = await anonymous.get('/api/universities?language=FR')
      assert.ok(french.body.length > 0)
      assert.ok(french.body.every(({ language }: { language: string }) => language === 'FR'))

      const tokyo = await anonymous.get('/api/universities?search=tokyo')
      assert.ok(tokyo.body.length > 0 && tokyo.body.length < 10)
    })

    it('filters by cost of living, minimum GPA and English level', async () => {
      const affordable = await anonymous.get('/api/universities?maxMonthlyCost=1000')
      assert.ok(affordable.body.length > 0 && affordable.body.length < 100)
      assert.ok(
        affordable.body.every(
          ({ totalMonthlyCost }: { totalMonthlyCost: number }) => totalMonthlyCost <= 1000
        )
      )

      const accessible = await anonymous.get('/api/universities?maxRequiredGpa=3')
      assert.ok(accessible.body.length > 0 && accessible.body.length < 100)
      assert.ok(accessible.body.every(({ minGpa }: { minGpa: number }) => minGpa <= 3))

      const easyEnglish = await anonymous.get('/api/universities?maxEnglishTier=1')
      assert.equal(easyEnglish.body.length, 14)
      assert.ok(
        easyEnglish.body.every(
          (university: { requiredEnglishLevelType: string; requiredEnglishLevelScore: number }) =>
            university.requiredEnglishLevelScore <=
            (university.requiredEnglishLevelType === 'TOEIC' ? 700 : 5.5)
        )
      )
    })

    it('rejects an invalid filter', async () => {
      assert.equal((await anonymous.get('/api/universities?maxMonthlyCost=cheap')).status, 400)
      assert.equal((await anonymous.get('/api/universities?continent=ATLANTIS')).status, 400)
    })

    it('accepts a partial update and leaves the other fields untouched', async () => {
      const universities = (await anonymous.get('/api/universities')).body
      const university = universities.find(
        ({ continent }: { continent: string }) => continent !== 'EUROPE'
      )
      const { status, body } = await admin.patch(`/api/universities/${university.id}`, {
        fees: 123,
      })
      assert.equal(status, 200)
      assert.deepEqual(body, { ...university, fees: 123 })
    })
  })

  describe('wishes', () => {
    it('replaces the five wishes of the student', async () => {
      const universities = (await anonymous.get('/api/universities')).body
      const wishes = universities
        .slice(0, 5)
        .map(({ id }: { id: string }, index: number) => ({ universityId: id, rank: index + 1 }))
      const { status, body } = await student.put('/api/me/wishes', { wishes })
      assert.equal(status, 200)
      assert.equal(body.locked, false)
      assert.deepEqual(
        body.wishes.map(({ universityId }: { universityId: string }) => universityId),
        wishes.map(({ universityId }: { universityId: string }) => universityId)
      )
    })

    it('rejects duplicates, missing wishes and unknown universities', async () => {
      const universities = (await anonymous.get('/api/universities')).body
      const wish = (index: number, rank: number) => ({ universityId: universities[index].id, rank })
      const valid = [wish(0, 1), wish(1, 2), wish(2, 3), wish(3, 4)]

      assert.equal((await student.put('/api/me/wishes', { wishes: valid })).status, 400)
      assert.equal(
        (await student.put('/api/me/wishes', { wishes: [...valid, wish(0, 5)] })).status,
        400
      )
      assert.equal(
        (await student.put('/api/me/wishes', { wishes: [...valid, wish(4, 4)] })).status,
        400
      )
      assert.equal(
        (
          await student.put('/api/me/wishes', {
            wishes: [...valid, { universityId: UNKNOWN_ID, rank: 5 }],
          })
        ).status,
        400
      )
    })
  })

  describe('criteria', () => {
    it('refuses a duplicate name and protects native criteria', async () => {
      const gpa = await criterionId('GPA')
      const duplicate = await admin.post('/api/criteria', {
        name: 'GPA',
        description: 'duplicate',
        dataType: 'FLOAT',
      })
      assert.equal(duplicate.status, 409)
      assert.equal((await admin.delete(`/api/criteria/${gpa}`)).status, 409)
      assert.equal((await admin.patch(`/api/criteria/${gpa}`, { dataType: 'BOOLEAN' })).status, 409)
      assert.equal((await admin.patch(`/api/criteria/${gpa}`, { minValue: 5 })).status, 400)
    })

    it('validates values against the type and the bounds of the criterion', async () => {
      const gpa = await criterionId('GPA')
      const { body: profile } = await student.get('/api/me/profile')
      const url = `/api/student/${profile.id}/values`

      assert.equal((await admin.put(url, { criterionId: gpa, value: 'abc' })).status, 400)
      assert.equal((await admin.put(url, { criterionId: gpa, value: 99 })).status, 400)
      assert.equal((await admin.put(url, { criterionId: gpa, value: true })).status, 400)
      assert.equal((await admin.put(url, { criterionId: UNKNOWN_ID, value: 1 })).status, 404)
      assert.equal(
        (await admin.post(`${url}/batch`, [{ criterionId: UNKNOWN_ID, value: 1 }])).status,
        400
      )

      const saved = await admin.put(url, { criterionId: gpa, value: 3.6 })
      assert.equal(saved.status, 200)
      assert.equal(saved.body.value, 3.6)
    })

    it('adds a criterion and fills it for many students at once', async () => {
      const created = await admin.post('/api/criteria', {
        name: 'Projet personnel',
        description: 'A mené un projet personnel',
        dataType: 'BOOLEAN',
      })
      assert.equal(created.status, 201)
      assert.equal(created.body.nativeKey, null)

      const users = (await admin.get('/api/users')).body
      const studentIds = users
        .filter(({ student: profile }: { student: object | null }) => profile)
        .slice(0, 10)
        .map(({ student: profile }: { student: { id: string } }) => profile.id)
      const url = `/api/criteria/${created.body.id}/values`

      const filled = await admin.put(url, {
        values: studentIds.map((studentId: string, index: number) => ({
          studentId,
          value: index % 2 === 0,
        })),
      })
      assert.deepEqual(filled, { status: 200, body: { count: 10 } })
      assert.equal((await admin.get(url)).body.length, 10)

      const invalid = await admin.put(url, { values: [{ studentId: studentIds[0], value: 3 }] })
      assert.equal(invalid.status, 400)
      const unknown = await admin.put(url, { values: [{ studentId: UNKNOWN_ID, value: true }] })
      assert.equal(unknown.status, 400)

      assert.equal((await admin.delete(`/api/criteria/${created.body.id}`)).status, 204)
    })
  })

  describe('rule configurations', () => {
    it('rejects unknown criteria, duplicates and inverted thresholds', async () => {
      const gpa = await criterionId('GPA')
      const body = (criterionWeights: object[]) => ({ name: 'Invalide', criterionWeights })

      assert.equal(
        (await admin.post('/api/rules', body([{ criterionId: UNKNOWN_ID }]))).status,
        400
      )
      assert.equal(
        (await admin.post('/api/rules', body([{ criterionId: gpa }, { criterionId: gpa }]))).status,
        400
      )
      assert.equal(
        (
          await admin.post(
            '/api/rules',
            body([{ criterionId: gpa, minThreshold: 3.5, maxThreshold: 1 }])
          )
        ).status,
        400
      )
      assert.equal((await admin.post('/api/rules', body([]))).status, 400)
      assert.equal(
        (await admin.post('/api/rules', body([{ criterionId: gpa, minThreshold: 1e9 }]))).status,
        400
      )
    })

    it('creates a new version instead of overwriting a configuration', async () => {
      const gpa = await criterionId('GPA')
      const created = await admin.post('/api/rules', {
        name: 'GPA seul',
        criterionWeights: [{ criterionId: gpa, weight: 10 }],
      })
      assert.equal(created.status, 201)
      assert.equal(created.body.version, 1)

      const updated = await admin.patch(`/api/rules/${created.body.id}`, {
        criterionWeights: [{ criterionId: gpa, weight: 10, minThreshold: 3 }],
        bonuses: [{ criterionId: gpa, threshold: 3.8, points: 1 }],
        tieBreakers: [{ criterionId: gpa }],
      })
      assert.equal(updated.status, 200)
      assert.notEqual(updated.body.id, created.body.id)
      assert.equal(updated.body.lineageId, created.body.lineageId)
      assert.equal(updated.body.version, 2)
      assert.equal(updated.body.name, 'GPA seul')
      assert.equal(updated.body.criterionWeights[0].minThreshold, 3)
      assert.deepEqual(
        updated.body.bonuses.map(({ operator, threshold, points }: Record<string, unknown>) => ({
          operator,
          threshold,
          points,
        })),
        [{ operator: 'GTE', threshold: 3.8, points: 1 }]
      )
      assert.equal(updated.body.tieBreakers[0].position, 1)

      const original = await admin.get(`/api/rules/${created.body.id}`)
      assert.equal(original.body.isHistorical, true)
      assert.equal(original.body.criterionWeights[0].minThreshold, null)

      const versions = await admin.get(`/api/rules/${updated.body.id}/versions`)
      assert.deepEqual(
        versions.body.map(({ version }: { version: number }) => version),
        [2, 1]
      )

      const current = (await admin.get('/api/rules')).body
      assert.ok(current.some(({ id }: { id: string }) => id === updated.body.id))
      assert.ok(!current.some(({ id }: { id: string }) => id === created.body.id))
      const all = (await admin.get('/api/rules?includeHistorical=true')).body
      assert.ok(all.some(({ id }: { id: string }) => id === created.body.id))

      const stale = await admin.patch(`/api/rules/${created.body.id}`, { name: 'Trop tard' })
      assert.equal(stale.status, 409)
    })

    it('restores the previous version when the latest one is deleted', async () => {
      const versions = (await admin.get('/api/rules?includeHistorical=true')).body.filter(
        ({ name }: { name: string }) => name === 'GPA seul'
      )
      const latest = versions.find(({ version }: { version: number }) => version === 2)
      const first = versions.find(({ version }: { version: number }) => version === 1)

      assert.equal((await admin.delete(`/api/rules/${latest.id}`)).status, 204)
      assert.equal((await admin.get(`/api/rules/${first.id}`)).body.isHistorical, false)
    })
  })

  describe('users', () => {
    it('always gives a student account a profile and refuses one for an administrator', async () => {
      const created = await admin.post('/api/users', {
        email: 'new.student@eccsys.com',
        password: 'Password12345',
        name: 'New Student',
      })
      assert.equal(created.status, 201)
      assert.ok(created.body.student?.id)

      const { session } = await login(app, 'new.student@eccsys.com', 'Password12345')
      assert.equal((await client(app, session).get('/api/me/wishes')).status, 200)

      const invalid = await admin.post('/api/users', {
        email: 'new.admin@eccsys.com',
        password: 'Password12345',
        name: 'New Admin',
        role: 'ADMIN',
        studentProfile: {},
      })
      assert.equal(invalid.status, 400)
      assert.equal((await admin.delete(`/api/users/${created.body.id}`)).status, 204)
    })

    it('never deletes or demotes the last administrator', async () => {
      const { body: me } = await admin.get('/api/auth/me')
      assert.equal((await admin.delete(`/api/users/${me.id}`)).status, 409)
      assert.equal((await admin.patch(`/api/users/${me.id}`, { role: 'STUDENT' })).status, 409)
      assert.equal((await admin.get('/api/auth/me')).status, 200)

      const second = await admin.post('/api/users', {
        email: 'second.admin@eccsys.com',
        password: 'Password12345',
        name: 'Second Admin',
        role: 'ADMIN',
      })
      assert.equal(second.status, 201)
      const demoted = await admin.patch(`/api/users/${second.body.id}`, { role: 'STUDENT' })
      assert.equal(demoted.status, 200)
      assert.ok(demoted.body.student?.id)
      assert.equal((await admin.delete(`/api/users/${second.body.id}`)).status, 204)
    })
  })

  describe('simulations', () => {
    let firstRunId: string

    it('refuses a configuration without any enabled criterion', async () => {
      const gpa = await criterionId('GPA')
      const { body: configuration } = await admin.post('/api/rules', {
        name: 'Critère désactivé',
        criterionWeights: [{ criterionId: gpa }],
      })
      await admin.patch(`/api/criteria/${gpa}`, { enabled: false })
      const refused = await run(configuration.id)
      await admin.patch(`/api/criteria/${gpa}`, { enabled: true })

      assert.equal(refused.status, 400)
      assert.equal((await admin.delete(`/api/rules/${configuration.id}`)).status, 204)
    })

    it('runs a stable assignment that can be replayed identically', async () => {
      const configuration = await defaultConfiguration()
      const { body } = await run(configuration.id)
      firstRunId = body.id

      assert.equal(body.isStable, true)
      assert.equal(body.blockingPairCount, 0)
      assert.equal(body.configuration.version, 1)
      assert.ok(body.durationMs >= 0)

      const replay = await admin.post(`/api/assignment-runs/${body.id}/replay`)
      assert.equal(replay.body.identical, true)
      assert.equal(replay.body.inputIntact, true)
    })

    it('assigns every student over successive rounds and details each round', async () => {
      const { body } = await admin.get(`/api/assignment-runs/${firstRunId}`)
      const rounds: { round: number; kind: string; assigned: number }[] = body.rounds

      assert.equal(body.successfulAssignments, body.studentCount)
      assert.equal(body.nonAssignedPercentage, 0)
      assert.equal(rounds[0].kind, 'INITIAL_WISHES')
      assert.equal(
        rounds.reduce((sum, { assigned }) => sum + assigned, 0),
        body.studentCount
      )

      for (const { round, assigned } of rounds) {
        const results = await admin.get(
          `/api/assignment-runs/${firstRunId}/results?round=${round}&pageSize=100`
        )
        assert.equal(results.body.total, assigned)
        assert.ok(
          results.body.items.every(
            (item: { round: number; university: unknown }) =>
              item.round === round && item.university !== null
          )
        )
      }
      const statistics = await admin.get(`/api/assignment-runs/${firstRunId}/statistics`)
      assert.equal(statistics.body.unassigned, 0)
    })

    it('plays one round per launch and never moves a student already assigned', async () => {
      const configuration = await defaultConfiguration()
      const launched = await launch(configuration.id)
      const { id } = launched.body
      assert.equal(launched.status, 201)
      assert.equal(launched.body.rounds.length, 1)
      assert.ok(launched.body.nextRound)
      assert.equal(launched.body.completedAt, null)
      assert.ok(launched.body.nonAssignedPercentage > 0)

      const firstRound = async () =>
        (await admin.get(`/api/assignment-runs/${id}/results?round=1&pageSize=100`)).body
      const { total, items } = await firstRound()
      assert.equal(total, launched.body.successfulAssignments)
      const { unassigned } = (await admin.get(`/api/assignment-runs/${id}/statistics`)).body
      assert.equal(unassigned, launched.body.studentCount - total)
      assert.equal((await admin.post(`/api/assignment-runs/${id}/replay`)).body.identical, true)

      // Two clicks at the same time: each accepted launch plays exactly one round
      const statuses = (await Promise.all([launchNextRound(id), launchNextRound(id)])).map(
        ({ status }) => status
      )
      const played = statuses.filter((status) => status === 200).length
      const second = (await admin.get(`/api/assignment-runs/${id}`)).body
      assert.ok(played >= 1 && statuses.every((status) => status === 200 || status === 409))
      assert.equal(second.rounds.length, 1 + played)
      assert.equal(second.rounds[1].kind, launched.body.nextRound)
      assert.deepEqual(second.rounds[0], launched.body.rounds[0])
      assert.deepEqual((await firstRound()).items, items)
      assert.equal((await admin.delete(`/api/assignment-runs/${id}`)).status, 204)
    })

    it('publishes a run only once all its rounds are launched', async () => {
      const configuration = await defaultConfiguration()
      const { body: launched } = await launch(configuration.id)
      const publication = `/api/assignment-runs/${launched.id}/publication`
      assert.equal((await admin.post(publication)).status, 409)
      assert.equal((await student.get('/api/me/assignment')).body.status, 'NOT_PUBLISHED')

      let last = launched
      while (last.nextRound) {
        last = (await launchNextRound(launched.id)).body
      }
      assert.ok(last.completedAt)
      assert.equal(last.nonAssignedPercentage, 0)
      assert.equal((await launchNextRound(launched.id)).status, 409)
      assert.equal((await launchNextRound(UNKNOWN_ID)).status, 404)
      assert.equal((await admin.delete(`/api/assignment-runs/${launched.id}`)).status, 204)
    })

    it('still checks the minimum GPA after the GPA criterion is renamed', async () => {
      const gpa = await criterionId('GPA')
      const configuration = await defaultConfiguration()
      const reference = (await admin.get(`/api/assignment-runs/${firstRunId}`)).body

      assert.equal((await admin.patch(`/api/criteria/${gpa}`, { name: 'Moyenne' })).status, 200)
      const renamed = await run(configuration.id)
      await admin.patch(`/api/criteria/${gpa}`, { name: 'GPA' })

      assert.equal(renamed.body.successfulAssignments, reference.successfulAssignments)
      assert.equal(renamed.body.resultChecksum, reference.resultChecksum)
      assert.equal((await admin.delete(`/api/assignment-runs/${renamed.body.id}`)).status, 204)
    })

    it('compares two versions of a configuration on the same population', async () => {
      const gpa = await criterionId('GPA')
      const configuration = await defaultConfiguration()
      const next = await admin.patch(`/api/rules/${configuration.id}`, {
        criterionWeights: [{ criterionId: gpa, weight: 5, minThreshold: 3.2 }],
      })
      const whatIf = await run(next.body.id, { sourceRunId: firstRunId })
      assert.equal(whatIf.body.configuration.version, 2)
      assert.equal(whatIf.body.sourceRunId, firstRunId)
      // The students under the GPA threshold are placed last, on the seats still free
      assert.equal(whatIf.body.successfulAssignments, whatIf.body.studentCount)
      assert.equal(whatIf.body.rounds.at(-1).kind, 'ELIMINATED_STUDENTS')
      assert.ok(whatIf.body.rounds.at(-1).assigned > 0)

      const comparison = await admin.get(
        `/api/assignment-runs/comparison?left=${firstRunId}&right=${whatIf.body.id}`
      )
      assert.equal(comparison.status, 200)
      assert.equal(comparison.body.sameInput, true)
      assert.ok(comparison.body.delta.successfulAssignments <= 0)

      const stillUsed = await admin.delete(`/api/rules/${configuration.id}`)
      assert.equal(stillUsed.status, 409)
    })

    it('publishes the result, locks the wishes and explains each wish to the student', async () => {
      assert.equal((await student.get('/api/me/assignment')).body.status, 'NOT_PUBLISHED')

      const published = await admin.post(`/api/assignment-runs/${firstRunId}/publication`)
      assert.equal(published.status, 200)
      assert.ok(published.body.publishedAt)

      const { body: assignment } = await student.get('/api/me/assignment')
      assert.equal(assignment.status, 'ASSIGNED')
      assert.ok(
        ['INITIAL_WISHES', 'NEW_WISHES', 'REMAINING_SEATS'].includes(assignment.assignment.kind)
      )
      assert.equal(
        assignment.wishes.filter(({ round }: { round: number }) => round === 1).length,
        5
      )
      assert.equal(
        assignment.wishes.filter(({ outcome }: { outcome: string }) => outcome === 'OBTAINED')
          .length,
        1
      )
      assert.ok(
        assignment.wishes.every(
          ({ outcome, round }: { outcome: string; round: number }) =>
            ['OBTAINED', 'NOT_OBTAINED', 'NOT_NEEDED'].includes(outcome) &&
            round <= assignment.assignment.round
        )
      )

      const { body: wishes } = await student.get('/api/me/wishes')
      assert.equal(wishes.locked, true)
      const locked = await student.put('/api/me/wishes', {
        wishes: wishes.wishes.map(({ universityId, rank }: Record<string, unknown>) => ({
          universityId,
          rank,
        })),
      })
      assert.equal(locked.status, 409)
      assert.equal((await admin.delete(`/api/assignment-runs/${firstRunId}`)).status, 409)
    })

    it('protects the destinations a published result depends on', async () => {
      const statistics = await admin.get(`/api/assignment-runs/${firstRunId}/statistics`)
      const assigned = statistics.body.universities.find(
        ({ assigned: count }: { assigned: number }) => count > 0
      )
      const wished = (await student.get('/api/me/wishes')).body.wishes[0].universityId

      assert.equal((await admin.delete(`/api/universities/${assigned.universityId}`)).status, 409)
      assert.equal((await admin.delete(`/api/universities/${wished}`)).status, 409)
      assert.equal((await anonymous.get('/api/universities')).body.length, 100)
    })

    it('reopens the wishes when the publication is cancelled', async () => {
      const unpublished = await admin.delete(`/api/assignment-runs/${firstRunId}/publication`)
      assert.equal(unpublished.status, 200)
      assert.equal((await student.get('/api/me/wishes')).body.locked, false)
      assert.equal((await student.get('/api/me/assignment')).body.status, 'NOT_PUBLISHED')
    })

    it('counts a single publication when two requests arrive at the same time', async () => {
      const { publish, unpublish } = await import('../services/assignmentRun.service.js')
      const outcomes = await Promise.all([publish(firstRunId), publish(firstRunId)])

      assert.equal(outcomes.filter(({ newlyPublished }) => newlyPublished).length, 1)
      assert.ok(outcomes.every(({ run }) => run.publishedAt !== null))
      await unpublish(firstRunId)
    })
  })

  describe('university management', () => {
    const essentials = {
      name: 'Université de test',
      country: 'France',
      city: 'Lyon',
      latitude: 45.76,
      longitude: 4.83,
      continent: 'EUROPE',
      description: 'Destination créée par les tests.',
      language: 'FR',
      placesAvailable: 4,
      minGpa: 2.8,
      requiredEnglishLevelType: 'IELTS',
      requiredEnglishLevelScore: 6.5,
      durationMonths: 5,
      periodStart: '2027-09-01T00:00:00.000Z',
      periodEnd: '2028-01-31T00:00:00.000Z',
    }
    const photo = {
      url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Lyon_Fourvi%C3%A8re.jpg',
      credit: 'https://commons.wikimedia.org/wiki/File:Lyon_Fourvi%C3%A8re.jpg',
      alt: 'La colline de Fourvière à Lyon',
      author: 'Auteur de test',
      license: 'CC BY-SA 4.0',
    }
    let createdId: string
    const edit = (body: object) => admin.patch(`/api/universities/${createdId}`, body)

    it('creates a destination with only its essential fields', async () => {
      const { status, body } = await admin.post('/api/universities', essentials)
      createdId = body.id

      assert.equal(status, 201)
      assert.equal(body.fees, null)
      assert.equal(body.totalMonthlyCost, null)
      assert.deepEqual(body.photos, [])
      const { country: _country, ...withoutCountry } = essentials
      assert.equal(
        (await admin.post('/api/universities', { ...withoutCountry, name: 'Sans pays' })).status,
        400
      )
    })

    it('computes the monthly total and empties an optional field with null', async () => {
      const costs = await edit({
        costAccommodation: 500,
        costFood: 250.5,
        costTransport: 40,
        fees: 1200,
        totalMonthlyCost: 1,
      })
      assert.equal(costs.status, 200)
      assert.equal(costs.body.totalMonthlyCost, 790.5)

      const emptied = await edit({ costFood: null, fees: null, requiredEnglishLevelScore: null })
      assert.equal(emptied.status, 200)
      assert.equal(emptied.body.totalMonthlyCost, null)
      assert.equal(emptied.body.fees, null)
      assert.equal(emptied.body.requiredEnglishLevelScore, null)
      assert.equal(emptied.body.costAccommodation, 500)
    })

    it('accepts photos from any site, always with their source, author and licence', async () => {
      const saved = await edit({ photos: [photo] })
      assert.equal(saved.status, 200)
      assert.equal(saved.body.photos[0].credit, photo.credit)

      const elsewhere = {
        ...photo,
        url: 'https://images.example.org/lyon.jpg',
        credit: 'https://www.example.org/photos/lyon',
      }
      const mixed = await edit({ photos: [photo, elsewhere] })
      assert.equal(mixed.status, 200)
      assert.equal(mixed.body.photos[1].url, elsewhere.url)

      const refused = [
        [{ ...elsewhere, url: 'http://images.example.org/lyon.jpg' }],
        [{ ...elsewhere, credit: undefined }],
        [{ ...photo, credit: 'https://commons.wikimedia.org/wiki/File:Other.jpg' }],
        [{ ...photo, license: '' }],
        [photo, photo, photo],
      ]
      for (const photos of refused) {
        assert.equal((await edit({ photos })).status, 400)
      }
    })

    it('checks the period, the scale of the English test and the name', async () => {
      assert.equal((await edit({ periodEnd: '2027-08-01T00:00:00.000Z' })).status, 400)
      assert.equal((await edit({ requiredEnglishLevelScore: 6.3 })).status, 400)
      assert.equal(
        (await edit({ requiredEnglishLevelType: 'TOEIC', requiredEnglishLevelScore: 6.5 })).status,
        400
      )
      assert.equal(
        (await edit({ requiredEnglishLevelType: 'TOEIC', requiredEnglishLevelScore: 787 })).status,
        400
      )
      const toeic = await edit({
        requiredEnglishLevelType: 'TOEIC',
        requiredEnglishLevelScore: 785,
      })
      assert.equal(toeic.status, 200)

      assert.equal((await edit({ name: 'University of Tokyo' })).status, 409)
      assert.equal((await edit({ name: '  UNIVERSITY of tokyo!' })).status, 409)
      assert.equal((await edit({ name: '!!!' })).status, 400)
      assert.equal(
        (await edit({ name: 'Université de test (Lyon)' })).body.name,
        'Université de test (Lyon)'
      )
    })

    it('requires every essential field, one by one', async () => {
      for (const field of Object.keys(essentials)) {
        // An empty English score means that no score is required
        if (field === 'requiredEnglishLevelScore') {
          continue
        }
        const { status } = await admin.post('/api/universities', {
          ...essentials,
          name: `Sans ${field}`,
          [field]: undefined,
        })
        assert.equal(status, 400, field)
      }
    })

    it('answers 404 for an unknown destination and 400 for an invalid identifier', async () => {
      const unknown = `/api/universities/${UNKNOWN_ID}`
      assert.equal((await admin.patch(unknown, { placesAvailable: 3 })).status, 404)
      assert.equal((await admin.delete(unknown)).status, 404)
      assert.equal((await admin.get(`${unknown}/deletion-impact`)).status, 404)
      assert.equal((await admin.delete('/api/universities/not-an-id')).status, 400)
    })

    it('counts a new or edited destination only in the simulations launched afterwards', async () => {
      const configuration = await defaultConfiguration()
      const { body: earlier } = await run(configuration.id)
      const { body: added } = await admin.post('/api/universities', {
        ...essentials,
        name: 'Université ajoutée entre deux simulations',
        placesAvailable: 7,
      })
      const { body: later } = await run(configuration.id)
      const capacityIn = async (runId: string) =>
        (await admin.get(`/api/assignment-runs/${runId}/statistics`)).body.universities.find(
          ({ universityId }: { universityId: string }) => universityId === added.id
        )?.capacity

      assert.equal(await capacityIn(earlier.id), undefined)
      assert.equal(await capacityIn(later.id), 7)

      await admin.patch(`/api/universities/${added.id}`, { placesAvailable: 2 })
      assert.equal(await capacityIn(later.id), 7)
      const { body: latest } = await run(configuration.id)
      assert.equal(await capacityIn(latest.id), 2)
      for (const { id } of [earlier, later, latest]) {
        assert.equal((await admin.post(`/api/assignment-runs/${id}/replay`)).body.identical, true)
      }

      // Deleting it only removes the simulations that use it
      const impactUrl = `/api/universities/${added.id}/deletion-impact`
      assert.equal((await admin.get(impactUrl)).body.simulations, 2)
      assert.equal((await admin.delete(`/api/universities/${added.id}`)).status, 204)
      assert.equal((await admin.get(`/api/assignment-runs/${later.id}`)).status, 404)
      assert.equal((await admin.get(`/api/assignment-runs/${latest.id}`)).status, 404)
      assert.equal((await admin.delete(`/api/assignment-runs/${earlier.id}`)).status, 204)
    })

    it('deletes a destination that nothing uses', async () => {
      const impact = await admin.get(`/api/universities/${createdId}/deletion-impact`)
      assert.deepEqual(impact.body, { publishedRun: null, simulations: 0, students: 0 })
      assert.equal((await admin.delete(`/api/universities/${createdId}`)).status, 204)
      assert.equal((await anonymous.get(`/api/universities/${createdId}`)).status, 404)
    })

    it('deletes a destination with the unpublished simulations and the wishes that use it', async () => {
      const { body: before } = await student.get('/api/me/wishes')
      const removed = before.wishes[1].universityId
      const runs = (await admin.get('/api/assignment-runs')).body
      const impactUrl = `/api/universities/${removed}/deletion-impact`

      assert.equal((await admin.post(`/api/assignment-runs/${runs[0].id}/publication`)).status, 200)
      assert.equal((await admin.get(impactUrl)).body.publishedRun.id, runs[0].id)
      assert.equal((await admin.delete(`/api/universities/${removed}`)).status, 409)
      await admin.delete(`/api/assignment-runs/${runs[0].id}/publication`)

      const impact = (await admin.get(impactUrl)).body
      assert.equal(impact.publishedRun, null)
      assert.equal(impact.simulations, runs.length)
      assert.ok(impact.students >= 1)
      assert.equal((await admin.delete(`/api/universities/${removed}`)).status, 204)

      assert.equal((await admin.get('/api/assignment-runs')).body.length, 0)
      assert.equal((await anonymous.get('/api/universities')).body.length, 99)
      const { body: after } = await student.get('/api/me/wishes')
      assert.deepEqual(
        after.wishes.map(({ rank }: { rank: number }) => rank),
        [1, 2, 3, 4]
      )
      assert.deepEqual(
        after.wishes.map(({ universityId }: { universityId: string }) => universityId),
        before.wishes
          .map(({ universityId }: { universityId: string }) => universityId)
          .filter((id: string) => id !== removed)
      )
    })
  })

  describe('push notifications', () => {
    it('notifies the iOS devices of students and forgets the tokens Apple rejects', async () => {
      const { notifyResultsPublished } = await import('../services/push.service.js')
      const register = (token: string, platform: string) =>
        student.post('/api/me/push-tokens', { token, platform })
      assert.equal((await register('valid-device', 'IOS')).status, 201)
      assert.equal((await register('expired-device', 'IOS')).status, 201)
      assert.equal((await register('android-device', 'ANDROID')).status, 201)

      const config = {
        origin: 'http://127.0.0.1:1',
        keyId: 'KEY',
        teamId: 'TEAM',
        bundleId: 'com.eccsys.mobility',
        privateKey: 'unused',
      }
      const notified: string[] = []
      const summary = await notifyResultsPublished(config, async (_config, deviceTokens) => {
        notified.push(...deviceTokens)
        return deviceTokens.map((deviceToken) =>
          deviceToken === 'expired-device'
            ? { deviceToken, status: 410, reason: 'Unregistered' }
            : { deviceToken, status: 200, reason: null }
        )
      })

      assert.deepEqual(notified.sort(), ['expired-device', 'valid-device'])
      assert.deepEqual(summary, { enabled: true, sent: 1, failed: 1, removed: 1 })
      const again = await register('expired-device', 'IOS')
      assert.equal(again.status, 201)
      assert.notEqual(again.body.id, undefined)
    })

    it('does nothing when APNs is not configured', async () => {
      const { notifyResultsPublished } = await import('../services/push.service.js')
      assert.deepEqual(await notifyResultsPublished(null), {
        enabled: false,
        sent: 0,
        failed: 0,
        removed: 0,
      })
    })
  })

  describe('demo data', () => {
    it('is not reloaded when the database already contains data', async () => {
      const { seedIfEmpty } = await import('../services/demoData.service.js')
      const runCount = (await admin.get('/api/assignment-runs')).body.length

      assert.equal(await seedIfEmpty(), null)
      assert.equal((await admin.get('/api/assignment-runs')).body.length, runCount)
      assert.equal((await admin.get('/api/auth/me')).status, 200)
    })
  })

  describe('session cookie', () => {
    it('is marked Secure only when the request arrives over HTTPS', async () => {
      const { buildApp } = await import('../app.js')
      const proxied = await buildApp({ logger: false, trustedProxyHops: 1 })
      const sessionCookie = async (headers: Record<string, string> = {}) => {
        const response = await proxied.inject({
          method: 'POST',
          url: '/api/auth/login',
          headers,
          payload: TEST_ADMIN,
        })
        return response.cookies.find(({ name }) => name === 'session')
      }

      assert.equal((await sessionCookie())?.secure, undefined)
      assert.equal((await sessionCookie({ 'x-forwarded-proto': 'https' }))?.secure, true)
      await proxied.close()
    })
  })

  describe('login rate limit', () => {
    it('blocks an address after too many attempts in a minute', async () => {
      const { buildApp } = await import('../app.js')
      const limited = await buildApp({ logger: false })
      const attempt = () => login(limited, STUDENT_EMAIL, 'wrong-password')

      for (let index = 0; index < 10; index += 1) {
        assert.equal((await attempt()).response.statusCode, 401)
      }
      assert.equal((await attempt()).response.statusCode, 429)
      await limited.close()
    })

    it('cannot be bypassed with a forged X-Forwarded-For header behind the proxy', async () => {
      const { buildApp } = await import('../app.js')
      const proxied = await buildApp({ logger: false, trustedProxyHops: 1 })
      const attempt = (forged: string, client: string) =>
        proxied.inject({
          method: 'POST',
          url: '/api/auth/login',
          headers: { 'x-forwarded-for': `${forged}, ${client}` },
          payload: { email: STUDENT_EMAIL, password: 'wrong-password' },
        })

      for (let index = 0; index < 10; index += 1) {
        assert.equal((await attempt(`10.0.0.${index}`, '203.0.113.9')).statusCode, 401)
      }
      assert.equal((await attempt('10.0.0.99', '203.0.113.9')).statusCode, 429)
      assert.equal((await attempt('10.0.0.99', '203.0.113.10')).statusCode, 401)
      await proxied.close()
    })
  })
})
