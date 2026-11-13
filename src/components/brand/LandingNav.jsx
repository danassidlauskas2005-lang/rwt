import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Menu, X } from 'lucide-react'
import Wordmark from './Wordmark'

// No display class here: each use adds its own, so "hidden" on phones is not overridden
const LINK = 'items-center whitespace-nowrap text-sand/80 transition-colors hover:text-bone'
const ITEM =
  'flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-bark transition-colors hover:bg-sand focus-visible:bg-sand focus-visible:outline-none'

// What the "About" menu holds. Add a row here to add a link.
const ABOUT = [
  { label: 'Founder', to: '/founder' },
  { label: 'How we built it', to: '/method' },
]

function AboutItem({ item, onPick }) {
  return item.to ? (
    <Link to={item.to} className={ITEM} onClick={onPick}>
      {item.label}
    </Link>
  ) : (
    <a href={item.href} className={ITEM} onClick={onPick}>
      {item.label}
    </a>
  )
}

/**
 * Landing-page navigation: two anchors, an About menu (founder + method), and the demo button.
 * On phones the links fold into a menu; the demo button stays in the bar.
 */
export default function LandingNav({ buttonClass }) {
  const [about, setAbout] = useState(false)
  const [mobile, setMobile] = useState(false)
  const aboutRef = useRef(null)
  const mobileRef = useRef(null)

  // Close on outside click or Escape; Escape puts focus back on the button that opened it.
  useEffect(() => {
    if (!about && !mobile) return
    const onDown = (e) => {
      if (about && !aboutRef.current?.contains(e.target)) setAbout(false)
      if (mobile && !mobileRef.current?.contains(e.target)) setMobile(false)
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      const owner = about ? aboutRef : mobileRef
      owner.current?.querySelector('button')?.focus()
      setAbout(false)
      setMobile(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [about, mobile])

  const close = () => {
    setAbout(false)
    setMobile(false)
  }

  return (
    <nav aria-label="Main" className="relative z-30 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
      <Wordmark tone="light" showPronunciation />

      <div className="flex items-center gap-6 text-sm">
        {/* Wide screens */}
        <a href="#how" className={`${LINK} hidden sm:inline-flex`}>
          How it works
        </a>
        <a href="#product" className={`${LINK} hidden sm:inline-flex`}>
          The product
        </a>

        <div ref={aboutRef} className="relative hidden sm:block">
          <button
            type="button"
            aria-expanded={about}
            aria-controls="about-links"
            onClick={() => setAbout((v) => !v)}
            className={`${LINK} inline-flex gap-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-clay-light`}
          >
            About
            <ChevronDown
              className={`size-4 transition-transform duration-200 ${about ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>
          {about && (
            <div
              id="about-links"
              className="absolute right-0 top-full mt-3 w-48 rounded-xl bg-bone p-1.5 shadow-lg shadow-black/30"
            >
              {ABOUT.map((item) => (
                <AboutItem key={item.label} item={item} onPick={close} />
              ))}
            </div>
          )}
        </div>

        <Link to="/login" className={`${buttonClass} min-h-11 whitespace-nowrap sm:min-h-0`}>
          Open the demo
        </Link>

        {/* Phones: the links fold into a menu */}
        <div ref={mobileRef} className="-mr-3 sm:hidden">
          <button
            type="button"
            aria-expanded={mobile}
            aria-controls="landing-menu"
            aria-label={mobile ? 'Close menu' : 'Open menu'}
            onClick={() => setMobile((v) => !v)}
            className="grid size-11 place-items-center rounded-lg text-sand hover:text-bone focus-visible:outline-2 focus-visible:outline-clay-light"
          >
            {mobile ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
          {mobile && (
            <div
              id="landing-menu"
              className="absolute inset-x-6 top-full -mt-2 rounded-xl bg-bone p-1.5 shadow-lg shadow-black/30"
            >
              <a href="#how" className={ITEM} onClick={close}>
                How it works
              </a>
              <a href="#product" className={ITEM} onClick={close}>
                The product
              </a>
              {ABOUT.map((item) => (
                <AboutItem key={item.label} item={item} onPick={close} />
              ))}
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
