import { Link } from 'react-router-dom'

const base =
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-[color,background-color,border-color,scale] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 disabled:pointer-events-none'

const variants = {
  primary: 'bg-brand text-white hover:bg-bark',
  secondary: 'border border-line bg-surface text-ink hover:bg-stone-50',
  ghost: 'text-muted hover:bg-stone-100 hover:text-ink',
  danger: 'bg-critical text-white hover:bg-critical-ink',
}

// 44px tall on phones (field engineers, one thumb), 40px from md up (the dense-desktop minimum)
const sizes = {
  sm: 'h-11 px-3.5 text-sm md:h-10',
  md: 'h-11 px-4 text-sm md:h-10',
  lg: 'h-12 px-6 text-base',
}

/**
 * Pass `to` to render a router Link, otherwise a <button>.
 * Buttons shrink to 96% while pressed; pass `static` to switch that off.
 */
export default function Button({ variant = 'primary', size = 'md', to, className = '', children, static: noPress = false, ...props }) {
  const cls = `${base} ${noPress ? '' : 'active:scale-[0.96]'} ${variants[variant]} ${sizes[size]} ${className}`
  if (to) {
    return (
      <Link to={to} className={cls} {...props}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" className={cls} {...props}>
      {children}
    </button>
  )
}
