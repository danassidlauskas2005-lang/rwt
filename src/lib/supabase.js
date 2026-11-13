import { createClient } from '@supabase/supabase-js'

// Both values are public by design (the publishable key only works together with RLS).
// Set them in .env.local for local dev and in the hosting provider's env vars for production.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  // Fail loudly in dev instead of silently showing an empty app
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local.')
}

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
