# Crew - Project Guide for Claude

**Title:** Secure Full Stack Development of a Community and Event Management Application with JWT
Authentication and Role-Based Access Control.
Re-engineers a group hangout app, "Crew", into a secure website where friends create communities,
plan events, RSVP, run polls and split expenses. It must be a real working website, not a prototype.

**User:** beginner CSE student on an internship. Knows HTML, CSS, JavaScript, SQL and React basics;
BEGINNER in Java and Spring Boot. Explain simply and build step by step.

**Dates:** Day 1 = Tue 22 Dec 2026. Final deadline = Fri 22 Jan 2027. Month 1 documents
(requirements, user stories, backlog) due around 3 Jan 2027.

## How to work (mandatory)
1. Work in DAYS. Do one numbered day or day-group at a time. Never start the next until the user says "next".
2. At the start of each day show a short PLAN (files, endpoints or pages, what each does).
   STOP and WAIT for approval before writing any code.
3. After approval, build in small steps. The first time a Java or Spring concept appears (annotations
   like `@RestController`, `@Entity`, `@Service`, dependency injection, JPA, filters, beans), explain it
   in 2-3 simple lines. Add simple comments in code. Keep replies short.
4. After building, test it yourself (curl or Swagger, tests, or browser), show the results, and say
   exactly how to run and test it on the user's computer.
5. At the end of each day give a 5-line summary for the committee and make a Git commit with a
   meaningful message.
6. TOOLS: check what is installed first; never reinstall a working tool. If one is missing, say in one
   line what it is and why it is needed, install it (winget where possible) and verify the version.
   If it cannot be automated (admin rights, manual download), give simple step-by-step instructions.
7. Never put passwords or secrets in code. Use environment variables, a gitignored `.env`, and `.env.example`.
8. If something fails, explain the error simply and give the fix, not just a retry.
9. UI FIRST: the UI design is NOT approved yet. Write no frontend code until the user says "UI approved"
   and pastes the design (the empty Vite shell on Day 1 is the only exception). Backend days do not need the UI.
10. Do not read or rewrite files not needed for the current task. Do not repeat long explanations.
    Keep every reply as short as possible.

## Computer
Windows 64-bit. Use PowerShell commands and Windows paths. Prefer winget.

## Tech stack (matches the signed proposal, do not change)
- Backend: Java + Spring Boot (Maven, via wrapper `mvnw`), Spring Web, Spring Security, Spring Data JPA
  (Hibernate), Bean Validation, Flyway, springdoc OpenAPI (Swagger), Lombok optional
- Java 25 and Spring Boot 4 preferred, newest stable compatible versions; Java 21+ acceptable
- Database: PostgreSQL
- Frontend: React + TypeScript + Vite + Tailwind CSS + shadcn/ui, TanStack Query, React Hook Form + Zod, react-router
- Testing: JUnit 5, Mockito, Spring Security Test (MockMvc); Testcontainers only if Docker is installed
- DevOps: Git, Docker and Docker Compose, GitHub Actions
- Editor: VS Code with the Java extension pack (Spring Tools Suite also possible)
- Package: `com.example.crew`. Folders: `backend` and `frontend` in the project root.

## Professional standards
### Backend
- Layers: controller, service, repository, entity, dto, config, security, exception. No business logic in
  controllers. Use DTOs; never expose entities or password hashes.
- Correct status codes (201, 400, 401, 403, 404, 409), one consistent JSON error format, global exception handler.
- Bean Validation on all input. Clear names, short Javadoc on public classes.
- Database changes only through Flyway. Use UUID or Long ids consistently.
- Security: BCrypt; JWT access token (15 min); refresh token (7 days, stored hashed, rotated, revocable on
  logout); server-side role checks on EVERY endpoint; Bucket4j rate limiting on auth endpoints; CORS limited to
  the frontend origin; secure headers; generic login errors that do not reveal whether an email exists; audit
  logging of security events (failed login, access denied, role changes).
- Accurate OpenAPI docs at `/swagger-ui`.
- Unit and MockMvc integration tests, especially a role-based suite (every endpoint tested as owner, admin,
  member, outsider). At least 70% coverage on services and security.
- Every new endpoint needs a row in `RoleAccessTest` and in `docs/access-matrix.md`. Before a commit, run
  `.\run-backend.ps1 verify` (all tests plus the 70% rule).
### Frontend
- Responsive, consistent design system, accessible (labels, contrast, keyboard). Loading, empty and error
  states on every page. Form validation with clear messages.
- Reusable components, one API client file, access token kept safely, never in the URL.
### Project
- Meaningful commits, proper `.gitignore`, professional README (overview, features, tech stack, setup, API
  list, screenshots, security notes).

## Features (must-have)
- AUTH FLOW: new users register first. Entry page has Register and Login, Register shown first. After
  registering show "Registration successful", then go to Login (or email verification once it exists). Login has
  "New user? Register here"; Register has "Already registered? Log in". Logged-in users opening either page are
  redirected to the dashboard.
- Register (name, email, password min 8 characters, confirm password), login, JWT access and refresh tokens,
  logout with revocation, `GET /api/me`.
- COMMUNITIES ("crews"): create (creator becomes OWNER), invite by link (invite code), join by link, community page.
  - OWNER: everything, delete the community, promote or demote admins.
  - ADMIN: remove members; create, edit and delete events and polls; regenerate the invite link.
  - MEMBER: view community, members and events; RSVP; vote; add expenses; leave.
  - Non-members cannot see anything inside a community.
- EVENTS (inside a community): title, description, venue, date and time, optional budget. RSVP GOING, MAYBE or
  NOT_GOING (one per user per event). Activity feed of recent community actions.
- POLLS: single or multiple choice, anonymous or named, deadline, live results.
- EXPENSES: equal, exact and percentage splits, balances per member, settle-up with debt simplification.
- Email verification code (Gmail SMTP with App Password; console print mode for development), password reset,
  in-app notifications.
- OWASP ZAP scan with no high-risk findings.
- All role rules enforced on the backend (403) AND reflected in the frontend (hide/disable, protected routes).

**Stretch (ask first):** Google sign-in, WebSocket live updates, basic admin dashboard, k6 load test.
**NOT now:** Redis, Prometheus/Grafana, deals feed.

## Database tables (Flyway; add later tables when reached)
- users (id, name, email unique, password_hash, email_verified, created_at)
- refresh_tokens (id, user_id, token_hash, expires_at, revoked)
- communities (id, name, description, invite_code unique, created_by, created_at)
- community_members (id, community_id, user_id, role OWNER/ADMIN/MEMBER, joined_at, unique community_id+user_id)
- events (id, community_id, title, description, venue, event_date, budget, created_by, created_at)
- rsvps (id, event_id, user_id, status, updated_at, unique event_id+user_id)
- activity_log (id, community_id, user_id, action, created_at)
- Later: polls, poll_options, poll_votes, expenses, expense_splits, settlements, notifications,
  email_verification_tokens, password_reset_tokens

## UI design
Not approved yet; the user will paste it before Day 15. Screens: Register and Login, Dashboard (my communities),
Community page (members, roles, events, invite link), Event details with RSVP, Create/edit event, Polls,
Expenses and balances, Notifications.

## Plan
**Week 1**
- Day 1 (22 Dec): tool check and installs; Spring Boot project in `backend`; React TypeScript Vite shell in
  `frontend`; PostgreSQL database and connection; health endpoint; Git init; explain the structure.
- Day 2 (23 Dec): ER diagram, Flyway migrations, JPA entities and repositories.
- Days 3-4 (24-25 Dec): register, login, BCrypt, JWT access token, `/api/me`, validation, global error handler, tests.
- Days 5-6 (26-27 Dec): refresh tokens, logout and revocation, Spring Security configuration.
- Day 7 (28 Dec): catch-up and review; explain everything so far.

**Week 2**
- Days 8-9 (29-30 Dec): communities API, roles, invite link, member management.
- Days 10-11 (31 Dec-1 Jan): events, RSVP, activity feed, Swagger docs.
- Day 12 (2 Jan): role-based test suite (owner, admin, member, outsider on every endpoint).
- Day 13 (3 Jan): draft Month 1 documents: requirements, user stories, backlog.
- Day 14 (4 Jan): STOP and ask for the approved UI design.

**Week 3**
- Days 15-16 (5-6 Jan): Tailwind and shadcn/ui, routing, API client with token refresh, Register and Login, protected routes.
- Days 17-18 (7-8 Jan): dashboard, create and join communities, community page, member and role management.
- Days 19-20 (9-10 Jan): events pages, RSVP, activity feed.
- Day 21 (11 Jan): catch-up and review.

**Week 4**
- Days 22-23 (12-13 Jan): polls (backend and frontend).
- Days 24-26 (14-16 Jan): expenses, balances, settle-up (backend and frontend).
- Day 27 (17 Jan): email verification, password reset, in-app notifications.
- Day 28 (18 Jan): catch-up, or a stretch item if approved.

**Week 5**
- Days 29-30 (19-20 Jan): security hardening, audit logs, OWASP ZAP scan and fixes, coverage 70%+.
- Day 31 (21 Jan): Docker Compose, GitHub Actions CI, README with screenshots.
- Day 32 (22 Jan): user manual, demo walkthrough, final fixes, committee summary.
