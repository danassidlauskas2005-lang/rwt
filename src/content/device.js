// ─────────────────────────────────────────────────────────────────────────────
// Copy for the /product page: the physical device. EDIT THIS FILE.
//
// Only what the team has said so far is written here: a small modular sensor for a mechanical
// part. It may need an electrical connection (done during routine downtime) or it reuses the
// sensors a machine already has; it sends its readings to the site and raises a warning when
// they drift.
// TODO: add real specs once the hardware team confirms them (what it measures, size, battery,
// how it connects) and a photo of the device. Nothing below claims a number we have not checked.
// ─────────────────────────────────────────────────────────────────────────────

export const DEVICE = {
  kicker: 'The product',
  title: 'A small, modular sensor for the part you worry about.',
  lede: 'Rwt is a physical sensor. It watches that one part for you and sends what it reads to the site.',
  figure: 'Router', // a Hairline isometric figure; see src/components/brand/Figure.jsx
  figureLabel: 'An isometric drawing of the Rwt sensor',
  points: [
    {
      title: 'It connects',
      text: 'If it needs an electrical connection, that is done during routine downtime. Or it reads the sensors your machine already has, and finally puts that data to use.',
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
