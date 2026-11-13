import { useState } from 'react'
import { BookOpen, Check, ChevronDown, ExternalLink, Loader2, RefreshCw, Send, ShieldAlert, ShoppingCart, Sparkles, X } from 'lucide-react'
import { useIssueAI } from '../../data/ai'
import { Card, CardHeader } from '../ui/Card'
import Button from '../ui/Button'
import { StatusPill } from '../ui/Status'
import { timeAgo } from '../../lib/format'

// AI repair assistant for one alert: diagnosis chat, repair steps, parts and shop offers.
// Data comes from the diagnose / scrape-parts Edge Functions and updates live.

const SEV_TO_STATUS = { low: 'healthy', medium: 'warning', high: 'critical', critical: 'critical' }
const SEV_LABEL = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' }
const pct = (n) => (n == null ? '–' : `${Math.round(n * 100)}%`)

// Tiny, safe markdown: paragraphs, numbered / bulleted lists, **bold**. No HTML injection.
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((t, i) =>
    t.startsWith('**') && t.endsWith('**') ? <strong key={i}>{t.slice(2, -2)}</strong> : t,
  )
}
function Markdown({ text }) {
  const blocks = []
  let list = null
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const ol = line.match(/^\s*\d+[.)]\s+(.*)/)
    const ul = line.match(/^\s*[-*•]\s+(.*)/)
    if (ol || ul) {
      const type = ol ? 'ol' : 'ul'
      if (!list || list.type !== type) blocks.push((list = { type, items: [] }))
      list.items.push((ol || ul)[1])
      continue
    }
    list = null
    if (!line.trim()) continue
    blocks.push({ type: 'p', text: line.replace(/^#+\s*/, '') })
  }
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {blocks.map((b, i) =>
        b.type === 'p' ? (
          <p key={i}>{inline(b.text)}</p>
        ) : b.type === 'ol' ? (
          <ol key={i} className="list-decimal space-y-1 pl-5">
            {b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}
          </ol>
        ) : (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}
          </ul>
        ),
      )}
    </div>
  )
}

const hostOf = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** Manuals the AI can read for this model: clickable list + "Search again" */
function Manuals({ docs, onRescan }) {
  const [open, setOpen] = useState(false)
  const busy = docs.status === 'scraping' || docs.status === 'queued'
  const label = {
    done: docs.count ? `${docs.count} manual${docs.count === 1 ? '' : 's'} found` : 'No manuals found',
    scraping: 'Looking up manuals…',
    queued: 'Looking up manuals…',
    failed: docs.count ? `${docs.count} manual${docs.count === 1 ? '' : 's'} found` : 'No manuals found',
    none: 'Manuals not looked up yet',
    no_model: 'Add brand + model to use manuals',
  }[docs.status] ?? 'Manuals not looked up yet'
  return (
    <div className="rounded-lg border border-line">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm"
      >
        <span className="inline-flex items-center gap-2 font-medium">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <BookOpen className="size-4" aria-hidden />}
          {label}
        </span>
        <ChevronDown className={`size-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-3 border-t border-line px-4 py-3">
          {docs.list?.length ? (
            <ul className="space-y-2">
              {docs.list.map((d) => (
                <li key={d.id} className="text-sm">
                  {d.source_url ? (
                    <a href={d.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
                      {d.title || 'Manual'} <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                    </a>
                  ) : (
                    <span className="font-medium">{d.title || 'Manual'}</span>
                  )}
                  <span className="ml-2 text-xs text-muted">{hostOf(d.source_url)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              {docs.status === 'no_model'
                ? 'Give this machine a brand and model so the manuals can be found.'
                : 'No manual for this model was found yet. The AI answers from general engineering knowledge.'}
            </p>
          )}
          {docs.status !== 'no_model' && (
            <Button size="sm" variant="secondary" onClick={onRescan} disabled={busy}>
              <RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} aria-hidden /> {busy ? 'Searching…' : 'Search manuals again'}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** Which manuals an answer is based on */
function Sources({ sources }) {
  if (!sources?.length) return <p className="mt-2 text-xs text-muted">Based on general engineering knowledge, not a manual.</p>
  return (
    <div className="mt-2 border-t border-stone-200 pt-2">
      <p className="text-xs font-semibold text-muted">Sources</p>
      <ul className="mt-1 space-y-0.5">
        {sources.map((x) => (
          <li key={x.n} className="text-xs">
            <span className="text-muted">[doc {x.n}] </span>
            {x.url ? (
              <a href={x.url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand hover:underline">
                {x.title}
              </a>
            ) : (
              x.title
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Diagnosis({ s }) {
  const d = s?.diagnosis
  if (!d) return null
  return (
    <div className="space-y-4">
      {d.safety_warnings?.length > 0 && (
        <div className="flex gap-3 rounded-lg border border-critical/30 bg-critical-soft p-4 text-sm text-critical-ink">
          <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <ul className="space-y-1">
            {d.safety_warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
      )}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold">Likely causes</h3>
          <StatusPill status={SEV_TO_STATUS[d.severity]} label={`${SEV_LABEL[d.severity]} severity`} />
          <span className="text-xs text-muted">AI confidence {pct(d.confidence)}</span>
          {s.needs_technician && <span className="text-xs font-medium text-warning-ink">Needs a technician</span>}
        </div>
        <ul className="mt-3 space-y-2.5">
          {d.likely_causes.map((c, i) => (
            <li key={i}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{c.cause}</span>
                <span className="shrink-0 tabular-nums text-muted">{pct(c.probability)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                <div className="h-full rounded-full bg-brand" style={{ width: pct(c.probability) }} />
              </div>
              {c.evidence && <p className="mt-1 text-xs text-muted">{c.evidence}</p>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Chat({ messages, thinking }) {
  const visible = messages.filter((m) => m.role === 'user' || (m.role === 'assistant' && m.status !== 'pending'))
  return (
    <ol className="space-y-3">
      {visible.map((m) =>
        m.role === 'user' ? (
          <li key={m.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm text-white">
            {m.content}
          </li>
        ) : m.status === 'error' ? (
          <li key={m.id} className="max-w-[90%] rounded-2xl rounded-bl-md border border-critical/30 bg-critical-soft px-4 py-2.5 text-sm text-critical-ink">
            The AI could not answer: {m.error || 'unknown error'}
          </li>
        ) : (
          <li key={m.id} className="max-w-[90%] rounded-2xl rounded-bl-md bg-stone-100 px-4 py-3 text-ink">
            <Markdown text={m.content} />
            {m.structured && 'sources_used' in m.structured && <Sources sources={m.structured.sources} />}
            <p className="mt-2 text-xs text-muted">{timeAgo(new Date(m.created_at).getTime())}</p>
          </li>
        ),
      )}
      {thinking && (
        <li className="flex max-w-[90%] items-center gap-2 rounded-2xl rounded-bl-md bg-stone-100 px-4 py-3 text-sm text-muted" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Reading the manuals and this machine's history. Usually 30–60 s.
        </li>
      )}
    </ol>
  )
}

function Recommendations({ recs, onStatus }) {
  const shown = recs.filter((r) => r.status !== 'dismissed')
  if (!shown.length) return null
  return (
    <div>
      <h3 className="text-sm font-semibold">What to do</h3>
      <ul className="mt-3 space-y-3">
        {shown.map((r) => {
          const done = r.status === 'done'
          return (
            <li key={r.id} className={`rounded-lg border border-line p-4 ${done ? 'opacity-60' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={`font-medium ${done ? 'line-through' : ''}`}>{r.title}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {SEV_LABEL[r.severity]} · confidence {pct(r.confidence)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant={done ? 'secondary' : 'primary'} onClick={() => onStatus(r.id, done ? 'active' : 'done')}>
                    <Check className="size-4" aria-hidden /> {done ? 'Undo' : 'Done'}
                  </Button>
                  {!done && (
                    <Button size="sm" variant="ghost" onClick={() => onStatus(r.id, 'dismissed')} aria-label={`Dismiss ${r.title}`}>
                      <X className="size-4" aria-hidden />
                    </Button>
                  )}
                </div>
              </div>
              {r.body && <p className="mt-2 text-sm text-stone-700">{r.body}</p>}
              {r.steps?.length > 0 && (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {r.steps.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const PART_STATUS = {
  identified: 'Not searched yet',
  searching: 'Searching shops…',
  found: 'Offers found',
  not_found: 'No offers found',
  ordered: 'Ordered',
  installed: 'Installed',
  not_needed: 'Not needed',
}
const AVAIL = { in_stock: 'In stock', out_of_stock: 'Out of stock', preorder: 'Pre-order', unknown: 'Stock unknown' }

function Parts({ parts, offers, busy, onFind, onPartStatus }) {
  if (!parts.length) return null
  const canSearch = parts.some((p) => p.status === 'identified' || p.status === 'not_found')
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Parts you may need</h3>
        {canSearch && (
          <Button size="sm" variant="secondary" onClick={onFind} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ShoppingCart className="size-4" aria-hidden />}
            {busy ? 'Searching shops…' : 'Find in shops'}
          </Button>
        )}
      </div>
      <ul className="mt-3 space-y-3">
        {parts.map((p) => {
          const mine = offers.filter((o) => o.part_id === p.id)
          return (
            <li key={p.id} className="rounded-lg border border-line p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {p.quantity > 1 && `${p.quantity}× `}
                    {p.name}
                    {p.part_number && <span className="ml-1.5 font-mono text-xs text-muted">{p.part_number}</span>}
                  </p>
                  {p.reason && <p className="mt-0.5 text-sm text-stone-700">{p.reason}</p>}
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  {p.status === 'searching' && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                  {PART_STATUS[p.status]}
                </span>
              </div>
              {mine.length > 0 && (
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {mine.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div className="min-w-0">
                        <a href={o.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
                          {o.shop_name || new URL(o.url).hostname}
                          <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                        <p className="truncate text-xs text-muted">{o.title}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 text-xs">
                        <span className="text-muted">{AVAIL[o.availability] ?? AVAIL.unknown}</span>
                        <span className="text-muted">match {pct(o.match_score)}</span>
                        <span className="font-semibold tabular-nums">
                          {o.price != null ? `${Number(o.price).toFixed(2)} ${o.currency ?? ''}` : 'Price on site'}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {(p.status === 'found' || p.status === 'ordered') && (
                <div className="mt-2 flex gap-1">
                  {p.status === 'found' && (
                    <Button size="sm" variant="ghost" onClick={() => onPartStatus(p.id, 'ordered')}>Mark ordered</Button>
                  )}
                  {p.status === 'ordered' && (
                    <Button size="sm" variant="ghost" onClick={() => onPartStatus(p.id, 'installed')}>Mark installed</Button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function AiAssistant({ alert, machine }) {
  const ai = useIssueAI(alert.id, machine.id)
  const [text, setText] = useState('')
  const latest = [...ai.messages].reverse().find((m) => m.role === 'assistant' && m.status === 'complete' && m.structured)
  const s = latest?.structured
  const started = ai.messages.length > 0

  const send = (e) => {
    e?.preventDefault()
    if (ai.thinking) return
    const msg = text
    setText('')
    ai.ask(msg)
  }

  return (
    <Card>
      <CardHeader
        title="AI repair assistant"
        subtitle={alert.title || 'Current alert'}
      />
      <div className="space-y-6 p-5">
        <Manuals docs={ai.docs} onRescan={ai.rescanDocs} />
        {!ai.loaded ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : !started ? (
          <div className="rounded-lg bg-brand-soft p-4">
            <p className="text-sm">
              The AI reads this machine's manuals, its past alerts and repairs, and the latest sensor readings, then suggests likely causes,
              repair steps and parts.
            </p>
            <Button className="mt-3" onClick={() => ai.ask('')} disabled={ai.thinking}>
              {ai.thinking ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
              {ai.thinking ? 'Diagnosing…' : 'Diagnose with AI'}
            </Button>
          </div>
        ) : null}

        {s && <Diagnosis s={s} />}

        {started && <Chat messages={ai.messages} thinking={ai.thinking} />}

        {s?.follow_up_questions?.length > 0 && !ai.thinking && (
          <div className="rounded-lg border border-dashed border-stone-300 p-4">
            <p className="text-sm font-semibold">The AI would like to know</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700">
              {s.follow_up_questions.map((q, i) => <li key={i}>{q}</li>)}
            </ul>
          </div>
        )}

        {started && (
          <form onSubmit={send} className="flex gap-2">
            <label className="sr-only" htmlFor={`ai-input-${alert.id}`}>Message the AI</label>
            <textarea
              id={`ai-input-${alert.id}`}
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) send(e)
              }}
              placeholder="Describe what you see or answer the questions above…"
              className="min-h-11 flex-1 resize-y rounded-lg border border-line bg-surface px-3 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
            />
            <Button type="submit" size="lg" disabled={ai.thinking || !text.trim()} aria-label="Send">
              {ai.thinking ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Send className="size-5" aria-hidden />}
            </Button>
          </form>
        )}

        {ai.error && (
          <p role="alert" className="rounded-lg bg-critical-soft px-4 py-3 text-sm text-critical-ink">
            {ai.error}
          </p>
        )}

        <Recommendations recs={ai.recs} onStatus={ai.setRecStatus} />
        <Parts parts={ai.parts} offers={ai.offers} busy={ai.partsBusy} onFind={ai.findParts} onPartStatus={ai.setPartStatus} />
      </div>
    </Card>
  )
}
