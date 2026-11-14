// ─────────────────────────────────────────────────────────────────────────────
// Copy for the "Under the hood" part of /how-it-works: EDIT THIS FILE to change the words.
// The text comes from the team's document "Rwt – Technical Architecture" (14 Nov 2026).
// Layout code never needs to change for a wording edit.
//
// kind tells the page how to draw a section:
//   parts   the four building blocks, drawn as a small diagram (nodes: app, server, helpers, sensor)
//   cards   a title and a sentence each
//   list    an intro line, a check list and a closing note
//   flows   "what happens when…": a numbered list of steps per situation
//   notes   plain points
// ─────────────────────────────────────────────────────────────────────────────

export const ARCH_INTRO = {
  kicker: 'Under the hood',
  title: 'What is running behind the screens',
  lede:
    'For the curious: the four parts Rwt is made of, how your data stays private, what it keeps track of, and what happens behind the scenes in each situation.',
}

export const ARCH_SECTIONS = [
  {
    id: 'parts',
    kind: 'parts',
    short: 'Building blocks',
    title: 'The building blocks',
    intro: 'Rwt is made of four parts that work together:',
    nodes: [
      { key: 'app', title: 'The app you use', text: 'A website where you add machines, report problems and read advice.' },
      { key: 'server', title: 'The server and database', text: 'We use Supabase, an online service that stores everything, handles sign-in and runs Rwt’s behind-the-scenes code.' },
      { key: 'helpers', title: 'Outside helpers', text: 'Claude, an AI model, gives repair advice. Firecrawl reads web pages to find manuals and parts. Resend sends warning emails.' },
      { key: 'sensor', title: 'An optional sensor', text: 'A small board (ESP32) with a temperature probe, fitted in a grain silo for our demo. Rwt works fully without it.' },
    ],
  },
  {
    id: 'privacy',
    kind: 'cards',
    short: 'Privacy',
    title: 'Keeping your data private',
    cards: [
      { title: 'You see only your own machines', text: 'The database checks who owns each machine before it shows or changes anything.' },
      { title: 'No sign-in, no access', text: 'Someone who isn’t signed in sees nothing.' },
      { title: 'The AI can’t be faked', text: 'Only Rwt’s server can save AI answers. Your browser can’t pretend to be the assistant.' },
      { title: 'Secret keys stay hidden', text: 'The passwords Rwt uses for the AI, the web search and email live on the server, never in your browser.' },
      { title: 'The sensor has its own secret code', text: 'Rwt stores only a scrambled version of it, so the code can’t be read even from the database.' },
    ],
  },
  {
    id: 'keeps',
    kind: 'list',
    short: 'What it keeps',
    title: 'What Rwt keeps track of',
    intro: 'For each machine, Rwt keeps:',
    items: [
      'The machine itself: brand, model, serial number, location and status.',
      'Its manual, saved once per model and shared by everyone who owns that model.',
      'Problems you reported, and your full conversation with the assistant about each one.',
      'Advice and parts the assistant suggested, and shop offers for those parts.',
      'Repairs: what was done, whether it worked and whether the advice helped.',
      'Sensor readings, if the machine has a sensor.',
    ],
    outro:
      'When you ask for help, Rwt gathers all of this into one package for the assistant. That is why its advice is about your machine, not machines in general.',
  },
  {
    id: 'flows',
    kind: 'flows',
    short: 'Walkthroughs',
    title: 'What happens when…',
    flows: [
      {
        title: 'You add a machine',
        icon: 'Plus',
        steps: [
          'You enter the brand and model.',
          'Rwt checks whether it already has that model’s manual. If not, it searches the web for it and saves it.',
          'Each manual is looked up at most once per machine and problem, which keeps costs down.',
        ],
      },
      {
        title: 'You report a problem',
        icon: 'MessageSquareWarning',
        steps: [
          'You describe what’s wrong.',
          'Rwt collects the machine’s manual, history and recent sensor readings, and sends them to the AI with your question.',
          'You get step-by-step advice, how confident the AI is, and a list of parts that may need replacing.',
          'The whole conversation is saved, so you can ask follow-up questions later.',
        ],
      },
      {
        title: 'You need a part',
        icon: 'Package',
        steps: [
          'Rwt searches online shops and shows prices, links and whether each part is in stock.',
          'The search takes about a minute. Results appear on screen as they come in.',
        ],
      },
      {
        title: 'You finish a repair',
        icon: 'Wrench',
        steps: [
          'You note what fixed it and whether the advice helped.',
          'Next time, the AI sees this and gives better advice for that machine.',
        ],
      },
      {
        title: 'The sensor sends a reading',
        icon: 'Radio',
        steps: [
          'The sensor measures the silo’s temperature.',
          'It sends a reading when the temperature changes by half a degree, and otherwise a short “still here” signal every minute.',
          'If Wi-Fi drops, it keeps up to 100 readings and sends them later with the correct times.',
          'Rwt saves each reading and adds it to the live chart in the app.',
          'If no reading arrives for 3 minutes, the app shows the sensor as “Offline”.',
        ],
      },
      {
        title: 'The temperature gets too high',
        icon: 'Thermometer',
        steps: [
          '20 °C or more: Rwt opens a warning on the machine.',
          '27 °C or more: the warning becomes critical.',
          'The warning stays open until someone marks it as solved. It never disappears by itself.',
          'The sensor itself never decides anything. All the rules live in Rwt, so we can change them without touching the device.',
        ],
      },
      {
        title: 'Rwt emails you',
        icon: 'Mail',
        steps: [
          'When a warning opens, you get one email.',
          'If it becomes critical, you get one more.',
          'You never get the same email twice, so your inbox doesn’t fill up.',
          'The app shows the last 5 emails and whether each was delivered.',
          'For now, this works only for our demo silo.',
        ],
      },
    ],
  },
  {
    id: 'why',
    kind: 'cards',
    short: 'Why this way',
    title: 'Why it’s built this way',
    cards: [
      { title: 'Rules live in the database', text: 'Limits like “one email per warning” or “one manual search per problem” hold even if many things happen at once.' },
      { title: 'Paid services are used only from the server', text: 'That keeps costs and secret keys under control.' },
      { title: 'Screens update by themselves', text: 'You never need to refresh to see new readings, parts or emails.' },
    ],
  },
  {
    id: 'limits',
    kind: 'notes',
    short: 'Limitations',
    title: 'Current limitations',
    notes: [
      'The sensor’s connection isn’t fully locked down yet. It is fine for a demo, but it will be strengthened.',
      'Manual search matches words, not meaning, so it can miss answers phrased differently.',
      'Some part offers come from shops outside the EU, priced in pounds or dollars.',
      'Email warnings work only for the demo silo.',
    ],
  },
]
