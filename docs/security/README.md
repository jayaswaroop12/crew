# Security scan

[OWASP ZAP](https://www.zaproxy.org/) is a free tool that attacks a website to find weak spots. The scan runs against a
separate copy of Crew with its own temporary database, so the real data is never touched:

```powershell
node scripts/security-scan.mjs
```

It needs Docker Desktop with the image `ghcr.io/zaproxy/zaproxy:bare`, and takes 10 to 20 minutes. First stop `npm run preview`
if it is running, because Vite allows only one preview of a project at a time.

## Result of 23 December 2026 (ZAP 2.17.1)

| Part | High | Medium | Low | Report |
|---|---|---|---|---|
| Website | 0 | 2 | 0 | [zap-website.html](zap-website.html) |
| Website in Docker | 0 | 1 | 0 | [zap-docker.html](zap-docker.html) |
| API as a visitor | 0 | 1 | 0 | [zap-visitor.html](zap-visitor.html) |
| API as a member | 0 | 1 | 1 | [zap-member.html](zap-member.html) |
| API as the owner | 0 | 1 | 1 | [zap-owner.html](zap-owner.html) |

The script scans every part except the Docker version, which we scanned by hand in the same way.
The two website parts were scanned again on 24 December 2026, after the new "Spin" design, with the same result.
ZAP and our setup sent 204,572 requests to the copy of the backend. None of them caused a server error (`5xx`).

## What the first scan led to

| Finding | What we did |
|---|---|
| An invisible `NUL` character in a text made the server answer `500`, because PostgreSQL cannot store it | All texts are now checked in one place. Harmful invisible characters get a `400` (`SafeTextDeserializer`) |
| A broken address such as `/api/me/notifications?=` also gave `500` | It now gets a `400` (`GlobalExceptionHandler`) |
| A plain number such as `20000000000` was accepted as a date (the year 2603). While checking this, we found that the year 999999999 gave `500` | Only real dates with a four-digit year are accepted (`StrictDateDeserializers`) |
| "Path Traversal" (reading files of the server), high risk with low confidence | False alarm, see below |

**Why "Path Traversal" was a false alarm.** One of ZAP's attacks sends the last number of an address as a value. In
`/communities/1/events/1` it replaced a 1 by a 1, and later it sent the event number `2000` as the budget. Both are
normal requests, so the server accepted them, and ZAP took that for a successful attack. Crew's code never opens a file,
so there is nothing to reach this way. We did not switch the rule off. The test data now has different, longer numbers.
The last alarm of this kind was the number accepted as a date, and that one was worth fixing.

## What is left, and why

| Finding | Why it stays |
|---|---|
| HTTP Only Site (medium) | On this computer Crew runs without HTTPS. A public server must use HTTPS and `COOKIE_SECURE=true` |
| CSP: style-src unsafe-inline (medium) | Our dialogs and messages set styles while the page runs. Scripts are not affected: only our own script files may run |
| Cross Site Scripting Weakness in a JSON response (low) | ZAP saved `<script>` as a community name and got it back as data. React shows it as plain text and never runs it |

The other findings are information only.

## Limits of this scan

- A scan finds common mistakes. It cannot prove that Crew has none.
- ZAP does not know our role rules. `RoleAccessTest` checks those for every endpoint.
- The rate limits were raised in the copy. Otherwise ZAP would have been blocked after a few requests.
- The 114 libraries of the backend were compared with the public list at [osv.dev](https://osv.dev), and those of the
  website with `npm audit`. Neither knew of a security hole on that day.
