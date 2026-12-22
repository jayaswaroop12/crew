# Access Matrix

Who may use each of the 51 API endpoints. The server checks these rules on every request, using the role
stored in the database. The automated test `RoleAccessTest` calls every endpoint as every kind of user and
fails if an answer is different or if an endpoint is missing from its table.

**Yes** = allowed, **No** = refused with `403`, **Login** = refused with `401` until the user logs in.

**Outsider** = logged in, but not a member of this community.

## Account

| Endpoint | Owner | Admin | Member | Outsider | Not logged in |
|---|---|---|---|---|---|
| `GET /api/health` | Yes | Yes | Yes | Yes | Yes |
| `POST /api/auth/register` | Yes | Yes | Yes | Yes | Yes |
| `POST /api/auth/login` | Yes | Yes | Yes | Yes | Yes |
| `POST /api/auth/refresh` (needs a valid refresh cookie) | Yes | Yes | Yes | Yes | Yes |
| `POST /api/auth/logout` | Yes | Yes | Yes | Yes | Yes |
| `POST /api/auth/verify-email` (needs the code from the email) | Yes | Yes | Yes | Yes | Yes |
| `POST /api/auth/resend-code` | Yes | Yes | Yes | Yes | Yes |
| `POST /api/auth/forgot-password` | Yes | Yes | Yes | Yes | Yes |
| `POST /api/auth/reset-password` (needs the code from the email) | Yes | Yes | Yes | Yes | Yes |
| `GET /api/me` | Yes | Yes | Yes | Yes | Login |
| `GET /api/me/events` (only my own communities) | Yes | Yes | Yes | Yes | Login |
| `GET /api/me/polls` (only my own communities) | Yes | Yes | Yes | Yes | Login |
| `GET /api/me/balances` (only my own communities) | Yes | Yes | Yes | Yes | Login |
| `GET /api/me/notifications` (only my own) | Yes | Yes | Yes | Yes | Login |
| `GET /api/me/notifications/unread-count` (only my own) | Yes | Yes | Yes | Yes | Login |
| `PUT /api/me/notifications/{notificationId}/read` (someone else's: `404`) | Only their own | Only their own | Only their own | Only their own | Login |
| `PUT /api/me/notifications/read-all` (only my own) | Yes | Yes | Yes | Yes | Login |

## Communities and invites

| Endpoint | Owner | Admin | Member | Outsider | Not logged in |
|---|---|---|---|---|---|
| `POST /api/communities` | Yes | Yes | Yes | Yes | Login |
| `GET /api/communities` (only my own) | Yes | Yes | Yes | Yes | Login |
| `GET /api/communities/{id}` | Yes | Yes | Yes | No | Login |
| `DELETE /api/communities/{id}` | Yes | No | No | No | Login |
| `POST /api/communities/{id}/invite-code` | Yes | Yes | No | No | Login |
| `GET /api/invites/{code}` (name only) | Yes | Yes | Yes | Yes | Login |
| `POST /api/invites/{code}/join` | Already a member (`409`) | Already a member (`409`) | Already a member (`409`) | Yes | Login |

## Members

| Endpoint | Owner | Admin | Member | Outsider | Not logged in |
|---|---|---|---|---|---|
| `GET /api/communities/{id}/members` | Yes | Yes | Yes | No | Login |
| `PATCH /api/communities/{id}/members/{memberId}` (promote, demote) | Yes | No | No | No | Login |
| `DELETE /api/communities/{id}/members/{memberId}`, target is a member | Yes | Yes | No | No | Login |
| the same, target is an admin | Yes | No | No | No | Login |
| the same, target is the owner | No | No | No | No | Login |
| `DELETE /api/communities/{id}/members/me` (leave, only with a zero balance) | No | Yes | Yes | No | Login |

## Events, RSVPs and activity

| Endpoint | Owner | Admin | Member | Outsider | Not logged in |
|---|---|---|---|---|---|
| `GET /api/communities/{id}/events` | Yes | Yes | Yes | No | Login |
| `POST /api/communities/{id}/events` | Yes | Yes | No | No | Login |
| `GET /api/communities/{id}/events/{eventId}` | Yes | Yes | Yes | No | Login |
| `PUT /api/communities/{id}/events/{eventId}` | Yes | Yes | No | No | Login |
| `DELETE /api/communities/{id}/events/{eventId}` | Yes | Yes | No | No | Login |
| `PUT /api/communities/{id}/events/{eventId}/rsvp` | Yes | Yes | Yes | No | Login |
| `GET /api/communities/{id}/events/{eventId}/rsvps` | Yes | Yes | Yes | No | Login |
| `GET /api/communities/{id}/activity` | Yes | Yes | Yes | No | Login |

## Polls

| Endpoint | Owner | Admin | Member | Outsider | Not logged in |
|---|---|---|---|---|---|
| `GET /api/communities/{id}/polls` | Yes | Yes | Yes | No | Login |
| `POST /api/communities/{id}/polls` | Yes | Yes | No | No | Login |
| `GET /api/communities/{id}/polls/{pollId}` | Yes | Yes | Yes | No | Login |
| `PUT /api/communities/{id}/polls/{pollId}` | Yes | Yes | No | No | Login |
| `DELETE /api/communities/{id}/polls/{pollId}` | Yes | Yes | No | No | Login |
| `PUT /api/communities/{id}/polls/{pollId}/vote` | Yes | Yes | Yes | No | Login |

## Expenses

| Endpoint | Owner | Admin | Member | Outsider | Not logged in |
|---|---|---|---|---|---|
| `GET /api/communities/{id}/expenses` | Yes | Yes | Yes | No | Login |
| `POST /api/communities/{id}/expenses` | Yes | Yes | Yes | No | Login |
| `GET /api/communities/{id}/expenses/{expenseId}` | Yes | Yes | Yes | No | Login |
| `PUT /api/communities/{id}/expenses/{expenseId}` | Yes | Yes | Only if they added it | No | Login |
| `DELETE /api/communities/{id}/expenses/{expenseId}` | Yes | Yes | Only if they added it | No | Login |
| `GET /api/communities/{id}/balances` | Yes | Yes | Yes | No | Login |
| `GET /api/communities/{id}/settlements` | Yes | Yes | Yes | No | Login |
| `POST /api/communities/{id}/settlements` (payment received) | Only the receiver | Only the receiver | Only the receiver | No | Login |
| `DELETE /api/communities/{id}/settlements/{settlementId}` (undo) | Only the receiver | Only the receiver | Only the receiver | No | Login |

If the receiver has left the community, the owner or an admin confirms and undoes that payment.

## Rules that go beyond the table

- Nobody can log in before their email is verified (`403`), and only a correct password reveals that.
- A code from an email works once, for 15 minutes, and stops after 5 wrong tries. One account gets at most one code
  per minute and 5 per hour.
- "Forgot password" and "Send a new code" give the same answer for every address.
- A new password ends the login on every device. An access token that is already in use lasts up to 15 minutes more.
- Whoever leaves or is removed loses the notifications of that community.
- The owner cannot leave, be removed or be demoted, so a community always has an owner.
- A community that does not exist gives an outsider the same `403` as a real one.
- An owner or admin of one community has no rights in another.
- Role changes work immediately, even for users who already have an access token.
- Only the owner and admins see the invite code and the email addresses of members.
- No answer of the API shows who voted in an anonymous poll, not even to the owner.
- After the first vote only the deadline of a poll can change, so nobody can switch the secrecy off later.
- Votes count only until the deadline.
- Nobody can confirm a payment that they owe, not even the owner, so nobody can delete their own debt.
- A payment can never be more than the debt, also if two people click at the same moment.
- Nobody can leave a community until their balance is zero. The balance of a removed person stays visible.
