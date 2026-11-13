/** The root mark: a stem that branches into roots. */
export function RootMark({ className = 'size-7', tone = 'dark' }) {
  const bg = tone === 'dark' ? '#4A3728' : '#F7F3EC'
  const fg = tone === 'dark' ? '#F7F3EC' : '#4A3728'
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill={bg} />
      <g fill="none" stroke={fg} strokeWidth="2.2" strokeLinecap="round">
        <path d="M16 5v10" />
        <path d="M16 15c0 4-5 5-7 10" />
        <path d="M16 15c0 4 5 5 7 10" />
        <path d="M16 15v12" />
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
