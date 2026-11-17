/** The root mark: a seedling whose taproot branches into roots that end in sensor nodes. */
export function RootMark({ className = 'size-7', tone = 'dark' }) {
  const bg = tone === 'dark' ? '#4A3728' : '#F7F3EC'
  const fg = tone === 'dark' ? '#F7F3EC' : '#4A3728'
  const leaf = tone === 'dark' ? '#9AAB6A' : '#5E6B3F'
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <rect width="200" height="200" rx="44" fill={bg} />
      <g transform="translate(0 -8)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g fill={leaf} stroke="none">
          <path d="M100 58 C86 58 76 48 74 34 C88 34 98 44 100 58Z" />
          <path d="M100 58 C114 58 124 48 126 34 C112 34 102 44 100 58Z" />
        </g>
        <g stroke={fg}>
          <path d="M100 58 C100 90 96 120 100 180" strokeWidth="12" />
          <path d="M99 84 C80 86 58 90 44 112" strokeWidth="8" />
          <path d="M98 114 C82 118 70 130 62 152" strokeWidth="7" />
          <path d="M101 76 C120 78 142 82 158 100" strokeWidth="8" />
          <path d="M102 106 C120 110 134 122 140 144" strokeWidth="7" />
        </g>
        <g fill={fg} stroke="none">
          <circle cx="44" cy="112" r="8" />
          <circle cx="62" cy="152" r="7" />
          <circle cx="158" cy="100" r="8" />
          <circle cx="140" cy="144" r="7" />
          <circle cx="100" cy="180" r="7" />
        </g>
      </g>
    </svg>
  )
}

export default function Wordmark({ tone = 'dark', showPronunciation = false, className = '' }) {
  const text = tone === 'dark' ? 'text-bark' : 'text-bone'
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <RootMark tone={tone} />
      {/* Pronunciation sits directly under the name */}
      <span className="flex flex-col">
        <span className={`font-display text-2xl font-semibold leading-none tracking-tight ${text}`}>rwt</span>
        {showPronunciation && (
          <span className={`mt-0.5 text-[11px] italic leading-none opacity-70 ${text}`}>pronounced “root”</span>
        )}
      </span>
    </span>
  )
}
