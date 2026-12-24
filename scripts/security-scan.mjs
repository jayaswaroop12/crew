// Attacks a separate copy of Crew with OWASP ZAP and saves the reports in docs/security.
// It never touches crew_db: the copy has its own temporary database, which is deleted at the end.
// Needs Docker Desktop. Run from the project folder: node scripts/security-scan.mjs
// To run only some parts: node scripts/security-scan.mjs website owner

import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = join(dirname(fileURLToPath(import.meta.url)), '..')
const work = join(project, '.scan', 'zap') // settings, logs and reports of the last scan. Git ignores this folder
const reports = join(project, 'docs', 'security')
const zapImage = 'ghcr.io/zaproxy/zaproxy:bare'
const database = 'crew-scan-db'
const api = 'http://localhost:8082'
// Inside a Docker container, "localhost" is the container itself. This name means our computer.
const apiForZap = 'http://host.docker.internal:8082'
const siteForZap = 'http://host.docker.internal:4173'
const allParts = ['website', 'visitor', 'member', 'owner']
const parts = process.argv.length > 2 ? process.argv.slice(2) : allParts
if (parts.some((part) => !allParts.includes(part))) throw new Error(`Choose from: ${allParts.join(', ')}`)

const programs = [] // everything we start, so that we can stop it again
const run = (command, args, options = {}) => execFileSync(command, args, { encoding: 'utf8', ...options })
const sql = (text) => run('docker', ['exec', database, 'psql', '-U', 'postgres', '-Atc', text])

function start(name, command, args, options) {
  const log = openSync(join(work, `${name}.log`), 'w')
  programs.push(spawn(command, args, { stdio: ['ignore', log, log], ...options }))
}

async function waitFor(name, check) {
  for (let second = 0; second < 90; second++) {
    if (await Promise.resolve().then(check).catch(() => false)) return
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error(`${name} did not start. See the log files in ${work}`)
}

/** Calls our own API and stops with an error if the answer is not a success. */
async function call(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }
  const response = await fetch(api + path, { method, headers, body: body && JSON.stringify(body) })
  if (!response.ok) throw new Error(`${method} ${path} gave ${response.status}: ${await response.text()}`)
  return response.status === 204 ? null : response.json()
}

async function startCopy() {
  rmSync(work, { recursive: true, force: true }) // what the last scan left behind
  mkdirSync(work, { recursive: true })
  console.log('Building the backend and the website...')
  const powershell = (args) => run('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ...args])
  powershell([join(project, 'run-backend.ps1'), '-q', '-DskipTests', 'package'])
  const vite = join(project, 'frontend', 'node_modules', 'vite', 'bin', 'vite.js')
  const siteEnv = { ...process.env, VITE_API_URL: api, __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS: 'host.docker.internal' }
  const site = { cwd: join(project, 'frontend'), env: siteEnv }
  run(process.execPath, [vite, 'build', '--outDir', join(work, 'site'), '--logLevel', 'error'], site)

  console.log('Starting a copy with an empty database...')
  const password = randomBytes(24).toString('hex')
  run('docker', ['run', '-d', '--rm', '--name', database, '-e', 'POSTGRES_PASSWORD', '-p', '127.0.0.1:55432:5432',
    'postgres:18-alpine'], { env: { ...process.env, POSTGRES_PASSWORD: password } })
  // Over the network, because the database also starts once for its own setup, without a network
  await waitFor('The database', () => {
    run('docker', ['exec', database, 'pg_isready', '-q', '-h', '127.0.0.1', '-U', 'postgres'], { stdio: 'ignore' })
    return true
  })

  const jdks = join(process.env.ProgramFiles, 'Eclipse Adoptium')
  const java = join(jdks, readdirSync(jdks).filter((name) => name.startsWith('jdk-25')).sort().at(-1), 'bin', 'java.exe')
  const target = join(project, 'backend', 'target')
  const jar = join(target, readdirSync(target).find((name) => name.endsWith('.jar')))
  const limits = ['login-per-minute', 'register-per-hour', 'refresh-per-minute', 'check-code-per-minute',
    'send-code-per-hour', 'wrong-passwords-per-account', 'requests-per-minute']
  start('backend', java, ['-Xmx512m', '-jar', jar,
    '--app.jwt.access-token-lifetime=6h', // longer than the scan
    // Writes down every request, to see what ZAP really reached
    '--server.tomcat.accesslog.enabled=true', `--server.tomcat.accesslog.directory=${work}`,
    ...limits.map((name) => `--app.rate-limit.${name}=1000000`), // otherwise ZAP would only see "too many requests"
  ], {
    cwd: work, // there is no .env in this folder, so the real settings cannot be used by accident
    env: {
      ...process.env, DB_URL: 'jdbc:postgresql://localhost:55432/postgres', DB_USERNAME: 'postgres',
      DB_PASSWORD: password, JWT_SECRET: randomBytes(32).toString('base64'), SERVER_PORT: '8082',
      MAIL_MODE: 'console', SWAGGER_ENABLED: 'true', FRONTEND_ORIGIN: 'http://localhost:4173',
    },
  })
  start('website', process.execPath,
    [vite, 'preview', '--host', '127.0.0.1', '--port', '4173', '--outDir', join(work, 'site')], site)
  await waitFor('The backend', async () => (await fetch(`${api}/api/health`)).ok)
  await waitFor('The website', async () => (await fetch('http://127.0.0.1:4173')).ok)
}

/** Creates people and sample data, because an empty website has little to attack. */
async function createData() {
  // One of ZAP's attacks sends the last number of an address as a value. If community 1 also has an event 1, or if
  // the number is a valid amount of money, that is a normal request, but ZAP reports it as a successful attack.
  // So everything gets a different number, with 11 digits: one more than an amount may have.
  const tables = ['communities', 'events', 'polls', 'poll_options', 'expenses', 'settlements', 'notifications']
  tables.forEach((table, i) => sql(`ALTER TABLE ${table} ALTER COLUMN id RESTART WITH ${(i + 1) * 10_000_000_000}`))

  const password = randomBytes(12).toString('hex')
  const people = {}
  for (const name of ['owner', 'member', 'target', 'spare']) {
    const email = `${name}@example.com`
    const { id } = await call('POST', '/api/auth/register', { name, email, password, confirmPassword: password })
    people[name] = { id, email, password }
  }
  sql('UPDATE users SET email_verified = true')
  for (const person of Object.values(people)) person.token = (await call('POST', '/api/auth/login', person)).accessToken

  const { owner, member, target, spare } = people
  const as = (person) => (method, path, body) => call(method, path, body, person.token)
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  const bodies = {
    community: { name: 'Trekkers', description: 'Weekend treks' },
    event: { title: 'Trek', description: 'Bring water', venue: 'Hill', eventDate: tomorrow, budget: 500 },
    poll: { question: 'Where to?', options: ['Goa', 'Ooty'], multipleChoice: false, anonymous: false, deadline: tomorrow },
    expense: { title: 'Dinner', amount: 100, paidById: owner.id, expenseDate: '2026-12-01', splitType: 'EQUAL',
      shares: [{ userId: owner.id }, { userId: member.id }] },
  }
  // "keep" is attacked with GET, POST and PUT. "lose" is a second set that DELETE may destroy.
  const sets = {}
  for (const name of ['keep', 'lose']) {
    const community = await as(owner)('POST', '/api/communities', bodies.community)
    for (const person of [member, target, spare]) await as(person)('POST', `/api/invites/${community.inviteCode}/join`)
    const inside = `/api/communities/${community.id}`
    const event = await as(owner)('POST', `${inside}/events`, bodies.event)
    const poll = await as(owner)('POST', `${inside}/polls`, bodies.poll)
    const expense = await as(owner)('POST', `${inside}/expenses`, bodies.expense)
    const payment = { fromUserId: member.id, toUserId: owner.id, amount: 1 }
    const settlement = await as(owner)('POST', `${inside}/settlements`, payment)
    sets[name] = { id: community.id, code: community.inviteCode, eventId: event.id, pollId: poll.id,
      optionId: poll.options[0].id, expenseId: expense.id, settlementId: settlement.id, notificationId: 70_000_000_000 }
  }
  sets.keep.memberId = target.id
  sets.lose.memberId = spare.id
  return { people, sets, bodies }
}

/** Puts real ids and valid examples into the API description, so ZAP reaches the code behind the checks. */
function describeApi(original, { people, sets, bodies }) {
  const { email, password } = people.target
  const code = '123456'
  const examples = {
    CreateCommunityRequest: bodies.community, EventRequest: bodies.event, PollRequest: bodies.poll,
    ExpenseRequest: bodies.expense, VoteRequest: { optionIds: [sets.keep.optionId] }, RsvpRequest: { status: 'GOING' },
    SettlementRequest: { fromUserId: people.member.id, toUserId: people.owner.id, amount: 1 },
    ChangeRoleRequest: { role: 'MEMBER' }, EmailRequest: { email }, LoginRequest: { email, password },
    RegisterRequest: { name: 'New', email: 'new@example.com', password, confirmPassword: password },
    VerifyEmailRequest: { email, code }, ResetPasswordRequest: { email, code, password, confirmPassword: password },
  }
  const paths = {}
  for (const [path, methods] of Object.entries(original.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      const values = method === 'delete' ? sets.lose : sets.keep
      const realPath = path.replace(/\{(\w+)}/g, (_, name) => {
        if (values[name] === undefined) throw new Error(`No value for {${name}} in ${path}`)
        return values[name]
      })
      const parameters = operation.parameters?.filter((parameter) => parameter.in === 'query')
      const content = operation.requestBody?.content['application/json']
      if (content) {
        const schema = content.schema.$ref.split('/').at(-1)
        if (!examples[schema]) throw new Error(`No example for ${schema}`)
        content.example = examples[schema]
      }
      paths[realPath] = { ...paths[realPath], [method]: { ...operation, parameters } }
    }
  }
  return { ...original, paths, servers: [{ url: apiForZap }] }
}

/** Writes the ZAP plan of one part and runs it in a container. JSON is also valid YAML, which ZAP expects. */
function scan(part, token, description) {
  const isSite = part === 'website'
  const url = isSite ? siteForZap : apiForZap
  if (!isSite) writeFileSync(join(work, `${part}-api.json`), JSON.stringify(description))
  const inWork = (name) => `/zap/wrk/${name}`
  const login = { description: 'login', matchType: 'req_header', matchString: 'Authorization', matchRegex: false,
    replacementString: `Bearer ${token}` }
  const report = (template, reportFile) => ({
    type: 'report', parameters: { template, reportDir: '/zap/wrk', reportFile, reportTitle: `Crew security scan: ${part}` },
  })
  const plan = {
    env: {
      contexts: [{ name: 'crew', urls: [url], includePaths: [`${url}.*`] }],
      parameters: { failOnError: true, progressToStdout: true },
    },
    jobs: [
      ...(token ? [{ type: 'replacer', parameters: { deleteAllRules: true }, rules: [login] }] : []),
      isSite
        ? { type: 'spider', parameters: { context: 'crew', url, maxDuration: 2 } }
        : { type: 'openapi', parameters: { apiFile: inWork(`${part}-api.json`), targetUrl: url, context: 'crew' } },
      { type: 'passiveScan-wait', parameters: { maxDuration: 5 } },
      { type: 'activeScan-config',
        inputVectors: { urlPath: true, urlQueryStringAndDataDrivenNodes: { enabled: true, addParam: true },
          postData: { enabled: true, json: { enabled: true, scanNullValues: true } }, cookieData: { enabled: true } } },
      { type: 'activeScan', parameters: { context: 'crew', maxScanDurationInMins: 30, threadPerHost: 6 } },
      report('traditional-json', `${part}.json`),
      report('traditional-html', `${part}.html`),
    ],
  }
  writeFileSync(join(work, `${part}-plan.yaml`), JSON.stringify(plan, null, 2))
  console.log(`Attacking as ${part}. This takes some minutes...`)
  const started = Date.now()
  const zap = ['zap.sh', '-Xmx1g', '-cmd', '-silent', '-autorun', inWork(`${part}-plan.yaml`)]
  const output = run('docker', ['run', '--rm', '-v', `${work}:/zap/wrk:rw`, zapImage, ...zap], { maxBuffer: 1e8 })
  writeFileSync(join(work, `${part}-zap.log`), output)

  const alerts = JSON.parse(readFileSync(join(work, `${part}.json`), 'utf8')).site.flatMap((found) => found.alerts)
  console.log(`  ${Math.round((Date.now() - started) / 1000)} seconds, ${alerts.length} kinds of findings`)
  for (const { riskdesc, name, count } of alerts) console.log(`  - ${riskdesc}: ${name} (${count})`)
  mkdirSync(reports, { recursive: true })
  copyFileSync(join(work, `${part}.html`), join(reports, `zap-${part}.html`))
  return alerts.filter((alert) => alert.riskcode === '3').length
}

let highRisks = 0
let serverErrors = 0
try {
  await startCopy()
  const data = await createData()
  const response = await fetch(`${api}/v3/api-docs`)
  const original = await response.text()
  for (const part of parts) {
    highRisks += scan(part, data.people[part]?.token, describeApi(JSON.parse(original), data))
  }
  const accessLog = readdirSync(work).find((name) => name.startsWith('access_log'))
  const answers = readFileSync(join(work, accessLog), 'utf8').split('\n').filter(Boolean)
  serverErrors = answers.filter((line) => / 5\d\d \S+$/.test(line.trim())).length // our own code crashed
  console.log(`\n${answers.length} requests to the backend, ${serverErrors} server errors`)
  console.log(`High-risk findings: ${highRisks}. Reports: ${reports}`)
  console.log(`Log files of this scan: ${work}`)
} finally {
  for (const program of programs) program.kill()
  try { run('docker', ['stop', database]) } catch { /* it was never started */ }
}
process.exitCode = highRisks + serverErrors > 0 ? 1 : 0
