// ─────────────────────────────────────────────────────────────────────────────
// Legal copy for /legal and the footers — EDIT THIS FILE.
//
// Every statement here was checked against what the code actually does (no cookies, no storage,
// no analytics, no network calls from the app, fonts from Google Fonts). If you change the app
// in a way that breaks one of them (add analytics, a real login, uploads, a backend), change the
// matching line here too. Jokes are fine; false statements are not.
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
  lede: 'Rwt is a hackathon prototype. Nobody is buying anything, we collect almost nothing, and this page says so in fewer words than a lawyer would. It is not legal advice, because we are not lawyers.',
}

// id is the #anchor the footer links point at
export const LEGAL_SECTIONS = [
  {
    id: 'demo',
    title: 'This is a demo.',
    items: [
      'Every machine on this site is made up. Pump 3 is not really failing; it has never had a bad day, because it has never had a day.',
      'Readings, alerts and repair history are sample data, generated in your browser. No real device is connected.',
      'Rwt is a prototype, not a certified safety system. Please do not use it to decide whether real equipment is safe to run. If something is genuinely smoking, step away and call a qualified engineer. They will not need an app to confirm it.',
      'Anything you log here lives in this browser tab and disappears when you refresh. Our database is, technically, your short-term memory.',
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy, in one breath.',
    items: [
      'The Rwt code sends your data nowhere. There are no cookies, no analytics and no trackers, and so no cookie banner pretending to value your privacy.',
      'The login form is decorative. It does not read what you type, so please do not enter a real password. “Any details will work” is a promise we can keep.',
      'The repair form lets you attach photos. They stay in this browser tab and are never uploaded.',
      'The contact form on the home page works the same way. It builds a summary of your answers on screen and sends nothing anywhere, so please keep anything private out of it.',
      'Like every website, whoever hosts these files may keep ordinary access logs, such as your IP address and the time of your visit. That is the host’s doing; Rwt does not read or store it.',
      'One real exception: fonts. The site loads its typefaces from Google Fonts, so your browser asks Google’s servers for them, and Google can see your IP address and browser details. We do not control that. Hosting the fonts ourselves is on the “with more time” list.',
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
