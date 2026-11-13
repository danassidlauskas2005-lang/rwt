// ─────────────────────────────────────────────────────────────────────────────
// Copy for the /product page: the physical device. EDIT THIS FILE.
//
// Only what the team has said so far is written here: a small clip-on device that fits on a
// mechanical part, sends its readings to the site and raises a warning when they drift.
// TODO: add real specs once the hardware team confirms them (what it measures, size, battery,
// how it connects) and a photo of the device. Nothing below claims a number we have not checked.
// ─────────────────────────────────────────────────────────────────────────────

export const DEVICE = {
  kicker: 'The product',
  title: 'A small device that clips onto the part you worry about.',
  lede: 'Rwt is a physical sensor. You clip it onto a machine, and it watches that one part for you.',
  figure: 'Router', // a Hairline isometric figure; see src/components/brand/Figure.jsx
  figureLabel: 'An isometric drawing of the Rwt sensor',
  points: [
    {
      title: 'It clips on',
      text: 'It fits on the pump, motor or gearbox you are worried about. No wiring, and no shutdown to install.',
    },
    {
      title: 'It keeps watching',
      text: 'It sends its readings around the clock, so you see a change as it starts, not at the next walk-round.',
    },
    {
      title: 'It warns you',
      text: 'When the readings drift to a worrying level, the device raises a warning, and an engineer goes to check.',
    },
  ],
}
