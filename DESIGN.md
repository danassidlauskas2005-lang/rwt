# Design Direction: Rwt (pronounced "root")

_Last updated to match the site as built. Where a decision changed during the build, this file says what the site does now._

## Context
**Rwt** is a small clip-on sensor that streams readings from mechanical parts to a website. When readings drift to a worrying level it raises a warning. A field engineer goes to check, then uses the same app to report what they found and what they repaired. The name refers to finding the **root cause**.

Stack: React 19, Vite, Tailwind v4, React Router, Motion, Recharts, lucide-react, Hairline (isometric figures). Everything runs on mock data in the browser, so there is no backend yet.

The site has **two faces with different jobs**:
1. **Public pages** (landing, method, founder, legal): explain what Rwt is and how it works. Earthy, crafted, a bit fancy. Their job is to impress the judges.
2. **The app** (`/app`, for engineers and clients): usage over substance. Readable, understandable, easy to report from. Clean modern SaaS that keeps only a hint of the earthy brand.

They share one brand (name, logo, warm neutrals, root motif) but use different amounts of it.

---

## 1. Brand concept: "Get to the root"
- **Metaphor:** a machine is like a tree. Problems show up at the surface (noise, heat, vibration) but start underneath. Rwt is the root system that senses what is happening below and traces symptoms back to the cause.
- **Motif:** fine branching roots. On the landing page they are generated in code, grow out of the hero machine and run into the page below. In the app the motif shrinks to the logo and the "Root cause" language.
- **Logo:** the original mark, a stem that branches into roots on a rounded-square tile, next to "rwt" in lowercase Fraunces. A line under the name reads *pronounced "root"* in the landing nav and footer. (Alternative marks were drawn and rejected; the original stays.)
- **Tagline:** "Get to the root."

## 2. Voice & tone
One calm, competent voice, adjusted for each face:

| | Public pages | App |
|---|---|---|
| Goal | Inspire, explain | Inform, get the job done |
| Style | Warmer, a little poetic, short punchy lines | Plain, literal, numbers and units |
| Example | "Machines whisper before they break." | "Vibration on Pump 3 is 72% above normal (7.74 mm/s)." |

App writing rules:
- Say what happened, then what to do.
- Always give a number and unit. Never say "high" on its own.
- Buttons are verbs: "Assign to me", "Acknowledge", "False alarm", "Log repair", "Mark resolved".
- Use the brand word where it helps: the repair form field is called **"Root cause"**.
- Tone by severity: Healthy is brief, Warning is direct, Critical is terse, with no filler and no exclamation marks.
- Empty states feel good: "All machines running normally."
- Say when data is made up: the dashboard subtitle reads "Last 24 hours · sample data".
- The `/legal` page and the footer are allowed a lighter, jokier voice ("Sample data. Real roots.").

## 3. Colour
All tokens live in the `@theme` block of `src/index.css` and work as Tailwind utilities (`bg-bone`, `text-clay-ink`, `bg-critical-soft`…).

### Shared earthy base
| Token | Hex | Use |
|---|---|---|
| `--color-bark` | `#2B211A` | darkest text, hero and closing band background |
| `--color-soil` | `#4A3728` | headings, primary brand colour |
| `--color-clay` | `#B5653A` | roots, large accents, focus outlines (not for small text) |
| `--color-moss` | `#5E6B3F` | secondary accent, a few roots, labels on sand |
| `--color-sand` | `#E9DFCF` | section bands |
| `--color-bone` | `#F7F3EC` | page background on public pages |

### Clay for small text and buttons (added after the contrast audit)
Plain clay fails AA for small text (3.9:1 on bone, 3.7:1 on bark), so there are three variants:

| Token | Hex | Use | Ratio |
|---|---|---|---|
| `--color-clay-deep` | `#9E5632` | button fill under bone text | 4.96:1 |
| `--color-clay-ink` | `#8C4D2B` | small clay text on bone or sand | 4.96:1 on sand |
| `--color-clay-light` | `#D08A5E` | small clay text on bark | 5.60:1 |

Placeholders in inputs use `--color-muted` at full opacity (4.8:1 on white).

### Public pages
- Background `--bone`, with `--sand` bands and a dark `--bark` hero and closing band.
- Headings in `--soil` or `--bark`; accents in clay.
- One button style for the whole landing page: `bg-clay-deep`, bone text, 10px corners, brighten on hover, small press shrink.
- Texture: a subtle paper grain (`.grain`) on the dark bands. The grain covers the whole hero so the brown is one shade.

### App: neutral, with status colours as the loudest thing
| Token | Hex | Use |
|---|---|---|
| `--color-bg` | `#FAFAF9` | page background |
| `--color-surface` | `#FFFFFF` | cards |
| `--color-line` | `#E7E5E4` | dividers |
| `--color-ink` | `#1C1917` | text |
| `--color-muted` | `#78716C` | labels, timestamps |
| `--color-brand` | `#4A3728` | primary buttons, active nav, logo |
| `--color-brand-soft` | `#F3EDE6` | selected row, active nav background |

**Status palette (app and hero signals; deliberately brighter and cooler than the earth tones):**
| State | Solid | Soft bg | Ink | Meaning |
|---|---|---|---|---|
| Healthy | `#10B981` | `#ECFDF5` | `#047857` | within the normal band |
| Warning | `#F59E0B` | `#FFFBEB` | `#B45309` | drifting, attention soon |
| Critical | `#DC2626` | `#FEF2F2` | `#B91C1C` | threshold breached |
| In repair | `#2563EB` | `#EFF6FF` | `#1D4ED8` | engineer assigned |
| Offline | `#A8A29E` | `#F5F5F4` | `#57534E` | device not reporting |

Rules:
- Clay and moss are **never** used in the app UI, because they could be mistaken for warning or healthy.
- Status is always shown as colour + icon + label.
- "Healthy" sparklines are dark grey, not green, so green stays a status signal.
- The Offline status exists in the app but is not shown in the landing page legend.
- Charts: reading line in stone, normal band as a light green fill, warning band amber, critical threshold as a dashed red line.

## 4. Typography
| Role | Font | Where |
|---|---|---|
| Display serif | **Fraunces** (Google Fonts, variable) | public headlines, wordmark, the Founder heading |
| UI / body | **Inter** 400/500/600 | all app text, public body copy |
| Numbers | Inter with `tabular-nums` | readings, KPIs, tables, badge counts |

- Public scale: hero headline 56–72px, section titles 36–48px, body 18px.
- App scale: 12 meta · 14 body/table · 16 inputs · 18–20 card titles · 24–30 page title · 36 KPI numbers. Fraunces in the app is only for the logo.
- Wrapping: `text-balance` on headings, `text-pretty` on alert and toast messages.
- The fonts load from Google Fonts. Hosting them ourselves is on the "with more time" list.

## 5. Shape, depth, motion
- **Public pages:** soft organic wave dividers (`SectionWave`), 10px buttons, large rounded figure cards. The hero is a straight edge: the pump stands on it and its roots cross it.
- **App:** `rounded-xl` cards, `rounded-lg` buttons, `rounded-full` pills.
- **Depth in the app:** cards have no border. They use a hairline ring plus two soft shadows (`shadow-card`, `shadow-card-hover`). Selected sensor tiles keep a border because it carries state.
- **Touch targets:** 44px on phones, 40px on desktop (buttons, quiet actions, filter chips, sidebar links, toast buttons).
- **Press feedback:** app buttons, quiet actions, toast buttons and bottom-nav links shrink to 96% while pressed (`Button` takes a `static` prop to switch it off). The landing buttons use 98%. This mismatch is known.
- **Transitions** name their properties (never `transition: all`).
- **Motion:** public pages animate a lot (roots, orbs, figures, scroll reveals). The app's motion is functional: a pulsing dot on critical devices, a slide-in toast, smooth chart updates, live sparklines.
- **Reduced motion:** the Hairline figures, the hero orbs and the landing sparklines animate **even when the OS asks for reduced motion**. `src/lib/forceFigureMotion.js` makes the figure library believe the setting is off. This was a deliberate choice so the demo moves on every machine; delete that file and its import in `src/main.jsx` to respect the setting again. Scroll reveals and the root-drawing still follow the setting.
- **Icons:** lucide-react. Stroke 2 beside semibold text, 1.5 beside regular text. Status badges inside the hero roots use the same symbols as the dashboard (tick, triangle, exclamation).

## 6. Pages

### Landing page (`/`)
1. **Nav** (`LandingNav`): logo with the pronunciation line, **How it works**, **The product**, **About ▾** (Founder, How we built it) and the **Open the demo** button. On phones the links fold into a menu icon with a panel; the button stays visible. The About menu closes on Escape or an outside click.
2. **Hero:** dark `--bark`. Text on the left ("Get to the root.", a subline, buttons "See how it works" and "Open the dashboard"). On the right, one detailed isometric pump set (`HeroMachine`) standing on the hero's bottom edge, labelled with the most urgent machine on the dashboard (today "Pump 3 · Critical"). Six L-shaped pipes leave the base plate and a generated root system grows out of each, past the hero edge and into the page below. On phones the machine stacks under the text.
3. **The problem:** "Machines whisper before they break." Three product facts (1 clip · 24/7 · < 1 min to log a repair). The roots run behind it, so it sits above them and has a light shade.
4. **How it works:** a vertical root with four nodes, each beside a Hairline figure: **Clip on** (`Router`) → **Listen** (`Terrain`) → **Alert** (`Relay`) → **Repair & learn** (`Settle`).
5. **The product:** "Calm until it matters." A status legend (Healthy, Warning, Critical, In repair) above three real `MachineCard`s with live sparklines.
6. **For engineers / for clients:** a two-column benefit split.
7. **Closing band:** `--bark` with faint roots, "Get to the root.", the "Open the dashboard" button, the logo and the legal strip.

### Other public pages
- **`/method` ("How we built it"):** the place to explain our choices. Alternating bone/sand sections: Hardware · Detection · Alerting · Repair & learn · Software · Design, each with a short explanation, "decision → why" cards and a Hairline figure, ending with an honest **"In this MVP / With more time"** block. Reached from About → How we built it, the app sidebar and every in-app note.
- **`/founder`:** a monogram circle (or a photo), the heading "Why I built Rwt.", a short story, name and role. Text lives in `src/content/founder.js` and is **placeholder**.
- **`/legal`:** "The fine print, but friendly." Demo notice, privacy (no cookies, storage or analytics; the one exception is Google Fonts), credits with licences, who to blame. Text lives in `src/content/legal.js` and is **placeholder** where it says "Team Rwt". Not legal advice.
- **404:** a friendly "We can't find that page." Inside the app it keeps the sidebar; on public URLs it is a standalone page.
- **Every page** ends with the `SiteFooter` strip: © year, team, a tagline, and links to Demo notice, Privacy and Credits.

### App (after login)
**Shell:** left sidebar (logo, Dashboard, Machines, Alerts with a count badge, Repairs; "How we built it" at the bottom). Top bar: search, **Design notes** toggle, alert bell with count, user avatar. On phones: a bottom tab bar. A **toast** at the bottom confirms actions and carries Undo. The legal strip sits at the end of every page.

1. **Login:** split screen. The form side is clean; the brand side is `--bark` with the root motif. It is a demo: any details work, and the page says so.
2. **Dashboard:**
   - KPI row: Machines · Healthy · Warnings · Critical · Open repairs.
   - **Active alerts** (most prominent).
   - **Machine grid** (static sparklines).
   - **Top root causes** (last 30 days, a bar per cause): the product thesis in one card.
   - **Recent repairs** feed.
   - A **Simulate fault** button for demos.
3. **Machines:** filter chips with counts, then cards.
4. **Machine detail:** a sensor tile per sensor, a chart with threshold bands, and a timeline that merges alerts and repairs. After a repair it opens with a **"Repair logged. Pump 3 is healthy again."** banner (wording and colour change for a temporary fix or a follow-up).
5. **Alerts:** active and resolved lists.
   - An open alert has **Assign to me** as the one main button, with **Acknowledge** and **False alarm** as quiet links.
   - An assigned alert has **Log repair** and a quiet **Unassign**.
   - Assign, Unassign and False alarm all show a toast with **Undo**.
6. **Log repair (engineer, mobile-first):** a line showing the machine's last repair → what did you find (optional) → **Root cause** (4 quick chips plus "More") → what you did → parts → time (15 min, 30 min, 1 h, Other) → outcome (Fixed / Temporary fix / Needs follow-up) → "Mark resolved", which says what is still missing until the form is valid. All chips are 44px.
7. **Repairs log:** filterable table with CSV export and print.

## 7. Component kit
- **Brand:** `Wordmark`, `RootMark`, `LandingNav`, `SiteFooter`, `Figure` (Hairline wrapper), `HeroMachine`, `RootLines` (generated roots, signal orbs, status badges).
- **UI:** `Button`, `Card` (`CardHeader`, `KpiCard`, `EmptyState`), `StatusPill`, `StatusDot`.
- **App:** `AppShell`, `AlertRow`, `MachineCard`, `Sparkline` (static and live), `ReadingChart`, `Toast`, `WhyNote`.
- **State and data:** `src/data/store.jsx` (alerts, repairs, machines, toast, design-notes flag), `src/data/mock.js`, `src/components/app/liveSensor.js`.
- `src/components/brand/RootField.jsx` (an earlier three-machine hero) is **no longer used** and can be deleted.

## 8. The hero machine and roots
- **Machine:** drawn in code with the same flat-shaded solids (`Box`, `Cyl`) in a thin cream line style: base plate with bolts, pump body and gauge, flanged pipes, a finned motor with a fan cover, a control panel with a reading screen, and the Rwt clip in clay. The status light, gauge and screen line follow the machine's status.
- **Which machine:** the most urgent one on the dashboard (critical, then warning or repair, then any).
- **Roots:** a fresh root system grows from each pipe's open end on **every page load** (pass `seed` to `HeroMachine` to freeze one). Roots are filled tapered shapes joined into one path, shaded clay near the surface and soil brown deeper, fading out below. They are masked so they stay faint behind the "Machines whisper" heading.
- **Signals:** orbs travel out of the pipes along random roots, with random starts and rests. Each orb is a small badge in the status colour with the dashboard's symbol, a blurred glow that flickers and changes size, and its own speed. In the stacked layout they are smaller and fade once below the hero edge.
- **Tuning knobs** (top of `HeroMachine.jsx`): `PIPES` (where pipes leave the base, their reach, height and lean) and the machine scale `S`.
- A hackathon mascot teddy was tried on the pump and **removed**.

## 9. Live data (mock)
- **Sparklines** on the three landing cards move: new readings arrive every 1.6–2.2 seconds and the line glides along. `src/components/app/liveSensor.js` is plain logic with no React.
- **One sensor per card:** the number, the status pill and the line colour all come from the same made-up reading, using the machine's real normal and warning limits.
- **Stories:** each card plays one of three randomised paths, then starts a new one: Healthy → Warning → Critical → In repair → Healthy; Healthy → Warning → In repair → Healthy; Healthy (creeping toward a limit) → In repair → Healthy. Durations and peaks are random. A short lag before a pill changes stops flicker.
- Cards animate only while on screen. The dashboard and Machines pages stay static.
- **Not linked yet:** the hero label and the dashboard counts use the fixed mock status, so they can disagree with a landing card that has gone healthy.

## 10. Isometric figures (Hairline)
Simple isometric line drawings, not realistic renders, from [Hairline](https://github.com/lucasmarkes/hairline) (MIT, `@lucasmarkes/hairline`).
- **Where:** the How it works steps and every `/method` section. **Not** in the app pages. The hero uses the custom-drawn `HeroMachine` instead of a Hairline figure.
- **How:** `<Figure name="Relay" surface="sand" play />` (`src/components/brand/Figure.jsx`). Each `surface` (`bark`, `sand`, `bone`, `app`) maps to a `.hl-*` class in `src/index.css`. `--hairline-plate` must equal the background colour.
- **Picking figures:** one that tells the step's story (antennas for transmitting, pillars for readings, a relay for routing, tiles settling into a tree for root cause).

## 11. Explaining our choices
Even as an MVP, the site shows its reasoning. Edit the words, not the layouts:
1. **`/method`:** the full story, from `src/content/method.js` (`METHOD_SECTIONS`, `MVP_LIMITS`).
2. **In-app "Design notes":** a toggle in the top bar shows dashed "Why:" callouts (`APP_NOTES`) next to the KPIs, alerts, machine list, chart bands, root-cause picker, root-cause card and repairs export. Each links to its section of `/method`. It shows nothing on pages that have no note (Machines, Alerts). Turn it on while presenting.
3. **Founder and legal pages:** `founder.js` and `legal.js`.

Lines marked `TODO` in `method.js` are drafts to confirm with the hardware and data teammates.

## 12. Quality decisions and open items
**Done (from two critiques, 52/72 then 59/80, and a polish pass):**
- Contrast fixed on the Log in button, clay text and placeholders; heading order fixed on Machines.
- Assign-first alerts with Undo, False alarm and Unassign; 44px targets.
- Repair form with context, fewer chips and a resolved banner; root-cause card; 404 pages; layered card shadows.

**Open (found but not fixed):**
- **P1:** a stale "Assigned…" toast can follow you onto the repair form on phones and cover "Mark resolved". The toast should clear on navigation.
- **P1:** the Repairs table is about 775px wide inside a phone screen; it should become a card list under the `md` breakpoint.
- **P2:** 30 min and Fixed are pre-selected in the repair form, so they can be saved unchosen.
- **P2:** the Design notes toggle highlights but shows nothing on pages with no note.
- **P2:** mobile alert rows wrap "False alarm" onto a second line.
- **P2:** two `/method` near-misses: the "Home" breadcrumb (4.35:1) and the olive section labels (4.36:1).
- **P3:** small hit areas (logo link, landing "Log in", the machine link on the repair page); landing buttons use 0.98 press scale against 0.96 elsewhere.
- **SEO and sharing:** the pages are built in the browser, so the HTML the server sends is empty. There is no `<h1>` or `<main>` in it, no sharing-preview tags and no canonical link, and unknown URLs return a normal 200 rather than a 404. The audit also warned about 10 TTF/OTF font files and about 1.6 MB of fonts in the build (woff2 would be smaller); I haven't traced where they come from.
- **Placeholders to replace:** the founder text, "Team Rwt" and the empty contact in `legal.js`, and the `TODO` lines in `method.js`.

## 13. Tooling
- Project skills installed in `.claude/skills/`: `impeccable`, `make-interfaces-feel-better`, `transitions-dev`, `transitions-polish`, the `gsap-*` set (unused: the site uses Motion, not GSAP), `awwwards`, `jury` and `anatomy`. `awwwards` builds whole new sites, so do not run it on this project without a plan, because it would rewrite this file.
- Critique snapshots are saved in `.impeccable/critique/`.
- The `jury` run is **unfinished**: its screenshots in `.jury/` predate several changes and its audit was empty.

## 14. Implementation notes
- `src/index.css`: all tokens in Tailwind v4's `@theme` block. There is no `tailwind.config`.
- Routes: `/`, `/method`, `/founder`, `/legal`, `/login`, `/app`, `/app/machines`, `/app/machines/:id`, `/app/alerts`, `/app/alerts/:id/repair`, `/app/repairs`, and a 404.
- Mock data in `src/data/mock.js`; everything resets on reload. To connect real data, replace the initial values and the actions in `src/data/store.jsx` and keep the shapes.
- Run it: `npm install` then `npm run dev` (Node 20+). A production check is `npm run build`.

## Verification
- Run the dev server. Check the landing page and dashboard at desktop and 375px widths.
- Contrast check on all text and status pairs. Confirm no clay or moss appears inside `/app`.
- Demo script: landing → About → Founder → How we built it → Open the demo → turn on Design notes → healthy dashboard → Simulate fault → Assign to me (try Undo) → Log repair with a root cause → "Repair logged" banner → the repair appears in the exportable log and in Top root causes.
