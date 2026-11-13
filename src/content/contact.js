// ─────────────────────────────────────────────────────────────────────────────
// The smart contact form on the home page (#contact). EDIT THIS FILE to change the questions.
//
// How it is "smart":
//   * It asks one question at a time, as taps, not a blank message box.
//   * The path shortens when answers allow it: "just having a look" skips straight to the end,
//     and "no date yet" skips the budget question.
//   * The budget choices change with the number of machines.
//   * It ends with a brief and a few tailored lines, so the first conversation starts informed.
//
// Placeholders: the budget ranges and the currency (€) are guesses. Replace them with numbers
// that make sense for you. Nothing is sent anywhere yet; see deliver() at the bottom.
// ─────────────────────────────────────────────────────────────────────────────

export const CONTACT_INTRO = {
  title: 'Tell us about your machines.',
  lede: 'A few quick taps and we will know where to start. No email to write, nothing to explain twice.',
}

export const CONTACT_PROMISES = [
  'About a minute, and mostly taps.',
  'The questions get shorter when your answers allow it.',
  'In this demo nothing leaves your browser.',
]

// Budget ranges by fleet size. value is stored; label is shown; phrase is used in sentences.
const BUDGETS = {
  small: [
    { value: 'b1', label: 'Under €1,000', phrase: 'under €1,000' },
    { value: 'b2', label: '€1,000 to €5,000', phrase: '€1,000 to €5,000' },
    { value: 'b3', label: '€5,000 to €15,000', phrase: '€5,000 to €15,000' },
    { value: 'unsure', label: 'Not sure yet', phrase: '' },
  ],
  medium: [
    { value: 'b4', label: 'Under €5,000', phrase: 'under €5,000' },
    { value: 'b5', label: '€5,000 to €25,000', phrase: '€5,000 to €25,000' },
    { value: 'b6', label: '€25,000 to €100,000', phrase: '€25,000 to €100,000' },
    { value: 'unsure', label: 'Not sure yet', phrase: '' },
  ],
  large: [
    { value: 'b7', label: 'Under €25,000', phrase: 'under €25,000' },
    { value: 'b8', label: '€25,000 to €100,000', phrase: '€25,000 to €100,000' },
    { value: 'b9', label: '€100,000 to €250,000', phrase: '€100,000 to €250,000' },
    { value: 'b10', label: '€250,000 or more', phrase: '€250,000 or more' },
    { value: 'unsure', label: 'Not sure yet', phrase: '' },
  ],
}

const tier = (count) => (count === 'one' || count === 'few' ? 'small' : count === 'many' ? 'large' : 'medium')

export const QUESTIONS = {
  what: {
    title: 'What would you like Rwt to watch?',
    hint: 'Pick the closest one.',
    options: [
      { value: 'pumps', label: 'Pumps and motors' },
      { value: 'gearboxes', label: 'Gearboxes and compressors' },
      { value: 'lines', label: 'Fans, conveyors and process lines' },
      { value: 'mix', label: 'A mix across a whole site' },
      { value: 'other', label: 'Something else' },
      { value: 'explore', label: 'Nothing yet, just having a look' },
    ],
  },
  count: {
    title: 'How many machines are we talking about?',
    hint: 'A rough number is fine.',
    options: [
      { value: 'one', label: 'Just one problem machine' },
      { value: 'few', label: '2 to 10' },
      { value: 'some', label: '11 to 50' },
      { value: 'many', label: 'More than 50' },
      { value: 'unsure', label: 'Not sure yet' },
    ],
  },
  when: {
    title: 'When would you like it running?',
    hint: 'No date yet is a fine answer.',
    options: [
      { value: 'asap', label: 'Within a month' },
      { value: 'quarter', label: 'Within three months' },
      { value: 'year', label: 'Later this year' },
      { value: 'explore', label: 'No date yet' },
    ],
  },
  budget: {
    title: 'What budget feels right?',
    hint: 'This only helps us come prepared.',
  },
  you: {},
}

// What each step shows as a short row in the final brief
export const BRIEF_ROWS = [
  { key: 'what', label: 'To watch' },
  { key: 'count', label: 'How many' },
  { key: 'when', label: 'Running by' },
  { key: 'budget', label: 'Budget' },
]

export const optionsFor = (step, a) => (step === 'budget' ? BUDGETS[tier(a.count)] : QUESTIONS[step]?.options ?? [])

export const titleFor = (step, a) =>
  step === 'you'
    ? a.what === 'explore'
      ? 'Anything you would like to ask us?'
      : 'Who should we talk to?'
    : QUESTIONS[step].title

export function labelOf(step, a) {
  const o = optionsFor(step, a).find((x) => x.value === a[step])
  if (!o) return ''
  return step === 'what' && a.what === 'other' && a.whatOther.trim() ? `Something else: ${a.whatOther.trim()}` : o.label
}

// The steps to show, given the answers so far
export function pathFor(a) {
  if (a.what === 'explore') return ['what', 'you']
  return ['what', 'count', 'when', a.when === 'explore' ? null : 'budget', 'you'].filter(Boolean)
}

export const nextStepAfter = (step, a) => {
  const p = pathFor(a)
  return p[Math.min(p.indexOf(step) + 1, p.length - 1)]
}

// Clear answers that no longer apply after a change, so a stale one never reaches the brief
export function tidy(a) {
  const n = { ...a }
  if (n.what === 'explore') {
    n.count = ''
    n.when = ''
    n.budget = ''
  }
  if (n.what !== 'other') n.whatOther = ''
  if (n.when === 'explore') n.budget = ''
  if (n.budget && !optionsFor('budget', n).some((o) => o.value === n.budget)) n.budget = ''
  return n
}

const WHAT_LINES = {
  pumps: 'We will bring example vibration and temperature limits for pumps and motors.',
  gearboxes: 'We will bring example limits for gearboxes and compressors, and how an alert reaches an engineer.',
  lines: 'We will bring example limits for fans, conveyors and process lines.',
  mix: 'We will suggest which machines to clip first, starting with the ones that cost you most when they stop.',
  other: 'We will start by asking what the machine does, so we can suggest sensible limits.',
  explore: 'We will answer your question and walk you through the demo.',
}
const COUNT_LINES = {
  one: 'Starting with one machine is a good way to see the alerts and the repair log in your own plant.',
  few: 'We will suggest a pilot on the two or three machines that hurt most.',
  some: 'We will suggest a pilot first, then a rollout in stages.',
  many: 'We will talk about rolling out in waves, not all at once.',
  unsure: 'We will help you decide which machines are worth watching first.',
}
const WHEN_LINES = {
  asap: 'You want it soon, so the first call will be a short fit check.',
  quarter: 'Three months leaves room for a pilot before a full rollout.',
  year: 'There is no rush, so we can start with what to measure.',
  explore: 'With no date yet, we will keep it to what is possible.',
}

// Lines that show the visitor their answers shaped what happens next
export function nextSteps(a) {
  const budget = optionsFor('budget', a).find((o) => o.value === a.budget)
  const budgetLine = !budget
    ? ''
    : budget.value === 'unsure'
      ? 'We will lay out a few options, so the budget is easier to decide.'
      : `We will shape the first plan around a budget of ${budget.phrase}.`
  return [WHAT_LINES[a.what], COUNT_LINES[a.count], WHEN_LINES[a.when], budgetLine].filter(Boolean)
}

// ─────────────────────────────────────────────────────────────────────────────
// DEMO MODE: this sends nothing. To go live, send `brief` to your own backend or a form
// service here and return { sent: true }. If you do, also change the privacy lines in
// src/content/legal.js: they currently say the form sends nothing anywhere.
// ─────────────────────────────────────────────────────────────────────────────
// ── Required contact details ─────────────────────────────────────────────────
// Name and a way to reach you are required. Each check returns an error message, or '' when fine.
// "Reach" accepts an email, a phone number (at least 7 digits) or a link, because the field says so.
export function checkName(value) {
  return value.trim() ? '' : 'Tell us what to call you.'
}

export function checkReach(value) {
  const v = value.trim()
  if (!v) return 'Add an email, phone number or link so we can reply.'
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
  const phone = /^[+()\d\s.-]+$/.test(v) && v.replace(/\D/g, '').length >= 7
  const link = /^(https?:\/\/|www\.)\S+\.\S+$/i.test(v) || /^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(v)
  return email || phone || link ? '' : 'That does not look like an email, phone number or link.'
}

export async function deliver(brief) { // eslint-disable-line no-unused-vars
  return { sent: false }
}
