import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import dataset from '../../universities.json' with { type: 'json' }
import { Continent, EnglishScoreType } from '../generated/prisma/enums.js'
import {
  generateStudents,
  SCENARIO_NAMES,
  WISH_COUNT,
  type GeneratorUniversity,
  type ScenarioName,
} from './students-generator.js'

const universities: GeneratorUniversity[] = dataset.universities.map((university) => ({
  id: university.name,
  name: university.name,
  continent: university.continent as Continent,
  minGpa: university.minGpa,
  requiredEnglishLevelType: university.requiredEnglishLevelType as EnglishScoreType,
  requiredEnglishLevelScore: university.requiredEnglishLevelScore,
}))

const generate = (seed: number, scenario: ScenarioName = 'BASELINE', count = 1000) =>
  generateStudents({ seed, count, universities, scenario })

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

describe('students generator', () => {
  it('produces exactly the same students for the same seed', () => {
    for (const scenario of SCENARIO_NAMES) {
      assert.deepEqual(generate(42, scenario), generate(42, scenario))
    }
  })

  it('does not depend on the order in which universities are provided', () => {
    assert.deepEqual(
      generateStudents({ seed: 7, count: 200, universities: [...universities].reverse() }),
      generate(7, 'BASELINE', 200)
    )
  })

  it('produces different students for another seed', () => {
    assert.notDeepEqual(generate(42), generate(43))
  })

  it('keeps the first students identical when more are generated', () => {
    assert.deepEqual(generate(42, 'BASELINE', 300).slice(0, 100), generate(42, 'BASELINE', 100))
  })

  it('generates valid profiles with five distinct ordered wishes', () => {
    const students = generate(42)
    const ids = new Set(universities.map(({ id }) => id))

    assert.equal(students.length, 1000)
    assert.equal(new Set(students.map(({ email }) => email)).size, 1000)
    for (const student of students) {
      assert.ok(student.gpa >= 2 && student.gpa <= 4, `gpa ${student.gpa}`)
      assert.ok(Number.isInteger(student.associativeSkill))
      assert.ok(student.associativeSkill >= 0 && student.associativeSkill <= 5)
      if (student.englishTest === EnglishScoreType.TOEIC) {
        assert.ok(student.englishScore >= 10 && student.englishScore <= 990)
        assert.equal(student.englishScore % 5, 0)
      } else {
        assert.ok(student.englishScore >= 0 && student.englishScore <= 9)
        assert.equal((student.englishScore * 2) % 1, 0)
      }
      assert.equal(student.wishes.length, WISH_COUNT)
      assert.equal(new Set(student.wishes).size, WISH_COUNT)
      assert.ok(student.wishes.every((universityId) => ids.has(universityId)))
    }
  })

  it('follows realistic distributions', () => {
    const students = generate(42)
    const toeic = students.filter(({ englishTest }) => englishTest === EnglishScoreType.TOEIC)

    assert.ok(Math.abs(mean(students.map(({ gpa }) => gpa)) - 3.3) < 0.05)
    assert.ok(Math.abs(toeic.length / students.length - 0.75) < 0.05)
    assert.ok(Math.abs(mean(toeic.map(({ englishScore }) => englishScore)) - 815) < 15)
    assert.ok(students.some(({ associativeSkill }) => associativeSkill === 5))
    assert.ok(students.some(({ gpa }) => gpa >= 3.8))
  })

  it('applies the tension scenarios', () => {
    const baseline = generate(42)
    const toeicMean = (students: typeof baseline) =>
      mean(
        students
          .filter(({ englishTest }) => englishTest === EnglishScoreType.TOEIC)
          .map(({ englishScore }) => englishScore)
      )
    const northAmerica = new Set(
      universities
        .filter(({ continent }) => continent === Continent.NORTH_AMERICA)
        .map(({ id }) => id)
    )
    const firstWishesInNorthAmerica = (students: typeof baseline) =>
      students.filter(({ wishes }) => northAmerica.has(wishes[0])).length

    assert.ok(toeicMean(generate(42, 'LOW_ENGLISH')) < toeicMean(baseline) - 60)
    assert.ok(
      mean(generate(42, 'LOW_GPA').map(({ gpa }) => gpa)) <
        mean(baseline.map(({ gpa }) => gpa)) - 0.2
    )
    assert.ok(
      firstWishesInNorthAmerica(generate(42, 'OVERSUBSCRIBED')) >
        firstWishesInNorthAmerica(baseline) * 2
    )
  })
})
