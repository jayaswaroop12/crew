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
9. UI: the design is APPROVED. Build the frontend exactly as described in "UI design (APPROVED)" below. For any
   change, update that description first, then the code.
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
  email_verification_tokens, password_reset_tokens, audit_log (security events, kept for 90 days)

## UI design (APPROVED)
The design is called "Spin". The user approved it on 23 Dec 2026; it replaces "Sunset Citrus". The full description is in
`design-reference/DESIGN.md`, and `design-reference/pictures` shows how it must look. On the same day the user approved a
moving preview that adds sliding ("Sliding and 3D" below). Where the two differ, this file is right. Do not invent a
different style. If the user wants a change, update this design description first, then the code.

### Theme: "Spin" (flat muted colours, big cream poster letters, spinning 3D objects)
The colours are Tailwind theme tokens in `frontend/src/index.css`. `frontend/src/lib/themes.ts` says which page has which theme.

| Theme | Pages | Background | Ring (darker) | Accent |
|---|---|---|---|---|
| Sage | Home, dashboard, events, register, login, email code, password reset | `#5A6F60` | `#46584C` | `#D794BC` |
| Blue | Polls | `#56737F` | `#435C67` | `#F47A52` |
| Olive | Expenses, balances, settle up | `#69754F` | `#535D3E` | `#F2AC45` |
| Rose | Communities, members, roles, invites, notifications | `#9A5260` | `#7D404D` | `#8BE08F` |

- Cream `#FFF8E6`: text on theme colours, and the background of cards and forms. Ink `#1E2420`: text on cream and on accents.
- Success `#0B6B40` and danger `#A8261A` only on cream. Never cream text on an accent colour.
- Poster letters: Londrina Solid 900, capitals. Section titles, lead lines and the menu: Londrina Solid 400. Everything
  else: Figtree 400, 600, 700. Body text 16px, small text at least 14px.
- Londrina Solid has no rupee sign, so every amount is in Figtree 700 (`<Money>`). Figtree needs its `latin-ext` file.
- Cards and forms: cream, radius 20px, no shadow, no border. Buttons: pill shape, at least 44px tall; the main one accent
  with ink text, the second one with a 2px outline. Inputs 46px tall, 2px ink border, radius 12px. Focus: 3px outline.
- Use shadcn/ui components restyled with these tokens and lucide-react icons (never emojis).
- Fonts, scripts and pictures only from our own website (security headers).

Responsive: everything works from 360px wide up and nothing scrolls sideways, except tables inside their card. Accessible:
labels on every input, visible focus, contrast at least 4.5:1, buttons are real buttons, links are real links, and a normal
`h1` on every page. Big decorative letters are hidden from screen readers. Every page needs loading (skeleton), empty and
error states, and form validation messages (Zod).

### Sliding and 3D (six ideas, approved with the moving preview)
1. **Home page slides**: scrolling or dragging moves the colours, letters and 3D phones in from the side.
2. **Login changes sides**: between Register and Log in the form slides across, and the phone spins to the other side.
3. **Pages turn like a cube** between the home page, the login pages and the inside of Crew.
4. **Event cards in 3D** on the dashboard: slide them; tap the answer and the card turns around to show the choices.
5. **Friends walk in**: between main pages the next friend walks in with a spin, the letters fly by one after the other and
   the page slides along. By menu, by swiping, by dragging the friend, or with the left and right arrow keys.
6. **A community slides up**: a slanted panel in the ring colour rises, the crown friend gets smaller and moves to the right
   corner. The parts of the community are cards that slide.

How it works: one soft spring (`frontend/src/lib/slide.ts`) moves the 3D, letters, cards and menu together. The old page
leaves as a still copy, so the real page changes at once and login, roles and API calls are not touched.
Rules: at most one 3D scene per page, only on the home page, the login pages, the main pages and the community page. It
stops off screen, and the friends rest after about 5 seconds until someone moves. Nothing starts to slide by itself.
Everything that slides also has buttons and works with the keyboard; hidden cards cannot be reached. With
`prefers-reduced-motion` nothing turns or slides, and the new page or card simply appears. Without WebGL2 the page works
without 3D. The colour circle runs only between main areas.

### Layout shell (all pages for logged-in users)
The theme colour fills the page. Top bar: framed CREW logo (opens the dashboard), a round notification bell with the unread
count, the user's name and "Log out". Menu: an ink pill at the bottom of the screen with **Home** (`/dashboard`), **Events**,
**Polls**, **Bills** (`/expenses`) and **Friends** (`/community`). The active item has the accent colour, which glides from
item to item. Pages of one community belong to their area, for example an event to Events. A new page opens at its top.

### Home page (`/`, for visitors; logged-in users go to `/dashboard`)
Six slides. Scroll, drag, press the half-circle "next" button, the arrow keys, or one of the four pills Events, Polls,
Bills and Friends. Each slide comes in from the right with a slanted edge in its own theme colour.
1. Hero in three layers: "PLANS / POLLS" and "BILLS / PALS" behind, the spinning 3D phone with four small friends in the
   middle, "ONE CREW" in front, and under it "Plan it, vote on it, split it". Top bar: "Inside Crew", "How to start", "Log
   in", the logo and "Join Crew" (opens Register).
2. to 5. "EVENTS", "POLLS", "BILLS", "FRIENDS": the word flies in behind the phone of that colour, with one short text.
6. Cream slide "MAKE A CREW, SEND ONE LINK" with "Join Crew", and the ink footer.

### Screens
1. **Register and Login (`/auth`)**: split layout with a slanted dark band. One half: the spinning phone, headline "Plan,
   split and decide with your crew.", one line of text and 3 benefits (secure JWT sign-in; Owner, Admin and
   Member roles; only your crew sees your plans). On phones only the headline. Other half: cream card with two tabs. For
   Register the card is on the right, for Log in it slides to the left.
   REGISTER is shown first for new visitors. Register fields: Full name, Email, Password (min 8), Confirm password,
   button "Create account", link "Already registered? Log in". After success, switch to the Login tab with a green
   message "Registration successful. Please log in to continue." Login fields: Email, Password, button "Log in", link
   "New user? Register here". Wrong credentials show a safe generic error. Logged-in users are redirected to
   /dashboard.
2. **Dashboard (`/dashboard`)**: big word "HELLO" with the party hat friend, title "Welcome back, <name>"; buttons
   "Create community" and "Join with invite code"; one cream strip with 4 numbers (Communities, Upcoming events, Open
   polls, "You are owed" in green); "Next up": the next 5 events as sliding 3D cards (date, community, title, time, and a
   button with my answer that turns the card around to Going, Maybe, Can't go), with a link to all events; then "Your
   communities" as rows (member count, name, role tag, next event, "Open community" button).
3. **Community page (`/communities/:id`)**: slides up over the ring colour with the small crown friend. "You are the <role>"
   tag, a link back to all communities, the community name as the big title, the description, a summary line (members,
   events, open polls) and "Copy invite link" (Owner and Admin). Below, five sliding cards, Events in front:
   - People: the first members with avatar and role, a link "Manage members and roles", and the invite link as text.
   - Events: "New event" (Owner and Admin), filter pills Upcoming and Past, events (date badge, title, time, venue, budget)
     with RSVP pills Going / Maybe / Can't go and counts. The first 3 are shown, "Show all" opens the rest. Past shows the
     newest event first, with its full date and the final answers as text instead of the RSVP pills.
   - Polls: the newest open poll with live results, "New poll" (Owner and Admin) and "Open polls".
   - Balances: green amounts owed to you, red amounts you owe, and "Open expenses".
   - Recent activity.
4. **Members and roles (`/communities/:id/members`)**: table (Member with avatar, Email, Role, Joined, Actions).
   Role is a dropdown. Only the Owner can change roles or promote and demote admins; the Owner row is locked and
   has no Remove. Owner and Admin can remove members. Below the table, three cards explaining what Owner, Admin
   and Member can do. Buttons "Copy invite link" and "Back to community".
   Decided on 22 Dec: only the Owner and Admins see the Email column and the invite link. This page also has "New
   invite link" (Owner, Admin), "Leave community" (Admin, Member) and "Delete community" (Owner), each with a
   confirmation.
5. **Event details (`/communities/:id/events/:eventId`)**: left card with the community tag, title, creator, date
   and time, venue, budget, description, and "Your RSVP" pills. Edit and Delete buttons only for Owner and Admin;
   Delete asks for confirmation. Right card "Attendees" listing avatar, name and RSVP tag, grouped as Going, Maybe
   and Can't go, with counts. RSVP pills are switched off once the event has started.
6. **Create or edit event (`/communities/:id/events/new` and `/communities/:id/events/:eventId/edit`)**: Owner and
   Admin only; Members are sent back. One centered cream card. Fields: Title, Description (optional), Venue, Date,
   Time, Budget in rupees (optional). Main button "Create event" or "Save changes", next to "Cancel".
7. **Events (`/events`, menu)**: big word "EVENTS" with the party hat friend. Upcoming events from all my communities as
   rows with date, community name and a button with my answer. One tap on it opens the three choices Going, Maybe,
   Can't go. After an answer the friend jumps for joy.

8. **Polls (`/polls`, menu)**: big word "POLLS" with the friend holding a sign. Polls from all my communities, with
   filter pills Open and Closed. Each poll shows the question, community name, deadline, tags "Anonymous" and "Multiple
   choice" where they apply, and live results that fill the rows from the left. Voting happens on the poll's own page.
9. **Poll page (`/communities/:id/polls/:pollId`)**: community tag, question, creator, deadline and tags. Choose one
   option (radio buttons) or several (checkboxes), then "Vote" or "Change vote". Result bars with votes and
   percentages; named polls also show who voted. Edit and Delete buttons only for Owner and Admin; Delete asks for
   confirmation. Voting is switched off after the deadline.
10. **Create or edit poll (`/communities/:id/polls/new` and `/communities/:id/polls/:pollId/edit`)**: Owner and Admin
    only; Members are sent back. One centered cream card. Fields: Question, 2 to 10 options (add and remove), single or
    multiple choice, anonymous or named, deadline date and time. Main button "Create poll" or "Save changes", next to
    "Cancel".
    Also: the poll card on the community page shows the newest open poll, with "New poll" for Owner and Admin. The
    dashboard card "Open polls" shows the number of open polls.

Poll rules: a vote can be changed until the deadline. After the first vote only the deadline can be edited. Results
refresh every few seconds. In an anonymous poll nobody, not even the Owner, can see who voted, on the website or
through the API (the database records it only to stop double voting).

11. **Expenses (`/expenses`, menu "Bills")**: big word "BILLS" with the friend and circling coins. One row per
    community with my balance: green "You are owed", red "You owe" or "Settled up", and a button to that community's
    expenses.
12. **Community expenses (`/communities/:id/expenses`)**: "Add expense" button for everyone. Left: a list of expenses and
    payments (date, title, who paid, amount, my share). Right: a "Balances" card (every member, green or red) and a
    "Settle up" card with suggested payments ("Ravi pays Asha"). Only the receiver sees "Mark as received", which opens a
    small window with the amount (a part payment is possible). The receiver can undo a payment in the list.
13. **Expense page (`/communities/:id/expenses/:expenseId`)**: title, amount, who paid, date, who added it and each
    person's share. Edit and Delete buttons only for whoever added it, the Owner and Admins; Delete asks for
    confirmation.
14. **Add or edit expense (`/communities/:id/expenses/new` and `/communities/:id/expenses/:expenseId/edit`)**: one
    centered cream card. Fields: Title, Amount in rupees, Paid by, Date, split type (Equally, Exact amounts,
    Percentages) and who shares it, with a live "left to split" line. Main button "Add expense" or "Save changes", next
    to "Cancel". Others are sent back from the edit page.
    Also: the "Balances" card on the community page and "You are owed" on the dashboard show real numbers.

Expense rules: Crew only keeps the record; it never moves real money. The server calculates every share, and no paisa
gets lost. Exact amounts must add up to the total, percentages to 100. Nobody can leave a community until their balance
is zero. The Owner and Admins can still remove someone; that person's balance stays visible, marked "left", until it is
settled. Only the person who receives the money can mark a payment as received or undo it. If the receiver has left, the
Owner or an Admin does it. A payment can never be more than the debt.

15. **Verify email (`/verify-email`)**: opens after registering, in the same split layout as Login. Text "Registration
    successful. We sent a 6-digit code to your email.", a Code field and a "Verify email" button. "Send a new code" works
    again after 60 seconds. After success, Login opens with a green "Email verified. Please log in to continue."
16. **Forgot password (`/forgot-password`)**: opened by a "Forgot password?" link on the Login tab, same split layout.
    Step 1: Email. Step 2: Code, New password, Confirm password. After success, Login opens with a green "Password
    changed. Please log in."
17. **Notifications (`/notifications`)**: newest first, filter pills All and Unread, a "Mark all as read" button and
    "Show more" after 20. Unread ones have the accent background and the word "New". Clicking one opens its page and
    marks it as read. The bell in the top bar shows the unread count ("9+" above 9) and refreshes every 30 seconds.

Email code rules: nobody can log in before verifying their email; they are sent to the code screen, but only if the
password is correct. Codes have 6 digits, work once, last 15 minutes and stop after 5 wrong tries; only a hash is stored.
"Forgot password" and "Send a new code" always give the same answer, whether the account exists or not. A password reset
logs out all devices (they cannot renew their login). `MAIL_MODE=console` prints codes in the backend terminal;
`MAIL_MODE=smtp` sends them through Gmail.

Notification rules: never for your own actions. New event or new poll: all members. Event deleted, or its date, time or
venue changed: people who answered Going or Maybe. New expense: everyone who shares it and whoever paid. Payment marked
    as
received or undone: the person who paid. Role changed or removed from a community: that person. Whoever leaves or is
removed loses the old notifications of that community.

(The Attendees groups and screens 6 to 17 were written by Claude and approved by the user on 22 Dec.)

All screens are described. For a new screen, write a description and get it approved first.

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
- Days 15-16 (5-6 Jan): Tailwind and shadcn/ui, routing, API client with token refresh, Register and Login, protected
    routes.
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
