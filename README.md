# Crew

[![Tests](https://github.com/jayaswaroop12/crew/actions/workflows/ci.yml/badge.svg)](https://github.com/jayaswaroop12/crew/actions/workflows/ci.yml)

A secure website where groups of friends create communities, plan events, vote in polls and split
expenses.

Internship project: *Secure Full Stack Development of a Community and Event Management Application with JWT
Authentication and Role-Based Access Control*.

![Home page with big letters, a spinning 3D phone and four small friends](docs/screenshots/home.png)

| Dashboard | A community |
|---|---|
| ![Dashboard with a 3D friend, four numbers and the next events as cards](docs/screenshots/dashboard.png) | ![Community page with sliding cards for people, events, polls and balances](docs/screenshots/community.png) |
| **Events from all communities** | **Poll with live results** |
| ![List of events with one button for each answer](docs/screenshots/events.png) | ![Poll page with result bars](docs/screenshots/poll.png) |

<details>
<summary>More screenshots: registering, an event, members, expenses, notifications and the phone version</summary>

| | |
|---|---|
| ![Register and log in](docs/screenshots/register.png) | ![Event with attendees](docs/screenshots/event.png) |
| ![Members table with roles](docs/screenshots/members.png) | ![Expenses, balances and suggested payments](docs/screenshots/expenses.png) |
| ![Notifications](docs/screenshots/notifications.png) | <img src="docs/screenshots/phone-dashboard.png" width="200" alt="Dashboard on a phone"> <img src="docs/screenshots/phone-community.png" width="200" alt="Community page on a phone"> <img src="docs/screenshots/phone-expenses.png" width="200" alt="Expenses on a phone"> |

</details>

## Features

| Feature | State |
|---|---|
| Register, log in, stay logged in, log out | Done |
| Communities with an invite link and Owner, Admin and Member roles | Done |
| Events, answers (Going, Maybe, Can't go) and an activity feed | Done |
| Polls: one or several choices, named or anonymous, live results | Done |
| Expenses: split equally, by exact amounts or by percentages, balances, settle up with few payments | Done |
| Password reset with a 6-digit code by email | Done |
| Notifications with an unread count | Done |

## Technology

- **Backend:** Java 25, Spring Boot 4, Spring Security, JPA/Hibernate, Flyway, PostgreSQL 18
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query
- **3D:** WebGL2 without a 3D library, about 7 kB. Crew also works without 3D, and nothing moves for people who asked
  their computer for less movement
- **Tests:** JUnit 5, MockMvc and Testcontainers for the backend; Vitest and Testing Library for the frontend
- **Packaging:** Docker Compose, nginx, GitHub Actions

## Quick start with Docker

You only need [Docker Desktop](https://www.docker.com/products/docker-desktop/). In PowerShell, in the project folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\run-docker.ps1
```

The first start takes some minutes. Then Crew runs at http://localhost:3000, with its own empty database.

| Command | What it does |
|---|---|
| `.\run-docker.ps1` | Builds and starts the database, the backend and the website. Creates `.env` with random secrets if it is missing |
| `.\run-docker.ps1 logs backend` | Shows the messages of the backend, and the 6-digit codes for a new password |
| `.\run-docker.ps1 down` | Stops everything. The data stays |
| `.\run-docker.ps1 down --volumes` | Stops everything and **deletes the data** of the Docker version |

If Windows refuses a short command, put `powershell -ExecutionPolicy Bypass -File` in front of it.
On macOS or Linux, copy `.env.example` to `.env`, fill in `DB_PASSWORD` and `JWT_SECRET`, and run
`docker compose up --build --wait`.

Everything below is for working on the code, without Docker.

## Set up (once, on Windows)

You need Java 25 (Eclipse Temurin), PostgreSQL 18 and Node.js 24. The backend tests also need Docker Desktop.
Run these commands in PowerShell, in the project folder.

1. Create the database and the `.env` file with your own random secrets. It asks for your `postgres` password.

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\setup-db.ps1
   ```

2. Download the frontend libraries.

   ```powershell
   npm --prefix frontend install
   ```

## Run

Use one terminal for each command, and keep both open.

```powershell
powershell -ExecutionPolicy Bypass -File .\run-backend.ps1
```

```powershell
npm --prefix frontend run dev
```

| Address | What it is |
|---|---|
| http://localhost:5173 | The website |
| http://localhost:8081/swagger-ui | All API endpoints, ready to try |
| http://localhost:8081/api/health | Shows whether the server and the database work |

"Forgot password" needs a 6-digit code. By default no email is sent: the code is printed in the backend terminal.

To watch the database change while you use the website, run `scripts\watch-data.ps1`. It only reads.

## Send real emails (optional)

1. Turn on 2-Step Verification in your Google Account.
2. Create an App Password at https://myaccount.google.com/apppasswords.
3. Write these lines in `.env`, with the App Password without spaces. Never use your normal password.

   ```
   MAIL_MODE=smtp
   MAIL_USERNAME=your-address@gmail.com
   MAIL_PASSWORD=your-app-password
   ```

4. Restart the backend.

## Test

```powershell
powershell -ExecutionPolicy Bypass -File .\run-backend.ps1 verify
```

```powershell
npm --prefix frontend test
```

`verify` runs all backend tests in a temporary database. It fails if less than 70% of the service and security
code is tested, or if an endpoint is missing from the role tests.

To attack a separate copy of Crew with OWASP ZAP (needs Docker Desktop and 10 to 20 minutes):

```powershell
node scripts/security-scan.mjs
```

GitHub runs all tests by itself after every upload, and also starts the whole project in Docker
([ci.yml](.github/workflows/ci.yml)).

## API

49 endpoints, all under `/api`. The [access matrix](docs/access-matrix.md) shows who may use each one. While the backend
runs, http://localhost:8081/swagger-ui describes them all with examples.

| Area | Endpoints |
|---|---|
| Account | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password` |
| Me | `GET /me`, `/me/events`, `/me/polls`, `/me/balances`, `/me/notifications`, `/me/notifications/unread-count`; `PUT /me/notifications/{id}/read`, `/me/notifications/read-all` |
| Communities | `GET`, `POST /communities`; `GET`, `DELETE /communities/{id}`; `POST /communities/{id}/invite-code`; `GET /invites/{code}`; `POST /invites/{code}/join` |
| Members | `GET /communities/{id}/members`; `PATCH`, `DELETE /communities/{id}/members/{memberId}`; `DELETE /communities/{id}/members/me` |
| Events | `GET`, `POST /communities/{id}/events`; `GET`, `PUT`, `DELETE /communities/{id}/events/{eventId}`; `PUT .../rsvp`; `GET .../rsvps`; `GET /communities/{id}/activity` |
| Polls | `GET`, `POST /communities/{id}/polls`; `GET`, `PUT`, `DELETE /communities/{id}/polls/{pollId}`; `PUT .../vote` |
| Expenses | `GET`, `POST /communities/{id}/expenses`; `GET`, `PUT`, `DELETE /communities/{id}/expenses/{expenseId}`; `GET /communities/{id}/balances`; `GET`, `POST /communities/{id}/settlements`; `DELETE /communities/{id}/settlements/{settlementId}` |
| Health | `GET /health` |

Every error has the same form: `timestamp`, `status`, `error`, `message`, `path` and `fieldErrors`.

## Folders

| Folder | What is inside |
|---|---|
| `backend` | The server: controllers, services, repositories, security and database migrations |
| `frontend` | The website ([more about it](frontend/README.md)) |
| `docs` | [User manual](docs/user-manual.docx), [demo walkthrough](docs/demo-walkthrough.md), [project summary](docs/committee-summary.docx), [committee questions](docs/committee-questions.md), [access matrix](docs/access-matrix.md), [ER diagram](docs/er-diagram.md), [security scan](docs/security/README.md) and the Month 1 documents |
| `scripts` | Database setup, the live data viewer, fresh dates for the demo data and the security scan |
| `compose.yaml` | Describes the three Docker containers |

## Security in short

- Passwords are stored only as BCrypt hashes. New ones that are easy to guess are refused.
- The access token lasts 15 minutes and stays in the browser's memory. The refresh token lasts 7 days, works once
  and is kept in a cookie that JavaScript cannot read.
- The server checks the login and the role on every request. Hiding a button is only for convenience.
- Login, registration, token renewal and password codes have rate limits. After 10 wrong passwords, one account must
  wait, no matter where the tries come from. All other requests are limited too: 300 per minute and user.
- Requests above 100 KB, texts with harmful invisible characters and impossible dates are refused.
- Security events (failed logins, refused access, role changes and more) are written to an audit log for 90 days.
- The finished website tells the browser to run only our own scripts (Content Security Policy).
- On your computer, the backend answers only to your computer, not to others in the same network.
- The code was audited, and the website and the API are scanned with OWASP ZAP ([results](docs/security/README.md)).
- A code for a new password works once, for 15 minutes. Only a keyed hash (HMAC) of it is stored.
- Only the person who receives money can confirm a payment. The server calculates every share, without losing a paisa.
- In Docker, the programs run without administrator rights and cannot change their own files. Only nginx can be reached
  from outside, and only from the same computer.
- Secrets are in `.env`, which Git ignores. [.env.example](.env.example) shows what it needs.

## Before putting Crew on the internet

- Use HTTPS, and set `COOKIE_SECURE=true`. The Docker version is for one computer and has no HTTPS yet.
- Set `FRONTEND_ORIGIN` to the real address, and leave `SWAGGER_ENABLED` out.
- Set `MAIL_MODE=smtp`, so that people really receive their codes.
