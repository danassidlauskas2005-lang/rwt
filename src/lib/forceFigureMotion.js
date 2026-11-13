// Keep the Hairline isometric figures looping even when the OS asks for reduced motion.
//
// Hairline has no option for this: it reads `matchMedia('(prefers-reduced-motion: reduce)')`
// and stops `play` when it matches. We answer "no" to that exact query only, so other
// code (Motion, CSS media queries) still respects the visitor's setting.
//
// Must be imported before anything that imports '@lucasmarkes/hairline' (see main.jsx).
// To undo: delete this file and its import in main.jsx.
const QUERY = '(prefers-reduced-motion: reduce)'

if (typeof window !== 'undefined' && window.matchMedia) {
  const original = window.matchMedia.bind(window)
  window.matchMedia = (query) => {
    const mql = original(query)
    if (query.replace(/\s+/g, ' ').trim() !== QUERY) return mql
    // Same object, but `matches` is always false
    return new Proxy(mql, {
      get(target, prop) {
        if (prop === 'matches') return false
        const value = Reflect.get(target, prop, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  }
}
