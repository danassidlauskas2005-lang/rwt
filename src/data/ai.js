import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

// AI assistant data for one alert (DB: issue). Everything is written by the Edge Functions
// (diagnose, scrape-parts, scrape-docs); this hook reads it and listens for realtime changes,
// so the UI updates by itself while the AI is thinking or the shop search is running.

async function invoke(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    // FunctionsHttpError hides the JSON body; dig it out for a readable message
    let msg = error.message
    try {
      const j = await error.context?.json?.()
      if (j?.error) msg = j.error
    } catch {
      /* keep generic message */
    }
    throw new Error(msg)
  }
  return data
}

export function useIssueAI(issueId, deviceId) {
  const [messages, setMessages] = useState([])
  const [recs, setRecs] = useState([])
  const [parts, setParts] = useState([])
  const [offers, setOffers] = useState([])
  const [docs, setDocs] = useState({ status: 'none', count: 0, list: [] })
  const [loaded, setLoaded] = useState(false)
  const [sending, setSending] = useState(false)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const partIds = useRef([])

  const load = useCallback(async () => {
    if (!issueId) return
    const [m, r, p, d] = await Promise.all([
      supabase.from('ai_messages').select('*').eq('issue_id', issueId).order('created_at'),
      supabase.from('recommendations').select('*').eq('issue_id', issueId).order('created_at'),
      supabase.from('parts').select('*').eq('issue_id', issueId).order('created_at'),
      supabase.from('devices').select('device_model_id, device_models(docs_status)').eq('id', deviceId).maybeSingle(),
    ])
    setMessages(m.data ?? [])
    setRecs(r.data ?? [])
    setParts(p.data ?? [])
    partIds.current = (p.data ?? []).map((x) => x.id)
    if (partIds.current.length) {
      const o = await supabase.from('part_offers').select('*').in('part_id', partIds.current).order('match_score', { ascending: false })
      setOffers(o.data ?? [])
    } else setOffers([])
    const modelId = d.data?.device_model_id
    if (modelId) {
      const { data: list } = await supabase
        .from('device_docs')
        .select('id, title, source_url, doc_type')
        .eq('device_model_id', modelId)
        .order('created_at')
      setDocs({ status: d.data.device_models?.docs_status ?? 'none', count: list?.length ?? 0, list: list ?? [] })
    } else setDocs({ status: 'no_model', count: 0, list: [] })
    setLoaded(true)
  }, [issueId, deviceId])

  useEffect(() => {
    setLoaded(false)
    load()
    if (!issueId) return
    const f = `issue_id=eq.${issueId}`
    const ch = supabase
      .channel(`ai-${issueId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ai_messages', filter: f }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recommendations', filter: f }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'parts', filter: f }, load)
      // offers have no issue_id; reload when any offer for our parts arrives
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'part_offers' }, (e) => {
        if (partIds.current.includes(e.new?.part_id)) load()
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'device_models' }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [issueId, load])

  const thinking = sending || messages.some((m) => m.role === 'assistant' && m.status === 'pending')
  // a search older than 4 min was cut off by the server's time limit: do not block the buttons forever
  const partsBusy =
    searching || parts.some((p) => p.status === 'searching' && Date.now() - new Date(p.updated_at).getTime() < 4 * 60 * 1000)

  const ask = async (message) => {
    setError('')
    setSending(true)
    try {
      await invoke('diagnose', { issue_id: issueId, message: message?.trim() || undefined })
    } catch (e) {
      setError(e.message)
    } finally {
      setSending(false)
      load()
    }
  }

  // Shop search (scrape-parts, runs ~20-60 s in the background; results arrive via realtime).
  //   findParts()          -> every part of this alert that has no offers yet
  //   findParts({ query }) -> a part the user typed
  //   findParts({ partId }) -> search one part again
  const findParts = async ({ query, partId } = {}) => {
    setError('')
    setSearching(true)
    try {
      const res = await invoke('scrape-parts', partId ? { part_id: partId } : { issue_id: issueId, query: query?.trim() || undefined })
      if (res?.status === 'nothing_to_search') setError('Nothing new to search. Type a part name to look for it in shops.')
    } catch (e) {
      setError(e.message)
    } finally {
      setSearching(false)
      load()
    }
  }

  // Look up manuals again (replaces the old ones only if better ones are found)
  const rescanDocs = async () => {
    setError('')
    setDocs((d) => ({ ...d, status: 'scraping' }))
    try {
      await invoke('scrape-docs', { device_id: deviceId, force: true })
    } catch (e) {
      setError(e.message)
      load()
    }
  }

  const setRecStatus = async (id, status) => {
    setRecs((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)))
    const { error: err } = await supabase.from('recommendations').update({ status }).eq('id', id)
    if (err) setError(err.message)
  }

  const setPartStatus = async (id, status) => {
    setParts((ps) => ps.map((p) => (p.id === id ? { ...p, status } : p)))
    const { error: err } = await supabase.from('parts').update({ status }).eq('id', id)
    if (err) setError(err.message)
  }

  return { loaded, messages, recs, parts, offers, docs, thinking, partsBusy, error, ask, findParts, rescanDocs, setRecStatus, setPartStatus }
}

/**
 * AI credits of the signed-in user (DB: my_ai_credits). Accounts created after the limit get one manual
 * lookup, one AI answer and one parts search; older accounts are unlimited. Re-reads when `version` changes.
 */
export function useAiCredits(version) {
  const [credits, setCredits] = useState(null)
  useEffect(() => {
    let live = true
    supabase.rpc('my_ai_credits').then(({ data, error }) => {
      if (live && !error) setCredits(data)
    })
    return () => {
      live = false
    }
  }, [version])
  return credits
}

// Fire-and-forget: look up manuals for a new machine's brand + model
export function scrapeDocs(deviceId) {
  return supabase.functions.invoke('scrape-docs', { body: { device_id: deviceId } }).catch((e) => console.warn('scrape-docs', e))
}
