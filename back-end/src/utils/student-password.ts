import { createHmac, randomBytes } from 'node:crypto'

export function deriveStudentPassword(secret: string, email: string) {
  return createHmac('sha256', secret).update(email.toLowerCase()).digest('base64url').slice(0, 20)
}

export function studentPassword(secret: string | undefined, email: string) {
  return secret ? deriveStudentPassword(secret, email) : randomBytes(24).toString('base64url')
}
