# Rwt (pronounced "root")

Clip-on sensors that listen to machines, warn before they fail, and let engineers record the root cause.

## Run it

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Where things are

| Path | What |
|---|---|
| `DESIGN.md` | Design system: vibe, voice, colours, type, pages, isometric figures |
| `src/index.css` | Design tokens (Tailwind v4 `@theme`) and Hairline figure themes |
| `src/content/method.js` | **All "How we built it" text and in-app design notes. Edit the words here.** |
| `src/data/mock.js` | Mock machines, alerts and repairs. Keep these shapes when wiring the real device feed |
| `src/data/store.jsx` | App state and actions (acknowledge, assign, log repair, simulate fault) |
| `src/pages/Landing.jsx` | Public landing page |
| `src/pages/Method.jsx` | `/method`: our choices and method |
| `src/pages/app/*` | Dashboard, machines, alerts, repair form, repairs log |

## Demo flow

Landing → How we built it → Log in (any details) → Dashboard → **Simulate fault** → Assign to me → Log repair → machine returns to Healthy → repair shows in the exportable log. Turn on **Design notes** in the top bar to show the "why" behind each part.

Isometric figures: [Hairline](https://github.com/lucasmarkes/hairline) (MIT).
