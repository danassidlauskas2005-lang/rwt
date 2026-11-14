// ─────────────────────────────────────────────────────────────────────────────
// "How we built it" content: EDIT THIS FILE to change the words on /method.
// The text comes from the team's document "Rwt – How We Built It" (14 Nov 2026).
// Layout code never needs to change for a wording edit.
// ─────────────────────────────────────────────────────────────────────────────

export const METHOD_INTRO = {
  kicker: 'Behind the scenes',
  title: 'How we built Rwt.',
  lede:
    'A short tour: what Rwt does, how we built it, where your data lives, how the AI assistant helps, the sensor, and what you see in the app.',
}

// Each section renders as a block on /method with an isometric figure beside it.
//   body      paragraphs
//   decisions cards: a short lead-in (choice) and its explanation (why)
//   points    a plain check list
//   short     the label on the contents chip at the top (falls back to title)
// figure: any Hairline component name (Router, Terrain, Relay, Settle, Exploded, Phone…)
export const METHOD_SECTIONS = [
  {
    id: 'what',
    kicker: 'The idea',
    title: 'What Rwt does',
    short: 'What Rwt does',
    figure: 'Exploded',
    body: [
      'Rwt helps you look after your machines. You add a machine, and Rwt finds its manual online. When something breaks, you describe the problem and an AI assistant suggests what to check and how to fix it. Rwt can also find replacement parts in online shops.',
      'Every repair you log is saved. The next time something goes wrong with that machine, the assistant already knows its history.',
      'We are a team of three. We built Rwt with:',
    ],
    decisions: [
      { choice: 'Supabase', why: 'An online service that stores the data, handles logins and runs our server code.' },
      { choice: 'Claude', why: 'An AI model, for repair advice.' },
      { choice: 'Firecrawl', why: 'A tool that reads web pages, to find manuals and parts.' },
      { choice: 'A small sensor board (ESP32)', why: 'An optional extra. Rwt works fully without it.' },
    ],
  },
  {
    id: 'steps',
    kicker: 'The process',
    title: 'How we built it, step by step',
    short: 'Step by step',
    figure: 'Relay',
    body: [],
    decisions: [
      { choice: 'The data', why: 'We planned how Rwt stores machines, problems, AI answers and repairs, and how they connect.' },
      { choice: 'Accounts and privacy', why: 'We added sign-in, and made sure each person can see only their own machines.' },
      { choice: 'The AI assistant', why: 'We connected the parts that find manuals, give repair advice and search shops for parts.' },
      { choice: 'The app', why: 'A teammate designed the screens, and we linked them to the real data and the assistant.' },
      { choice: 'The sensor', why: 'We connected a temperature sensor on a grain silo so Rwt can watch it live.' },
      { choice: 'Email warnings', why: 'Rwt emails you if the silo gets too warm.' },
      { choice: 'Keeping costs down', why: 'Rwt looks up a manual only once per machine and problem, so we don’t pay for the same search twice.' },
    ],
  },
  {
    id: 'data',
    kicker: 'Privacy',
    title: 'Where your data lives and how it stays safe',
    short: 'Your data',
    figure: 'Terrain',
    body: ['Everything is stored in one secure online database run on Supabase.'],
    decisions: [
      { choice: 'Only you see your machines', why: 'The database itself checks who owns each machine before showing anything. Someone who isn’t signed in sees nothing.' },
      { choice: 'Shared manuals', why: 'If two people own the same model, Rwt downloads its manual once and both use it.' },
      { choice: 'Passwords to outside services stay hidden', why: 'The secret keys for the AI, the web search and email sit on the server, never in your browser.' },
      { choice: 'Live updates', why: 'Screens refresh by themselves when something changes. You never need to reload the page.' },
    ],
  },
  {
    id: 'ai',
    kicker: 'AI',
    title: 'How the AI assistant helps',
    short: 'The AI',
    figure: 'Settle',
    body: ['The assistant doesn’t guess. It answers using your machine’s manual, its past repairs and, if there is one, its sensor readings.'],
    decisions: [
      { choice: 'You add a machine', why: 'Rwt searches the web for its manual and saves it.' },
      { choice: 'You describe a problem', why: 'The assistant reads the relevant parts of the manual and the machine’s history.' },
      { choice: 'You get advice', why: 'You get the steps to try, how confident the assistant is, and which parts may need replacing.' },
      { choice: 'You get part offers', why: 'Rwt searches online shops and shows prices, links and whether each part is in stock.' },
      { choice: 'You log the repair', why: 'You record what fixed it and whether the advice helped. The next answer for that machine takes this into account.' },
    ],
  },
  {
    id: 'sensor',
    kicker: 'Hardware',
    title: 'The smart sensor',
    short: 'The sensor',
    figure: 'Router',
    body: ['As a demo, we put a small temperature sensor inside a grain silo. It sends readings to Rwt over Wi-Fi.'],
    decisions: [
      { choice: 'It only sends what matters', why: 'It sends a reading when the temperature changes by half a degree, and otherwise a quick “still here” every minute.' },
      { choice: 'It doesn’t lose data', why: 'If Wi-Fi drops, the sensor keeps up to 100 readings and sends them once it’s back online, with the correct times.' },
      { choice: 'Rwt decides when to warn you', why: 'At 20 °C or more, Rwt opens a warning. At 27 °C or more, the warning becomes critical.' },
      { choice: 'It ignores faulty readings', why: 'Impossible values, such as those from a loose wire, are thrown away.' },
      { choice: 'It’s private', why: 'Each sensor has its own secret code, and only the silo’s owner can see its data.' },
    ],
  },
  {
    id: 'app',
    kicker: 'Screens',
    title: 'What you see in the app',
    short: 'In the app',
    figure: 'Phone',
    body: [],
    points: [
      'A status for each machine: healthy, warning, critical, in repair or offline.',
      'An AI card on each machine, and an “Ask AI” button on every warning.',
      'A live temperature chart for the silo. New points appear as they arrive, and the sensor shows “Offline” if it goes quiet for 3 minutes.',
      'An email alerts switch for the silo. It also lists the last 5 warning emails and whether each was delivered.',
    ],
  },
]

// Short "Why?" notes. They are not shown any more (the Design notes button was removed) but the
// WhyNote component still reads them, so they stay here.
export const APP_NOTES = {
  kpis: 'Five numbers, in the order you would act on them. Healthy is shown so clients see good news too.',
  alerts: 'Alerts sit above everything else because they are the only thing that needs action. Each one says what happened and what to do next.',
  machines: 'Machines are sorted worst-first, so a problem is never below the fold.',
  chart: 'The bands are the machine’s own normal, warning and critical ranges. You can see how close a reading is to trouble, not just whether it crossed a line.',
  rootCause: 'Root cause is the one required choice. It is what turns repairs into data that can predict the next fault.',
  rootCauses: 'Every repair ends with a root cause, so counting them shows the pattern behind the alerts. Fixing the most common cause once beats fixing its symptoms every week.',
  repairs: 'Every repair can be exported as CSV or printed to PDF, so clients get a record without asking.',
}
