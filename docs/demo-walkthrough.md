# Demo walkthrough (10 minutes)

What to click, what to say, and what to do if something fails. Say it in your own words. You play two people:

| Window | Who | Role in "Weekend Trekkers" |
|---|---|---|
| **A**: a normal browser window | Asha, `asha.demo@example.com` | Owner |
| **B**: a private window (Edge: Ctrl+Shift+N) | A new guest, who registers during the demo | None at first, then Member |

The password of the demo people is `DEMO_PASSWORD` in your `.env` file. Look it up before the demo, never during it.

## The day before

1. Start the backend and the website, each in its own terminal:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\run-backend.ps1
   ```

   ```powershell
   npm --prefix frontend run dev
   ```

2. Move the demo events and polls to fresh dates. Write the day of your demo at the end:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\refresh-demo.ps1 -DemoDay 2027-01-22
   ```

3. Play the whole demo once, and stop the time.

## 15 minutes before

- Start the backend and the website again. http://localhost:8081/api/health must show `"status":"UP"` twice.
- Window A: log in as Asha and stay on the dashboard. Window B: open http://localhost:5173 and do not log in.
- Put A and B side by side. A window that is covered or minimised does not refresh by itself.
- Open a third terminal with the live data viewer. It only reads:

  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\watch-data.ps1
  ```

- Open your GitHub "Actions" page in another tab, and close everything that could show private messages.

## The demo

### 1. The idea (1 minute, window B)

**Do:** scroll slowly through the home page.
**Say:** "Friends plan in many places: a chat, a poll tool, a notebook for money. Crew puts communities, events, polls and
bills in one place. The security was planned from the first day."

### 2. Register (1 minute, window B)

**Do:** press **Join Crew**. Register as "Demo Guest" with an email you have not used yet, for example
`guest1@example.com`, and a password that is not easy to guess, for example `mango-river-42`. The Log in form opens
with a green message. Type the password again and log in.
**Say:** "The password is stored only as a BCrypt hash, so nobody can read it, not even me. After logging in, the browser
gets a token that lasts 15 minutes. It stays in the memory of the page and never appears in the address."

### 3. Join with a link (1 minute, A then B)

**Do:** in A, open **Friends**, then "Weekend Trekkers", and press **Copy invite link**. Paste it into the address bar
of B and press **Join community**.
**Say:** "Without this link the guest sees nothing of the community. Now the guest is a member, the lowest of three roles."

### 4. An event (1.5 minutes, A then B)

**Do:** in A, press **New event** on the card "Events". Title "Farewell lunch", any venue, a day next week. Press
**Create event**. In B, wait for the number on the bell (30 seconds at most), open the message and press **Going**.
**Say:** "Every member is told. The answer is saved in PostgreSQL, and the database allows one answer per person and event."
**Show:** the new green rows in the live data viewer.

### 5. A poll with live results (1 minute, B then A)

**Do:** in A, open **Polls** and "Where should we go in February?". In B, open the same poll, choose **Ooty** and press
**Vote**. Point at window A: the bar moves by itself.
**Say:** "This poll is named. In an anonymous poll nobody can see who voted, not even the owner or the API."

### 6. Bills (1.5 minutes, window A)

**Do:** open **Bills**, "Weekend Trekkers", **Add expense**. Title "Tea", amount 100. Remove the tick of Demo Guest, so that
three people share it. Point at the shares: ₹33.34, ₹33.33 and ₹33.33. Press **Add expense**, then show "Settle up".
**Say:** "The server calculates every share, and no paisa gets lost. Crew suggests as few payments as possible. It never
moves real money."
**Then:** open "Tea" and press **Delete**, so that the demo data stays clean.

### 7. Roles and security (2 minutes, B then A)

1. **Do:** in B, open "Farewell lunch". There is no Edit and no Delete.
   **Say:** "Hiding a button is only for convenience. The server checks the role on every request."
2. **Do:** in B, type this address: http://localhost:5173/communities/7/events/new
   **Say:** "A member who types the address is sent back."
3. **Do:** in A, open the card **People**, **Manage members and roles**, and remove Demo Guest. In B, open "Friends", or
   reload the page of the community.
   **Say:** "The guest has lost everything at once: event, poll and bills. The server answers 403."
4. **Do:** in B, log out and try to log in with a wrong password. Point at `audit_log` in the live data viewer.
   **Say:** "The message does not say whether the email exists. The failed login is recorded, without the password. After
   10 wrong passwords the account is locked for some minutes."

### 8. Quality (30 seconds)

**Do:** show the green check marks on GitHub.
**Say:** "425 automated tests pass. One of them calls all 49 endpoints in every role. The backend has 98% line coverage, and
the OWASP ZAP scan found no high-risk problem. Docker starts the whole project with one command."

**Last sentence:** "Crew is a real working website. To put it on the internet, it still needs a server and HTTPS."

## After the demo

In A, open "Farewell lunch" and delete it. The guest account can stay; it has no community. For the next demo use a new
email, for example `guest2@example.com`.

## If something fails

| Problem | What to do |
|---|---|
| "Something went wrong" on every page | The backend stopped. Start it again, wait 20 seconds and reload |
| "Too many attempts" or "Too many wrong passwords" | Restart the backend. The counters are only in memory |
| "This password is too easy to guess" | Use a few random words, such as `mango-river-42`. `password123` is refused on purpose |
| "This email is already registered" | Use another email, such as `guest3@example.com` |
| The Polls page has no open polls | Run `refresh-demo.ps1` again |
| The 3D figures are slow or missing | Go on. Crew works without them. Close other programs before the next demo |
| Nothing works | Show the pictures in the README or the user manual, and explain with them |

Never show the `.env` file. If you must open the project folder, close that file first.
