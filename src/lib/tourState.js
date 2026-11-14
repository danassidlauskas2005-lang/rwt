import { supabase } from './supabase'

// Remembers who has already seen the first-login tour, in two places:
//   1. On the account (Supabase user metadata, key `rwt_tour_done`), so it follows the person to a
//      new browser or phone.
//   2. In this browser's local storage, as a backup in case saving to the account fails.
// Either one saying "done" is enough to skip the tour.
const KEY = 'rwt_tour_done'
const local = (user) => `rwt-tour:${user.id}`

export function tourSeen(user) {
  if (!user) return true
  if (user.user_metadata?.[KEY] === true) return true
  try {
    return window.localStorage.getItem(local(user)) === 'done'
  } catch {
    return false // storage blocked: fall back to the account flag alone
  }
}

export async function markTourSeen(user) {
  if (!user) return
  try {
    window.localStorage.setItem(local(user), 'done')
  } catch {
    /* storage blocked: the account flag below still works */
  }
  const { error } = await supabase.auth.updateUser({ data: { [KEY]: true } })
  if (error) console.warn('Could not save the tour flag on the account:', error.message)
}

/** Undo both flags: makes the tour start again at the next sign-in. For testing. */
export async function resetTourSeen(user) {
  if (!user) return
  try {
    window.localStorage.removeItem(local(user))
  } catch {
    /* nothing to remove */
  }
  const { error } = await supabase.auth.updateUser({ data: { [KEY]: null } })
  if (error) console.warn('Could not clear the tour flag on the account:', error.message)
}
