# Security scan

[OWASP ZAP](https://www.zaproxy.org/) is a free tool that attacks a website to find weak spots. The scan runs against a
separate copy of Crew with its own temporary database, so the real data is never touched:

```powershell
node scripts/security-scan.mjs
```

It needs Docker Desktop with the image `ghcr.io/zaproxy/zaproxy:bare`, and takes 10 to 20 minutes. First stop `npm run preview`
if it is running, because Vite allows only one preview of a project at a time.

## Result of 24 December 2026 (ZAP 2.17.1)

| Part | High | Medium | Low | Report |
|---|---|---|---|---|
| Website | 0 | 2 | 0 | [zap-website.html](zap-website.html) |
| Website in Docker | 0 | 1 | 0 | [zap-docker.html](zap-docker.html) |
| API as a visitor | 0 | 1 | 0 | [zap-visitor.html](zap-visitor.html) |
| API as a member | 0 | 1 | 1 | [zap-member.html](zap-member.html) |
| API as the owner | 0 | 1 | 1 | [zap-owner.html](zap-owner.html) |

The script scans every part except the Docker version, which we scanned by hand in the same way, before the audit below.
All other parts were scanned after the fixes of the audit. The first scan, on 23 December, had the same result.
ZAP and our setup sent 185,715 requests to the copy of the backend. None of them caused a server error (`5xx`).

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

## Security audit of 24 December 2026

A scan only sees the running website. So the code, the settings and the Git history were read as well.

| Risk | What was wrong | What we changed |
|---|---|---|
| Medium | The backend listened on every network of the computer (`0.0.0.0:8081`), and Windows lets Java through its firewall. In a shared Wi-Fi, other people could reach the API, and Swagger too | It now listens only on this computer (`server.address=127.0.0.1`) |
| Medium | "password1" and "12345678" were accepted as new passwords. Attackers try those first | `PasswordRules` refuses common words, passwords of digits only and the own email name |
| Medium | On a computer with several users, everybody could open `.env`, which holds the database password and the key for the login tokens | `new-env.ps1` now locks the file for the owner, the administrators and Windows |
| Low | GitHub's automatic tests used building blocks by a movable name (`v7`). If somebody took one over, foreign code would run in our tests | Each one is now fixed to an exact version |
| Low | Four libraries had small updates, without known security holes | Updated |

Checked, and already right:

- **Secrets:** none in the code and none in the whole Git history. `.env` was never saved in Git.
- **Login and roles:** BCrypt hashes, short access tokens, refresh tokens that work once, and a role check on the server for
  each of the 49 endpoints. Events, polls, expenses and payments are always looked up together with their community.
- **Input:** every field has a limit. No SQL is put together from typed text. React shows all texts as plain text.
- **Limits:** logins, registrations, codes and all other requests have rate limits.
- **Headers and errors:** only our own website may call the API, only our own scripts may run, and an error answer never
  shows technical details. Swagger is off unless `.env` turns it on.
- **Database:** Crew uses a normal database user, which cannot create users or open other databases.
- **Libraries:** none of the 168 backend and 280 website libraries is in the list of known holes at [osv.dev](https://osv.dev).

Known and accepted:

- Registering with a used email says "already registered". That shows the address has an account. Only 10 tries per hour and
  address are possible.
- Crew does not check whether an email address belongs to the person who registers with it.
- After a logout, the access token would still work for up to 15 minutes. The browser forgets it at once.
- Before Crew goes on the internet, it needs HTTPS, `COOKIE_SECURE=true`, `SWAGGER_ENABLED=false` and `MAIL_MODE=smtp`.

## Limits of this scan

- A scan finds common mistakes. It cannot prove that Crew has none.
- ZAP does not know our role rules. `RoleAccessTest` checks those for every endpoint.
- The rate limits were raised in the copy. Otherwise ZAP would have been blocked after a few requests.
- New security holes in libraries become known every week. "None" is only true for the day of the check.
