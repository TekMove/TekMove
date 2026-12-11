import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { englishLevelGap, meetsEnglishRequirement, toCefrLevel } from './english.js'

describe('toCefrLevel', () => {
  it('maps TOEIC scores with the ETS grid', () => {
    assert.equal(toCefrLevel({ type: 'TOEIC', score: 700 }), 'B1')
    assert.equal(toCefrLevel({ type: 'TOEIC', score: 785 }), 'B2')
    assert.equal(toCefrLevel({ type: 'TOEIC', score: 990 }), 'C1')
    assert.equal(toCefrLevel({ type: 'TOEIC', score: 100 }), 'A1')
  })

  it('maps IELTS bands with the IELTS grid', () => {
    assert.equal(toCefrLevel({ type: 'IELTS', score: 5.5 }), 'B2')
    assert.equal(toCefrLevel({ type: 'IELTS', score: 6.5 }), 'B2')
    assert.equal(toCefrLevel({ type: 'IELTS', score: 7 }), 'C1')
    assert.equal(toCefrLevel({ type: 'IELTS', score: 9 }), 'C2')
  })
})

describe('meetsEnglishRequirement', () => {
  it('compares raw scores when the test is the same', () => {
    assert.equal(
      meetsEnglishRequirement([{ type: 'IELTS', score: 6 }], { type: 'IELTS', score: 6.5 }),
      false
    )
    assert.equal(
      meetsEnglishRequirement([{ type: 'TOEIC', score: 800 }], { type: 'TOEIC', score: 800 }),
      true
    )
  })

  it('compares CEFR levels when the tests differ', () => {
    assert.equal(
      meetsEnglishRequirement([{ type: 'TOEIC', score: 800 }], { type: 'IELTS', score: 6.5 }),
      true
    )
    assert.equal(
      meetsEnglishRequirement([{ type: 'TOEIC', score: 700 }], { type: 'IELTS', score: 6.5 }),
      false
    )
    assert.equal(
      meetsEnglishRequirement([{ type: 'IELTS', score: 7 }], { type: 'TOEIC', score: 900 }),
      true
    )
  })

  it('accepts anyone when no score is required and nobody without a score otherwise', () => {
    assert.equal(meetsEnglishRequirement([], { type: 'IELTS', score: null }), true)
    assert.equal(meetsEnglishRequirement([], { type: 'IELTS', score: 5.5 }), false)
  })
})

describe('englishLevelGap', () => {
  it('is 0 when the requirement is met or when no score is required', () => {
    assert.equal(englishLevelGap([{ type: 'TOEIC', score: 800 }], { type: 'TOEIC', score: 800 }), 0)
    assert.equal(englishLevelGap([], { type: 'IELTS', score: null }), 0)
  })

  it('counts the missing CEFR levels, at least 1 when the requirement is not met', () => {
    assert.equal(englishLevelGap([{ type: 'TOEIC', score: 700 }], { type: 'IELTS', score: 7 }), 2)
    assert.equal(englishLevelGap([{ type: 'TOEIC', score: 790 }], { type: 'TOEIC', score: 800 }), 1)
    assert.equal(englishLevelGap([], { type: 'IELTS', score: 6.5 }), 4)
  })
})
