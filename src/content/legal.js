// ─────────────────────────────────────────────────────────────────────────────
// Legal copy for /legal and the footers — EDIT THIS FILE.
//
// Checked against the code in November 2026, after the back end was added:
//   sign-in and the database ......... Supabase (src/lib/supabase.js, src/data/auth.jsx)
//   AI advice ........................ Claude, via the "diagnose" server function
//   manuals and parts ................ Firecrawl, via "scrape-docs" and "scrape-parts"
//   warning emails ................... Resend, via the "send-alert-email" server function and a database
//                                      trigger (added by the team on 14 Nov). Only approved accounts
//                                      (the alert_email_allowlist table) get them for now.
//   no cookies, analytics or trackers  none in src/; the session token sits in local storage
//   repair photos .................... not uploaded; only the file names are saved
//   contact form ..................... sends nothing (deliver() in src/content/contact.js)
//   fonts ............................ Google Fonts
// NOT checked: that the emails actually send (the code is in the repo; I have not run it) and the
// database's own ownership rules. If you add analytics, uploads or another outside service, or
// change any of the above, change the matching line here too. Jokes are fine; false statements
// are not.
//
// This is not legal advice. If Rwt leaves the hackathon, have a real lawyer write the real one.
// ─────────────────────────────────────────────────────────────────────────────

export const LEGAL = {
  team: 'Team Rwt', // TODO: your team name
  // TODO: add a team email or GitHub link, e.g. 'hello@yourteam.dev'. While this is null the
  // contact line is simply left out of the page.
  contact: null,
  updated: 'November 2026',
  tagline: 'Sample data. Real roots.',
}

export const LEGAL_INTRO = {
  title: 'The fine print, but friendly.',
  lede: 'Rwt is a hackathon prototype. Nobody is buying anything, and this page says what we store and who handles it in fewer words than a lawyer would. It is not legal advice, because we are not lawyers.',
}

// id is the #anchor the footer links point at
export const LEGAL_SECTIONS = [
  {
    id: 'demo',
    title: 'This is a demo.',
    items: [
      'The machines on the home page are samples. Pump 3 is not really failing; it has never had a bad day, because it has never had a day.',
      'In the app, the machines are yours. The “Load demo plant” button fills your account with seven sample machines, and their readings are simulated and marked as sample data. “Simulate fault” is a demo helper that pushes a fault reading so you can watch an alert appear.',
      'Rwt is a prototype, not a certified safety system. Please do not use it to decide whether real equipment is safe to run. If something is genuinely smoking, step away and call a qualified engineer. They will not need an app to confirm it.',
      'What you add in the app is saved to your account, so it is still there when you come back.',
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy, in plain words.',
    items: [
      'You sign in with an email and a password, and Supabase handles the login. Rwt keeps you signed in with a token in your browser’s local storage. We do not set cookies, and there are no analytics or trackers, so there is no cookie banner pretending to value your privacy.',
      'What you add is stored in an online database run by Supabase: your machines, problems, repairs and sensor readings. The database checks who owns each machine before it shows anything, so you only see your own. Someone who is not signed in sees nothing.',
      'When you ask the AI assistant for help, Rwt sends your description of the problem, the machine’s details, the relevant parts of its manual, its past repairs and, if there is one, its sensor readings to Claude, an AI model made by Anthropic. Claude writes the advice you see.',
      'To find manuals, Rwt searches the web through Firecrawl for your machine’s brand and model followed by “manual”. To find parts, it searches online shops for the parts the assistant suggests. Manuals are shared between people who own the same model. Your machines, problems and repairs are never shown to other users.',
      'The secret keys for the AI, the web search and email stay on the server and never reach your browser.',
      'For now, email alerts are only switched on for our demo silo and a short list of approved accounts. Where they are on, Rwt sends warning emails to the address on the account. They go out through Resend, an email delivery service, which handles that address and the text of each warning.',
      'The repair form lets you attach photos. They are not uploaded; only their file names are saved in the repair notes.',
      'The contact form on the home page builds a summary of your answers on screen and sends nothing anywhere, so please keep anything private out of it.',
      'Like every website, whoever hosts these files may keep ordinary access logs, such as your IP address and the time of your visit. That is the host’s doing; Rwt does not read or store it.',
      'Fonts too: the site loads its typefaces from Google Fonts, so your browser asks Google’s servers for them, and Google can see your IP address and browser details. We do not control that. Hosting the fonts ourselves is on the “with more time” list.',
    ],
  },
]

export const CREDITS_INTRO =
  'Rwt stands on the shoulders of people who gave their work away. Each project keeps its own licence; the links go to the source.'

export const CREDITS = [
  { name: 'React and React DOM', license: 'MIT', href: 'https://react.dev' },
  { name: 'React Router', license: 'MIT', href: 'https://reactrouter.com' },
  { name: 'Tailwind CSS', license: 'MIT', href: 'https://tailwindcss.com' },
  { name: 'Vite', license: 'MIT', href: 'https://vite.dev' },
  { name: 'Motion', license: 'MIT', href: 'https://motion.dev' },
  { name: 'Recharts', license: 'MIT', href: 'https://recharts.org' },
  { name: 'Supabase JavaScript client', license: 'MIT', href: 'https://supabase.com' },
  { name: 'Lucide icons', license: 'ISC', href: 'https://lucide.dev' },
  { name: 'Hairline, the isometric line figures', license: 'MIT', href: 'https://github.com/lucasmarkes/hairline' },
  { name: 'Fraunces, Inter and JetBrains Mono', license: 'SIL Open Font License 1.1', href: 'https://fonts.google.com' },
]

export const WHO_TO_BLAME = {
  title: 'Who to blame.',
  items: [
    'The Rwt name, the copy and the pump drawings are ours; please do not pass off our pump as yours. It has worked hard.',
    'If Rwt ever becomes a real product, a real lawyer will write the real version of this page.',
  ],
}
