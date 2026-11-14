// ─────────────────────────────────────────────────────────────────────────────
// The first-login tour: EDIT THIS FILE to change the words or the order.
// Each step lights up one menu item and shows a short note beside it.
//   target  the menu item's path, exactly as it is in AppShell's NAV list
//   title   the heading of the note
//   text    one or two short sentences
// The tour starts once, after someone's first sign-in. "Take the tour" (the ? button in the top
// bar) runs it again.
// ─────────────────────────────────────────────────────────────────────────────

export const TOUR_STEPS = [
  {
    target: '/app',
    title: 'Dashboard',
    text: 'Every machine shows healthy, warning, critical, in repair or offline. The 24-hour strip shows how every part is doing, quiet ones too.',
  },
  {
    target: '/app/machines',
    title: 'Machines',
    text: 'Add a machine with its brand and model, and Rwt finds its manual. No machine yet? Load the demo plant.',
  },
  {
    target: '/app/alerts',
    title: 'Alerts',
    text: 'Assign one to yourself, then press Ask AI for likely causes, steps and parts.',
  },
  {
    target: '/app/repairs',
    title: 'Repair log',
    text: 'Every repair you log is kept here: what was done, whether it worked and whether the advice helped.',
  },
  {
    target: '/app/guide',
    title: 'Repair guide AI',
    text: 'Pick an open alert and follow the AI’s steps. Log the repair when you are done, and the next advice for that machine is better.',
  },
]
