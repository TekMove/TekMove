import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { CriterionValueType, EnglishScoreType } from '../generated/prisma/enums.js'
import { criterionValueIssue } from './criterion-value.js'
import { isWithinEnglishTier } from './english-tiers.js'
import { deriveStudentPassword, studentPassword } from './student-password.js'

describe('criterionValueIssue', () => {
  const gpa = { dataType: CriterionValueType.FLOAT, minValue: 0, maxValue: 4 }
  const toeic = { dataType: CriterionValueType.INTEGER, minValue: 10, maxValue: 990 }
  const project = { dataType: CriterionValueType.BOOLEAN, minValue: null, maxValue: null }

  it('accepts values of the right type inside the bounds', () => {
    assert.equal(criterionValueIssue(gpa, 3.45), null)
    assert.equal(criterionValueIssue(gpa, 4), null)
    assert.equal(criterionValueIssue(toeic, 785), null)
    assert.equal(criterionValueIssue(project, true), null)
  })

  it('rejects a wrong type', () => {
    assert.equal(criterionValueIssue(gpa, true), 'must be a number')
    assert.equal(criterionValueIssue(toeic, 785.5), 'must be an integer')
    assert.equal(criterionValueIssue(project, 1), 'must be a boolean')
  })

  it('rejects values outside the bounds', () => {
    assert.equal(criterionValueIssue(gpa, 99), 'must be at most 4')
    assert.equal(criterionValueIssue(toeic, 5), 'must be at least 10')
  })
})

describe('isWithinEnglishTier', () => {
  it('uses the same tiers for both tests', () => {
    assert.equal(isWithinEnglishTier(EnglishScoreType.TOEIC, 700, 1), true)
    assert.equal(isWithinEnglishTier(EnglishScoreType.IELTS, 5.5, 1), true)
    assert.equal(isWithinEnglishTier(EnglishScoreType.TOEIC, 850, 3), false)
    assert.equal(isWithinEnglishTier(EnglishScoreType.IELTS, 7, 4), true)
    assert.equal(isWithinEnglishTier(EnglishScoreType.IELTS, 7.5, 4), false)
  })

  it('never keeps a requirement that is above the tier, even between two tiers', () => {
    assert.equal(isWithinEnglishTier(EnglishScoreType.TOEIC, 780, 2), false)
    assert.equal(isWithinEnglishTier(EnglishScoreType.TOEIC, 780, 3), true)
    assert.equal(isWithinEnglishTier(EnglishScoreType.IELTS, 8, 5), false)
  })

  it('keeps destinations without an English requirement', () => {
    assert.equal(isWithinEnglishTier(EnglishScoreType.TOEIC, null, 1), true)
    assert.equal(isWithinEnglishTier(EnglishScoreType.TOEIC, 600, 1), true)
  })
})

describe('student passwords', () => {
  it('derives a stable password per student from the secret', () => {
    const password = deriveStudentPassword('a-secret-of-16-chars', 'student1@eccsys.com')
    assert.equal(password, deriveStudentPassword('a-secret-of-16-chars', 'Student1@ECCSYS.com'))
    assert.equal(password.length, 20)
    assert.notEqual(password, deriveStudentPassword('a-secret-of-16-chars', 'student2@eccsys.com'))
    assert.notEqual(password, deriveStudentPassword('another-secret-16', 'student1@eccsys.com'))
  })

  it('falls back to an unpredictable password without a secret', () => {
    const first = studentPassword(undefined, 'student1@eccsys.com')
    assert.notEqual(first, studentPassword(undefined, 'student1@eccsys.com'))
    assert.ok(first.length >= 20)
  })
})
