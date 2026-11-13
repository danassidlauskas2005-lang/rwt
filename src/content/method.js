// ─────────────────────────────────────────────────────────────────────────────
// "How we built it" content — EDIT THIS FILE to explain your own choices.
// Everything on /method, the landing-page teaser and the in-app "Why?" notes
// reads from here, so you never have to touch layout code to change the words.
// Lines marked TODO are drafts to check with the hardware / data teammates.
// ─────────────────────────────────────────────────────────────────────────────

export const METHOD_INTRO = {
  kicker: 'How we built it',
  title: 'An MVP, built with reasons.',
  lede:
    'Rwt was built in a hackathon, but every part of it is a decision. This page lays out what we chose, why, and what we would do next with more time.',
}

// Each section renders as a block on /method with an isometric figure beside it.
// figure: any Hairline component name (Router, Terrain, Relay, Settle, Exploded, Phone, Plot, Branches, Slow…)
export const METHOD_SECTIONS = [
  {
    id: 'hardware',
    kicker: '01 · Hardware',
    title: 'Why a clip-on sensor',
    figure: 'Router',
    body: [
      'Most factories already own machines that work, but were never built to report how they feel. Replacing or rewiring them is expensive, so we went the other way: a small device that clips onto the part you are worried about.',
      // TODO: confirm sensors, board and radio with the hardware team
      'It measures vibration and temperature, the two signals that change first when bearings wear, parts loosen or cooling fails, and sends a reading every few seconds over Wi-Fi.',
    ],
    decisions: [
      { choice: 'Clip-on, not built-in', why: 'Fits machines that are already running, with no downtime to install.' },
      { choice: 'Vibration + temperature', why: 'Cheap sensors that catch the most common mechanical faults early.' },
    ],
  },
  {
    id: 'detection',
    kicker: '02 · Detection',
    title: 'How we decide what is “worrying”',
    figure: 'Terrain',
    body: [
      'A fixed number does not work for every machine, because a healthy pump and a healthy fan vibrate very differently. So each device first learns a baseline for its own machine.',
      // TODO: replace with the exact rule the data teammate implements
      'Readings are then compared against three bands: normal, warning and critical. For vibration we start from the bands in the ISO 10816 standard and tighten them per machine as the baseline settles.',
    ],
    decisions: [
      { choice: 'Per-machine baseline', why: 'Fewer false alarms than one global threshold.' },
      { choice: 'Three bands, not a score', why: 'An engineer can read “7.2 mm/s, critical above 7.1” instantly. A score of 0.83 means nothing on the floor.' },
    ],
  },
  {
    id: 'alerting',
    kicker: '03 · Alerting',
    title: 'Getting the warning to the right person',
    figure: 'Relay',
    body: [
      'A warning is only useful if someone acts on it. Every alert moves through four clear states: new, acknowledged, assigned and resolved, so nothing is quietly ignored.',
      'Alerts always say what happened, with a number and a unit, then what to do next.',
    ],
    decisions: [
      { choice: 'Explicit alert states', why: 'Everyone can see who owns a problem and nothing falls through the cracks.' },
      { choice: 'Plain-language messages', why: '“Bearing temp on Pump 3 is 18% above normal” beats “ALERT 0x3F”.' },
    ],
  },
  {
    id: 'repair',
    kicker: '04 · Repair & learn',
    title: 'Why the engineer reports the root cause',
    figure: 'Settle',
    body: [
      'Sensors can tell you that something changed. Only the engineer standing next to the machine knows why. So closing an alert means recording the root cause, what was done and whether it is really fixed.',
      'Over time this builds a labelled history of real faults: the data needed to move from “something is wrong” to “this is probably the bearing”.',
    ],
    decisions: [
      { choice: 'Root cause is required', why: 'Without it the data cannot teach us anything.' },
      { choice: 'Mobile-first, under a minute', why: 'If reporting is slow, engineers skip it, and the loop breaks.' },
    ],
  },
  {
    id: 'software',
    kicker: '05 · Software',
    title: 'The stack, layer by layer',
    figure: 'Exploded',
    body: [
      // TODO: fill in the backend / database you actually use
      'Device → ingest API → database → this web app. The front-end is React with Tailwind, Recharts for the live charts, and isometric line figures from the open-source Hairline library for the illustrations.',
    ],
    decisions: [
      { choice: 'React + Tailwind', why: 'Fast to build in a hackathon, with design tokens shared across every page.' },
      { choice: 'Two faces, one brand', why: 'An expressive landing page to explain the idea; a calm, readable app for daily use.' },
    ],
  },
  {
    id: 'design',
    kicker: '06 · Design',
    title: 'Why the app looks so calm',
    figure: 'Phone',
    body: [
      'The landing page is earthy and expressive because its job is to explain. The app is quiet on purpose: neutral colours everywhere, so the only bright colour on screen is a machine that needs attention.',
      'Status is never shown by colour alone. Every state also has an icon and a word, for colour-blind users and for bright factory floors.',
    ],
    decisions: [
      { choice: 'Status colours only mean status', why: 'Red always means critical, never decoration.' },
      { choice: 'Usage over substance', why: 'Engineers and clients need answers, not animations.' },
    ],
  },
]

export const MVP_LIMITS = {
  title: 'What is MVP, and what is next',
  now: [
    'Mock data in the web app while the device feed is wired up',
    'Simple threshold bands per machine',
    'One organisation, no user roles yet',
  ],
  next: [
    'Predict the likely root cause from past repairs',
    'Battery-powered device with longer-range radio',
    'Client reports emailed automatically each month',
  ],
}

// Short "Why?" notes shown inside the app when Design notes are switched on.
export const APP_NOTES = {
  kpis: 'Five numbers, in the order you would act on them. Healthy is shown so clients see good news too.',
  alerts: 'Alerts sit above everything else because they are the only thing that needs action. Each one says what happened and what to do next.',
  machines: 'Machines are sorted worst-first, so a problem is never below the fold.',
  chart: 'The bands are the machine’s own normal, warning and critical ranges. You can see how close a reading is to trouble, not just whether it crossed a line.',
  rootCause: 'Root cause is the one required choice. It is what turns repairs into data that can predict the next fault.',
  rootCauses: 'Every repair ends with a root cause, so counting them shows the pattern behind the alerts. Fixing the most common cause once beats fixing its symptoms every week.',
  repairs: 'Every repair can be exported as CSV or printed to PDF, so clients get a record without asking.',
}
