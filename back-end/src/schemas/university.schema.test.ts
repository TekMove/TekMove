import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import dataset from '../../universities.json' with { type: 'json' }
import { slugify } from '../utils/slug.js'
import { createPhotoBody, createUniversityBody } from './university.schema.js'

describe('university creation body', () => {
  const photo = {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Stadtbild_M%C3%BCnchen.jpg',
    credit: 'https://commons.wikimedia.org/wiki/File:Stadtbild_München.jpg',
    alt: 'Vue de Munich',
    author: 'Auteur',
    license: 'CC BY-SA 4.0',
  }

  it('accepts every destination of the dataset, each with its own page address', () => {
    for (const university of dataset.universities) {
      const parsed = createUniversityBody.safeParse(university)
      assert.ok(parsed.success, `${university.name}: ${parsed.error?.message}`)
    }
    const slugs = new Set(dataset.universities.map(({ name }) => slugify(name)))
    assert.equal(slugs.size, dataset.universities.length)
  })

  it('accepts a Wikimedia Commons photo whatever the encoding of its file name', () => {
    assert.ok(createPhotoBody.safeParse(photo).success)
  })

  it('accepts a photo from any site when it is sourced', () => {
    const elsewhere = {
      ...photo,
      url: 'https://images.example.org/campus/munich.jpg?w=1600',
      credit: 'https://www.example.org/photos/munich',
    }
    assert.ok(createPhotoBody.safeParse(elsewhere).success)
  })

  it('refuses a photo without a secure link, its source page, author, licence or alternative', () => {
    const elsewhere = {
      ...photo,
      url: 'https://images.example.org/munich.jpg',
      credit: 'https://www.example.org/photos/munich',
    }
    const refused = [
      { ...elsewhere, url: 'http://images.example.org/munich.jpg' },
      { ...elsewhere, url: 'https://localhost/munich.jpg' },
      { ...elsewhere, url: 'data:image/png;base64,AAAA' },
      { ...elsewhere, credit: undefined },
      { ...elsewhere, credit: 'javascript:alert(1)' },
      { ...elsewhere, credit: elsewhere.url },
      { ...elsewhere, author: undefined },
      { ...elsewhere, license: '' },
      { ...elsewhere, alt: '   ' },
    ]
    for (const body of refused) {
      assert.equal(createPhotoBody.safeParse(body).success, false, JSON.stringify(body))
    }
  })

  it('checks that a Wikimedia Commons photo and its page are the same file', () => {
    const refused = [
      { ...photo, url: 'https://images.example.org/munich.jpg' },
      {
        ...photo,
        url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Stadtbild_M%C3%BCnchen.jpg',
      },
      { ...photo, credit: 'https://www.example.org/photos/munich' },
      { ...photo, credit: 'https://commons.wikimedia.org/wiki/File:Other.jpg' },
      { ...photo, credit: 'https://commons.wikimedia.org/wiki/File:%E0%A4%A' },
    ]
    for (const body of refused) {
      assert.equal(createPhotoBody.safeParse(body).success, false, JSON.stringify(body))
    }
  })
})

describe('slugify', () => {
  it('gives the page address of a destination, as the website does', () => {
    assert.equal(
      slugify('École Polytechnique Fédérale de Lausanne (EPFL)'),
      'ecole-polytechnique-federale-de-lausanne-epfl'
    )
    assert.equal(slugify('  University of Tokyo! '), 'university-of-tokyo')
    assert.equal(slugify('!!!'), '')
  })
})
