# Questions the committee may ask

Short answers to practise. Say them in your own words, and open the file in brackets if you want to show the code.

## The project

**1. What is Crew, and what problem does it solve?**
Friends usually plan in many places: a chat, a poll tool and a notebook for expenses. Crew puts communities,
events, polls and expenses in one website. Everyone sees and does only what their role allows.

**2. How do the parts work together?**
The React website runs in the browser and sends JSON requests to the Spring Boot backend. The backend checks the
login, the input and the role, and then reads or writes the PostgreSQL database. Inside the backend, each layer has
one job: controller, service, repository.

**3. Why did you choose Spring Boot and PostgreSQL?**
Spring Boot is widely used in companies and has tested security tools, so I did not have to invent my own. The data
has many links (users, communities, events, expenses), which suits a relational database. PostgreSQL can also enforce
rules itself, for example "one RSVP per person and event".

## Login and security

**4. What is a JWT?**
A small signed text that says "this is user 17, valid until 10:15". The server signs it with a secret key. If anyone
changes one character, the signature no longer fits and the server refuses it. A JWT is signed, not encrypted, so it
contains only the user's ID and no private data.

**5. Why do you use two tokens?**
The access token is sent with every request, so it lives only 15 minutes. If it is stolen, it is soon useless. The
refresh token lasts 7 days and only gets new access tokens. It is in an HttpOnly cookie that JavaScript cannot read,
and it works once. If a used one appears again, all sessions of that user are cancelled.

**6. How do you stop a member from acting as an admin?**
Hiding the buttons in the website is only for comfort. The real check is on the server: for every request it reads
the role from the database and answers `403` if the role is not enough. The role is never taken from the request or
the token, so a demoted admin loses the rights immediately. (`CommunityAccessService.java`)

**7. How are passwords stored?**
Only as a BCrypt hash, which cannot be turned back into the password. BCrypt is slow on purpose and adds a random
salt, so guessing is expensive and equal passwords have different hashes. Passwords that attackers try first, such as
"Password123", are refused. (`PasswordRules.java`)

**8. Someone tries thousands of passwords or reset codes. What happens?**
After 10 logins per minute from one address, the server answers `429` (too many requests). After 10 wrong passwords
in 15 minutes, one account must wait, even if the tries come from many addresses. An email code stops working after 5
wrong tries or 15 minutes. A wrong email and a wrong password give the same message, so an attacker cannot find out who
has an account by logging in. (`RateLimiter.java`)

**9. Is CSRF protection switched off? Is that safe?**
CSRF means that another website secretly uses your login cookie. Our API does not use a cookie for normal requests:
the access token is sent in a header, and another website does not know it. The only cookie is the refresh cookie, and
`SameSite=Strict` stops the browser from sending it for other websites. (`RefreshCookieFactory.java`)

**10. How would you notice an attack?**
Failed logins, refused access, role changes and blocked requests are written to the `audit_log` table, with the time,
the user and the IP address. It never contains passwords, codes or typed emails. Entries are deleted after 90 days,
because an IP address is personal data. (`AuditService.java`)

**11. What did the security scan find?**
OWASP ZAP attacked a separate copy of Crew as visitor, member and owner. It found no real high-risk problem, but it led
us to three bugs: an invisible character (`NUL`) and a broken address made the server answer `500`, and a plain number
was accepted as a date. All are fixed and tested. It also reported a high-risk "path traversal" that was a false alarm:
Crew never opens files. We changed our test data and scanned again to check it. ([results](security/README.md))

## Expenses

**12. How do you split ₹100 between 3 people?**
The server calculates in paise, so ₹100 is 10,000 paise. Each person gets 3,333 paise and 1 is left over. That one
goes to one of them: ₹33.34, ₹33.33 and ₹33.33. The shares always add up to exactly ₹100. We use `BigDecimal` for
money, because `double` cannot store values like 0.1 exactly. (`SplitCalculator.java`)

**13. How does "Settle up" work?**
The person who owes the most pays the person who should get the most, and this is repeated until everyone is at zero.
Each payment brings at least one person to zero, so 5 people need at most 4 payments. This is a greedy algorithm. It
gives few payments, but not always the smallest possible number. (`DebtSimplifier.java`)

## The 3D design

**14. How do the 3D figures work?**
The browser has WebGL, a tool that lets the graphics card draw 3D shapes on a canvas. A small program of our own (about
7 kB) describes the figures and phones as shapes and turns them a little in every picture. It rests when nobody moves, to
save battery. Without WebGL the page works without figures. (`crew-spin.ts`)

**15. Does the movement make the website slower or harder to use?**
One number moves softly to its goal, like a spring, and the letters, cards and figures all follow it. The real page changes
at once, so login and roles are not touched. Everything that slides also has buttons and works with the keyboard. For
people who asked their computer for less movement, nothing slides. (`slide.ts`)

## Quality and honesty

**16. How do you know that it works?**
There are 425 automated tests: 255 for the backend and 170 for the website. One test calls all 49 endpoints as owner,
admin, member, outsider and visitor. It also fails if someone adds an endpoint and forgets to test it. The tests cover
99% of the service code. That shows the code was run, not that it has no mistakes.

**17. What is Docker good for here?**
A container is a small package with a program and everything it needs. `compose.yaml` starts three of them: the database,
the backend and nginx with the website. So Crew runs the same way on every computer, with one command. After every
upload, GitHub also runs all tests and starts these containers by itself.

**18. What are the limits of the project?**
- After logout, an old access token still works until it expires, 15 minutes at most.
- Rate limits are kept in memory, so they start again when the server restarts.
- Crew records payments but does not move real money.
- A stranger can block someone's login for some minutes by typing wrong passwords. Choosing a new password ends the
  block.
- The Docker version is made for one computer. A public website would also need HTTPS and a server.

**19. Did you build this alone? Did you use AI?**
Answer this one honestly, following your college's rules: Claude Code helped to plan, write and test the code. Then
show what you understand. Good practice: explain one request from the button to the database, without notes.

## Practise these three on the screen

The complete demo is in [demo-walkthrough.md](demo-walkthrough.md).

1. Log in as a member and open an event. Edit and Delete are not there.
2. Open the same community as someone who is not a member. Nothing inside is shown.
3. Add an expense of ₹100 for 3 people and show the shares.
