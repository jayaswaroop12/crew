# Crew

A secure website where groups of friends create communities, plan events, vote in polls and split
expenses.

Internship project: *Secure Full Stack Development of a Community and Event Management Application with JWT
Authentication and Role-Based Access Control*.

## Features

| Feature | State |
|---|---|
| Register, log in, stay logged in, log out | Done |
| Communities with an invite link and Owner, Admin and Member roles | Done |
| Events, answers (Going, Maybe, Can't go) and an activity feed | Done |
| Polls: one or several choices, named or anonymous, live results | Done |
| Expenses: split equally, by exact amounts or by percentages, balances, settle up with few payments | Done |
| Email verification and password reset with 6-digit codes | Done |
| Notifications with an unread count | Done |

## Technology

- **Backend:** Java 25, Spring Boot 4, Spring Security, JPA/Hibernate, Flyway, PostgreSQL 18
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query
- **Tests:** JUnit 5, MockMvc and Testcontainers for the backend; Vitest and Testing Library for the frontend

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

New accounts need a 6-digit code. By default no email is sent: the code is printed in the backend terminal.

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

## Folders

| Folder | What is inside |
|---|---|
| `backend` | The server: controllers, services, repositories, security and database migrations |
| `frontend` | The website ([more about it](frontend/README.md)) |
| `docs` | [Access matrix](docs/access-matrix.md), [ER diagram](docs/er-diagram.md), [committee questions](docs/committee-questions.md), [security scan](docs/security/README.md) and the Month 1 documents |
| `scripts` | Database setup, the live data viewer and the security scan |

## Security in short

- Passwords are stored only as BCrypt hashes.
- The access token lasts 15 minutes and stays in the browser's memory. The refresh token lasts 7 days, works once
  and is kept in a cookie that JavaScript cannot read.
- The server checks the login and the role on every request. Hiding a button is only for convenience.
- Login, registration, token renewal and all email codes have rate limits. After 10 wrong passwords, one account must
  wait, no matter where the tries come from. All other requests are limited too: 300 per minute and user.
- Requests above 100 KB, texts with harmful invisible characters and impossible dates are refused.
- Security events (failed logins, refused access, role changes and more) are written to an audit log for 90 days.
- The finished website tells the browser to run only our own scripts (Content Security Policy).
- The website and the API are scanned with OWASP ZAP ([results](docs/security/README.md)).
- Nobody can log in before proving their email address. Only a keyed hash (HMAC) of each code is stored.
- Only the person who receives money can confirm a payment. The server calculates every share, without losing a paisa.
- Secrets are in `.env`, which Git ignores. [.env.example](.env.example) shows what it needs.
