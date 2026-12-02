import { createHash } from 'node:crypto'

export function canonicalStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalStringify).join(',')}]`
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalStringify(entry)}`)
    return `{${entries.join(',')}}`
  }
  return JSON.stringify(value)
}

export function checksum(value: unknown) {
  return createHash('sha256').update(canonicalStringify(value)).digest('hex')
}
