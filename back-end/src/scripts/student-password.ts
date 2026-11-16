import { env } from '../config/env.js'
import { deriveStudentPassword } from '../utils/student-password.js'

const email = process.argv[2]

if (!email || !env.STUDENT_PASSWORD_SECRET) {
  console.error('Usage: npm run student:password -- <email>')
  console.error('STUDENT_PASSWORD_SECRET must be set to the value used when the data was seeded.')
  process.exit(1)
}

console.log(deriveStudentPassword(env.STUDENT_PASSWORD_SECRET, email))
