# Crew redesign: "Spin" style

Flat muted colours, huge cream poster letters, and 3D objects that spin while a circle of the next colour spreads
over the screen. This file is the full design. The pictures and the code beside it show how it should look and move.

| File | What it is |
|---|---|
| `pictures/` | How the finished pages look on desktop and mobile, and the animation halfway |
| `crewspin.js` | Working 3D and animation code: plain WebGL2, no library. `mount()` draws the scene, `wipe()` runs the colour circle |
| `home-source.html` | Layout, sizes and words of the home page |
| `app-source.html` | Layout and sizes of the app pages (events, polls, bills, friends) |

The two HTML files use a template format (`{{ }}`, `<sc-for>`, `<sc-if>`). Read them for sizes and structure.
Do not copy that format into React. Their names, dates and amounts are samples: the app must use its real data.

## Colours

Each area of the app has its own theme.

| Theme | Pages | Background | Ring (darker) | Accent |
|---|---|---|---|---|
| Sage | Dashboard, events, login, register, email code, password reset | `#5A6F60` | `#46584C` | `#D794BC` |
| Blue | Polls | `#56737F` | `#435C67` | `#F47A52` |
| Olive | Expenses, balances, settle up | `#69754F` | `#535D3E` | `#F2AC45` |
| Rose | Communities, members, roles, invites, notifications | `#9A5260` | `#7D404D` | `#8BE08F` |

- Cream `#FFF8E6`: text on theme colours, and the background of cards and forms
- Ink `#1E2420`: text on cream and on every accent colour
- Success `#0B6B40` and danger `#A8261A`: only on cream, never directly on a theme colour
- Never put cream text on an accent colour. It is too hard to read.

## Type

- Poster letters: Londrina Solid 900, capitals, line height 0.85 to 0.9. Page titles, big words, big numbers without a rupee sign.
- Short lead lines and the bottom menu: Londrina Solid 400.
- Everything else: Figtree 400, 600 and 700. Body text 16px or larger, small text 14px or larger.
- **Rupee sign:** Londrina Solid has no ₹. Show every amount in Figtree 700, and load the `latin-ext` file of Figtree, because
  the normal `latin` file has no ₹ either.
- Install `@fontsource/londrina-solid` and `@fontsource/figtree`. Do not link to Google Fonts: the security headers allow only our own files.

## Shapes

- Cards and forms: cream, radius 20px, no shadow, no border
- Buttons: pill shape, at least 44px tall. Main button: accent with ink text. Second button: 2px outline.
- Inputs: 46px tall, 2px ink border, radius 12px, on cream
- Bottom menu: ink pill with the active item in the accent colour. On phones it stays at the bottom of the screen.
- Focus: clear 3px outline on every button, link and input

## Home page (new, for visitors)

1. **Hero**, 660 to 900px tall, in three layers:
   - behind: "PLANS / POLLS" and "BILLS / PALS" on the left and right
   - middle: the spinning 3D phone with four small friends around it
   - in front: "ONE CREW", crossing the lower part of the phone, and "Plan it, vote on it, split it" under it
   - top bar: links on the left, framed CREW logo in the middle, "Join Crew" on the right
   - round pause button with turning text on the left, half-circle "next" button on the right edge
   - four pills at the bottom: Events, Polls, Bills, Friends
2. **Four colour bands**: one for each theme, with a big word, one sentence and a button. The accent colour rises from the bottom on hover.
3. **Cream section**: "MAKE A CREW, SEND ONE LINK" with a "Join Crew" button
4. **Ink footer**

## App pages

- Theme colour over the full page. Top bar: CREW logo, notification bell with count, name, "Log out".
- Overview pages: a big word with the spinning 3D friend in front of it on the left, cream rows on the right.
  Friend props: party hat (events), sign with bars (polls), circling coins (expenses), crown (communities).
- Working pages (forms, tables, details, members): the same theme colour and type, one or two cream cards, **no 3D**.
- Poll results fill the row from the left with the accent colour.
- On phones: the word and the friend on top, then the rows, and the menu at the bottom.

## Motion

| What | How |
|---|---|
| Phone or friend | One full turn (360 degrees) in 1.25s, ease in and out, tilting up to 0.2 radians halfway. The content changes at a quarter of the way, while it is edge-on, so nobody sees the swap |
| Colour circle | Two circles grow from the middle with `clip-path`, 1.05s, `cubic-bezier(.6,.02,.3,1)`. The darker ring starts after 0.12s, the new colour 0.19s later |
| Buttons and accent parts | Change colour in 0.35s, starting 0.4s after the click |
| Rows | Slide up 40px, 0.5s, each 0.06s after the one before |
| Home page | Moves on every 4.2s. Stops when it is off screen or paused |
| Pointer | The object leans a little towards the pointer and can be dragged to turn |

- Turn direction follows the order of the items: forward for later ones, backward for earlier ones.
- `prefers-reduced-motion`: no turning, no circle, no auto-play. The new colour simply appears.
- Run the circle only between main areas (Events, Polls, Expenses, Community), not on every click.
