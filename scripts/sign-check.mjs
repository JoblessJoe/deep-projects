// Prints a valid x-dshpw-user / x-dshpw-sig pair. Usage: DSH_PROJECTS_HEADER_SECRET=... node scripts/sign-check.mjs <name>
import { createHmac } from 'node:crypto'
const [name, secret] = [process.argv[2], process.env.DSH_PROJECTS_HEADER_SECRET]
if (!name || !secret) { console.error('usage: DSH_PROJECTS_HEADER_SECRET=... node scripts/sign-check.mjs <name>'); process.exit(1) }
const sig = createHmac('sha256', secret).update(`${name}\n${Math.floor(Date.now() / 60000)}`).digest('hex')
console.log(`x-dshpw-user: ${name}\nx-dshpw-sig: ${sig}`)
