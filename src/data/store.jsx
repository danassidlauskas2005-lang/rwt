import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './auth'
import { DEMO_MACHINES, SENSOR_META, initialAlerts, initialRepairs, simulatedSensors } from './mock'
import { scrapeDocs } from './ai'

// App state, backed by Supabase. Every row is scoped to the logged-in user by RLS in the database,
// so these queries only ever return the current user's machines, alerts and repairs.
//
// UI words  <->  DB words
//   machine  <->  devices          (status healthy|warning|critical|repair|offline <-> ok|warning|broken|in_repair|retired)
//   alert    <->  issues           (state open|acknowledged|assigned|resolved <-> open|diagnosing|in_repair|resolved/closed)
//   repair   <->  repairs          (outcome fixed|temporary|followup <-> fixed|partially_fixed|pending)
const DataContext = createContext(null)

const MACHINE_FROM_DB = { ok: 'healthy', warning: 'warning', broken: 'critical', in_repair: 'repair', retired: 'offline' }
const MACHINE_TO_DB = { healthy: 'ok', warning: 'warning', critical: 'broken', repair: 'in_repair', offline: 'retired' }
const ALERT_FROM_DB = { open: 'open', diagnosing: 'acknowledged', awaiting_parts: 'assigned', in_repair: 'assigned', resolved: 'resolved', closed: 'resolved' }
const ALERT_TO_DB = { open: 'open', acknowledged: 'diagnosing', assigned: 'in_repair', resolved: 'resolved' }
const OUTCOME_FROM_DB = { fixed: 'fixed', partially_fixed: 'temporary', not_fixed: 'followup', pending: 'followup' }
const OUTCOME_TO_DB = { fixed: 'fixed', temporary: 'partially_fixed', followup: 'pending' }

const ts = (iso) => (iso ? new Date(iso).getTime() : Date.now())

// Sensors come only from sensor modules the user added (sensor_nodes):
//   no module            -> no sensor data at all ("No sensor module")
//   simulated module     -> sample data (demo plant only)
//   real module (ESP32 / phone) -> its readings from the last 24h, or "waiting for first reading"
export const isSimulated = (n) => n.source_type === 'simulated' || Boolean(n.capabilities?.includes('simulated'))

// Grain silo limits (same as the ingest-sensor Edge Function): warning >= 20 °C, critical >= 27 °C
export const isGrainSilo = (d) => /silo|grain|sailo|grūd/i.test(`${d.category ?? ''} ${d.name ?? ''}`)
const SILO_TEMP = { normalMax: 20, warnMax: 27 }

// Email alerts (proof of concept): only grain silos of these accounts. The database enforces the same
// rule (devices_email_alerts_guard trigger + private.alert_email_allowlist); this only hides the UI.
export const EMAIL_ALERTS_POC = ['tomaspivoras06@gmail.com']
export const canEmailAlerts = (machine, user) =>
  Boolean(
    machine &&
      user?.email &&
      EMAIL_ALERTS_POC.includes(user.email.toLowerCase()) &&
      isGrainSilo({ category: machine.type, name: machine.name }),
  )

// A real module counts as offline when it has not reported for 3 min (ESP32 heartbeat is 1 min)
export const SENSOR_OFFLINE_MS = 3 * 60 * 1000
export function sensorOffline(machine, now = Date.now()) {
  const real = (machine?.sensorNodes ?? []).filter((n) => !isSimulated(n))
  if (!real.length) return false
  const last = Math.max(0, ...real.map((n) => (n.last_seen ? ts(n.last_seen) : 0)))
  return last > 0 && now - last > SENSOR_OFFLINE_MS
}

/** Re-render every `ms` so "offline" / "x min ago" stay current without new data */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

function sensorsFor(device, status, readings, nodes) {
  if (!nodes?.length) return []
  if (nodes.some(isSimulated)) return simulatedSensors(device.id, status)
  if (!readings?.length) return []
  const build = (key, field) => {
    const history = readings.filter((r) => r[field] != null).map((r) => ({ t: ts(r.ts), v: +Number(r[field]).toFixed(2) }))
    if (!history.length) return null
    const limits = key === 'temperature' && isGrainSilo(device) ? SILO_TEMP : {}
    return { key, ...SENSOR_META[key], ...limits, history, value: history.at(-1).v, live: true }
  }
  return [build('vibration', 'vib_rms'), build('temperature', 'temp_c')].filter(Boolean)
}

function toMachine(d, readings, nodes = [], emails = []) {
  const status = MACHINE_FROM_DB[d.status] ?? 'healthy'
  const type = d.category || [d.brand, d.model].filter(Boolean).join(' ') || 'Machine'
  const sensors = sensorsFor(d, status, readings, nodes)
  const lastTs = readings?.length ? ts(readings.at(-1).ts) : undefined
  const simulated = nodes.some(isSimulated)
  return {
    id: d.id,
    name: d.name,
    type,
    brand: d.brand,
    model: d.model,
    location: d.location || '—',
    status,
    sensors,
    sensorNodes: nodes,
    // none | waiting | live | simulated
    sensorMode: !nodes.length ? 'none' : simulated ? 'simulated' : sensors.length ? 'live' : 'waiting',
    lastSeen: lastTs ?? (nodes.map((n) => (n.last_seen ? ts(n.last_seen) : 0)).reduce((a, b) => Math.max(a, b), 0) || undefined),
    hasRealData: Boolean(readings?.length),
    // Email alerts (PoC): on/off + the latest alert e-mails sent for this machine, newest first
    emailAlerts: Boolean(d.email_alerts),
    alertEmails: emails,
    // raw rows, kept so a live reading (realtime) can rebuild this machine without a full reload
    _device: d,
    _readings: readings ?? [],
  }
}

const READINGS_PER_DEVICE = 1000 // PostgREST caps a response at 1000 rows

function toAlert(i, machinesById) {
  const m = machinesById[i.device_id]
  const sensorKey = i.sensor_key || null
  const sensorNow = m?.sensors.find((s) => s.key === sensorKey)
  return {
    id: i.id,
    machineId: i.device_id,
    sensorKey,
    severity: i.severity === 'critical' ? 'critical' : 'warning',
    value: i.trigger_value ?? sensorNow?.value ?? null,
    title: i.title,
    description: i.description,
    createdAt: ts(i.created_at),
    resolvedAt: i.resolved_at ? ts(i.resolved_at) : undefined,
    state: ALERT_FROM_DB[i.status] ?? 'open',
    assignee: i.assignee_name || undefined,
    falseAlarm: i.false_alarm || undefined,
  }
}

function groupComponents(rows = []) {
  const by = {}
  for (const c of rows) (by[c.device_id] ??= []).push(c)
  return by
}
function patchComponent(all, deviceId, id, patch) {
  const list = all[deviceId]
  if (!list) return all
  return { ...all, [deviceId]: list.map((c) => (c.id === id ? { ...c, ...patch } : c)) }
}

function toRepair(r) {
  return {
    id: r.id,
    machineId: r.device_id,
    alertId: r.issue_id,
    engineer: r.engineer_name || 'Engineer',
    rootCause: r.root_cause || 'Other',
    found: r.findings || '',
    actions: r.action_taken,
    parts: r.parts_text || '',
    minutes: r.duration_minutes ?? 0,
    outcome: OUTCOME_FROM_DB[r.outcome] ?? 'followup',
    aiHelpful: r.ai_helpful,
    completedAt: ts(r.performed_at),
  }
}

export function DataProvider({ children }) {
  const { user, profile } = useAuth()
  const [machines, setMachines] = useState([])
  const [alerts, setAlerts] = useState([])
  const [repairs, setRepairs] = useState([])
  // Machine structure (silo body, vent, probe, aeration floor, fan), keyed by machine id. DB: device_components
  const [components, setComponents] = useState({})
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  // Design notes: in-app "Why?" callouts for demos (toggle in the top bar)
  const [showNotes, setShowNotes] = useState(false)

  // One toast at a time. `undo` (optional) reverses the action that raised it.
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const dismissToast = useCallback(() => {
    clearTimeout(toastTimer.current)
    setToast(null)
  }, [])
  const showToast = useCallback((message, undo) => {
    clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), message, undo })
    toastTimer.current = setTimeout(() => setToast(null), 8000)
  }, [])

  // ---------- Load everything for the logged-in user ----------
  const reload = useCallback(async (opts) => {
    if (!user) return
    const silent = opts?.silent === true
    if (!silent) setLoading(true)
    setLoadError('')
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    const [dRes, iRes, rRes, nRes, eRes, cRes] = await Promise.all([
      supabase.from('devices').select('*').order('created_at'),
      supabase.from('issues').select('*').order('created_at', { ascending: false }),
      supabase.from('repairs').select('*').order('performed_at', { ascending: false }),
      supabase.from('sensor_nodes').select('id, device_id, name, source_type, capabilities, mount_location, last_seen, created_at').order('created_at'),
      supabase
        .from('alert_emails')
        .select('id, issue_id, device_id, severity, recipient, status, error, created_at, sent_at')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('device_components').select('*').order('sort_order'),
    ])
    let err = dRes.error || iRes.error || rRes.error || nRes.error || eRes.error || cRes.error
    // Real sensor readings: one query per device that has a real module, newest first, so the latest
    // readings are never cut off by the row cap; reversed to oldest -> newest for the charts.
    const realDeviceIds = [...new Set(nRes.data?.filter((n) => !isSimulated(n)).map((n) => n.device_id) ?? [])]
    const sResList = err
      ? []
      : await Promise.all(
          realDeviceIds.map((id) =>
            supabase
              .from('sensor_readings')
              .select('device_id, ts, temp_c, vib_rms')
              .eq('device_id', id)
              .gte('ts', since)
              .order('ts', { ascending: false })
              .limit(READINGS_PER_DEVICE),
          ),
        )
    err = err || sResList.find((x) => x.error)?.error
    if (err) {
      setLoadError(err.message)
      setLoading(false)
      return
    }
    const readingsBy = {}
    sResList.forEach((res, i) => {
      if (res.data?.length) readingsBy[realDeviceIds[i]] = [...res.data].reverse()
    })
    const nodesBy = {}
    for (const n of nRes.data) (nodesBy[n.device_id] ??= []).push(n)
    const emailsBy = {}
    for (const e of eRes.data) (emailsBy[e.device_id] ??= []).push(e)
    const ms = dRes.data.map((d) => toMachine(d, readingsBy[d.id], nodesBy[d.id], emailsBy[d.id]))
    const byId = Object.fromEntries(ms.map((m) => [m.id, m]))
    setMachines(ms)
    setComponents(groupComponents(cRes.data))
    setAlerts(iRes.data.map((i) => toAlert(i, byId)))
    setRepairs(rRes.data.map(toRepair))
    setLoading(false)
  }, [user])

  useEffect(() => {
    if (user) reload()
    else {
      setMachines([])
      setAlerts([])
      setRepairs([])
      setComponents({})
    }
  }, [user, reload])

  // Live updates: new sensor readings (ESP32), server-opened alerts and device status changes.
  // RLS limits realtime events to the logged-in user's own devices. Bursts are merged into one reload.
  useEffect(() => {
    if (!user) return
    let timer = null
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => reload({ silent: true }), 1500)
    }
    // A new reading is appended to its machine right away (no reload), so the chart moves live
    const onReading = ({ new: row }) => {
      if (!row?.device_id) return
      setMachines((ms) =>
        ms.map((m) => {
          if (m.id !== row.device_id) return m
          if (!m._device) {
            soon() // machine was built locally (e.g. just added): fetch it properly
            return m
          }
          const cutoff = Date.now() - 24 * 3600 * 1000
          const readings = [...m._readings, row]
            .filter((x) => ts(x.ts) >= cutoff)
            .sort((a, b) => ts(a.ts) - ts(b.ts))
            .slice(-READINGS_PER_DEVICE)
          const nodes = m.sensorNodes.map((n) =>
            n.id === row.node_id && (!n.last_seen || ts(n.last_seen) < Date.now()) ? { ...n, last_seen: new Date().toISOString() } : n,
          )
          return { ...toMachine(m._device, readings, nodes, m.alertEmails), status: m.status, emailAlerts: m.emailAlerts }
        }),
      )
    }
    const ch = supabase
      .channel(`live-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sensor_readings' }, onReading)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'issues' }, soon)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'devices' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alert_emails' }, soon)
      // fan state changes (auto mode, module confirmation, faults) apply in place, no reload
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'device_components' }, ({ new: row }) => {
        if (row?.id) setComponents((all) => patchComponent(all, row.device_id, row.id, row))
      })
      .subscribe()
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(ch)
    }
  }, [user, reload])

  // Any failed write: tell the user and re-sync with the database
  const fail = useCallback(
    (error) => {
      if (!error) return false
      console.error(error)
      showToast(`Could not save: ${error.message}`)
      reload()
      return true
    },
    [showToast, reload],
  )

  // ---------- Small helpers (optimistic local update + DB write) ----------
  const setMachineStatus = async (id, status) => {
    setMachines((ms) => ms.map((m) => (m.id === id ? { ...m, status } : m)))
    const { error } = await supabase.from('devices').update({ status: MACHINE_TO_DB[status] }).eq('id', id)
    fail(error)
  }

  const updateAlert = async (id, patch) => {
    setAlerts((as) => as.map((a) => (a.id === id ? { ...a, ...patch } : a)))
    const row = {}
    if ('state' in patch) row.status = patch.falseAlarm ? 'closed' : ALERT_TO_DB[patch.state]
    if ('assignee' in patch) row.assignee_name = patch.assignee ?? null
    if ('falseAlarm' in patch) row.false_alarm = Boolean(patch.falseAlarm)
    if ('resolvedAt' in patch) row.resolved_at = patch.resolvedAt ? new Date(patch.resolvedAt).toISOString() : null
    const { error } = await supabase.from('issues').update(row).eq('id', id)
    fail(error)
  }

  // After a fix (or a false alarm) the simulated sensor that raised the alert reads normal again
  const settleSensor = (a) =>
    setMachines((ms) =>
      ms.map((m) =>
        m.id !== a.machineId || m.hasRealData
          ? m
          : {
              ...m,
              sensors: m.sensors.map((x) => {
                if (x.key !== a.sensorKey) return x
                const v = +(x.normalMax * 0.6).toFixed(2)
                return { ...x, value: v, history: [...x.history.slice(1), { t: Date.now(), v }] }
              }),
            },
      ),
    )

  // ---------- Email alerts (PoC: grain silo of an allow-listed account) ----------
  // When on, the database e-mails the owner once when a sensor alert opens and once when it turns critical.
  const setEmailAlerts = async (machineId, on) => {
    setMachines((ms) => ms.map((m) => (m.id === machineId ? { ...m, emailAlerts: on } : m)))
    const { error } = await supabase.from('devices').update({ email_alerts: on }).eq('id', machineId)
    if (fail(error)) return
    showToast(on ? 'Email alerts on. You will get an email when a reading goes out of range.' : 'Email alerts off.')
  }

  // ---------- Silo aeration fan (device_components kind='fan') ----------
  // Rwt stores what the fan should do (desired_on). Auto mode: ingest-sensor switches it on temperature.
  // A simulated fan (no hardware) simply runs while it is on; a real one is confirmed by its module.
  const updateFan = async (fan, patch, message) => {
    const before = fan
    setComponents((all) => patchComponent(all, fan.device_id, fan.id, patch))
    const { error } = await supabase.from('device_components').update(patch).eq('id', fan.id)
    if (error) {
      setComponents((all) => patchComponent(all, fan.device_id, fan.id, before))
      showToast(`Could not save: ${error.message}`)
      return false
    }
    if (message) showToast(message)
    return true
  }
  const setFan = (fan, on, by = 'user') =>
    updateFan(
      fan,
      { desired_on: on, desired_by: by },
      on
        ? fan.simulated
          ? 'Fan on.'
          : 'Fan on. The silo module switches it within a minute.'
        : fan.simulated
          ? 'Fan off.'
          : 'Fan off. The silo module switches it within a minute.',
    )
  const setFanAuto = (fan, on) =>
    updateFan(
      fan,
      { auto_mode: on },
      on
        ? `Auto fan on: runs from ${fan.auto_on_c} °C, stops at ${fan.auto_off_c} °C.`
        : 'Auto fan off. The fan only changes when you switch it.',
    )
  // User says the fan is not working (or that it is fixed again)
  const setFanFault = (fan, fault) =>
    updateFan(
      fan,
      { fault, fault_at: fault ? new Date().toISOString() : null },
      fault ? 'Marked: fan not working. Follow the fix guide below.' : 'Marked: fan working again.',
    )

  // ---------- Machines ----------
  const addMachine =async ({ name, type, brand, model, location, sensor }) => {
    const { data, error } = await supabase
      .from('devices')
      .insert({ user_id: user.id, name, category: type || null, brand: brand || null, model: model || null, location: location || null })
      .select()
      .single()
    if (fail(error)) return null
    let m = toMachine(data)
    let sensorToken = null
    if (sensor) {
      const res = await addSensorModule(data.id, sensor, { quiet: true })
      if (res) {
        sensorToken = res.token
        m = { ...m, sensorNodes: [res.node], sensorMode: 'waiting' }
      }
    }
    m = { ...m, sensorToken }
    setMachines((ms) => [...ms, m])
    // Brand + model known: look up manuals in the background so the AI has them when a fault comes in
    if (data.brand && data.model) {
      scrapeDocs(data.id)
      showToast(`${m.name} added. Looking up manuals for ${data.brand} ${data.model}.`)
    } else {
      showToast(`${m.name} added.`)
    }
    return m
  }

  // Permanently deletes a machine. Returns { ok: true } or { ok: false, message }; the caller shows the
  // message, so nothing is toasted here. `beforePurge` runs once the database has confirmed the delete
  // and just before the machine leaves local state, so the caller can leave the machine's page
  // without a flash of "Machine not found".
  const removeMachine = async (id, { beforePurge } = {}) => {
    const { data, error } = await supabase.from('devices').delete().eq('id', id).select('id')
    if (error) {
      console.error(error)
      await reload()
      return {
        ok: false,
        message:
          error.code === '23503'
            ? 'The database still has records linked to this machine and would not delete them. Whoever manages Supabase needs to turn on cascading deletes.'
            : `Could not remove it: ${error.message}`,
      }
    }
    // Supabase does not call a delete that touches no rows an error. It usually means the delete
    // permission (row level security) is missing, so say so instead of pretending it worked.
    if (!data?.length) {
      await reload()
      return {
        ok: false,
        message: 'The database did not delete it. It may already be gone, or deleting machines may not be allowed for your account.',
      }
    }
    beforePurge?.()
    setMachines((ms) => ms.filter((m) => m.id !== id))
    setAlerts((as) => as.filter((a) => a.machineId !== id))
    setRepairs((rs) => rs.filter((r) => r.machineId !== id))
    return { ok: true }
  }

  // One click fills a fresh account with the demo plant (machines, open alerts, repair history)
  const loadDemo = async () => {
    const { data: devs, error } = await supabase
      .from('devices')
      .insert(
        DEMO_MACHINES.map((m) => ({
          user_id: user.id,
          name: m.name,
          category: m.type,
          brand: m.brand,
          model: m.model,
          location: m.location,
          status: MACHINE_TO_DB[m.status],
        })),
      )
      .select()
    if (fail(error)) return
    const idOf = Object.fromEntries(DEMO_MACHINES.map((m, i) => [m.key, devs[i].id]))
    // Demo machines get a "simulated" sensor module: sample charts, clearly labelled as sample data
    const simRes = await supabase.from('sensor_nodes').insert(
      devs.map((d) => ({
        device_id: d.id,
        name: 'Simulated sensor',
        source_type: 'other',
        capabilities: ['simulated'],
        mount_location: 'Sample data',
        token_hash: `simulated-${crypto.randomUUID()}`,
      })),
    )
    if (fail(simRes.error)) return

    const issueRows = initialAlerts
      .filter((a) => idOf[a.machineId])
      .map((a) => ({
        device_id: idOf[a.machineId],
        user_id: user.id,
        title: `${SENSOR_META[a.sensorKey].label} above normal`,
        description: `${SENSOR_META[a.sensorKey].label} reading ${a.value} ${SENSOR_META[a.sensorKey].unit}`,
        severity: a.severity === 'critical' ? 'critical' : 'high',
        status: ALERT_TO_DB[a.state],
        sensor_key: a.sensorKey,
        trigger_value: a.value,
        assignee_name: a.assignee ?? null,
        created_at: new Date(a.createdAt).toISOString(),
      }))
    const repairRows = initialRepairs
      .filter((r) => idOf[r.machineId])
      .map((r) => ({
        device_id: idOf[r.machineId],
        user_id: user.id,
        kind: 'repair',
        action_taken: r.actions,
        findings: r.found,
        root_cause: r.rootCause,
        parts_text: r.parts,
        duration_minutes: r.minutes,
        engineer_name: r.engineer,
        outcome: OUTCOME_TO_DB[r.outcome],
        performed_at: new Date(r.completedAt).toISOString(),
      }))
    const [iRes, rRes] = await Promise.all([
      supabase.from('issues').insert(issueRows),
      supabase.from('repairs').insert(repairRows),
    ])
    if (fail(iRes.error || rRes.error)) return
    await reload()
    showToast('Demo plant loaded: 7 machines with alerts and repair history.')
  }

  // ---------- Sensor modules ----------
  // Returns { token, node }. The token is shown to the user once and flashed onto the ESP32.
  const addSensorModule = async (machineId, { type = 'esp32', name, mountLocation }, { quiet = false } = {}) => {
    const { data, error } = await supabase.rpc('create_sensor_node', {
      p_device_id: machineId,
      p_name: name || (type === 'phone' ? 'Phone sensors' : 'ESP32 module'),
      p_source_type: type,
      p_mount_location: mountLocation || null,
    })
    if (fail(error)) return null
    const node = {
      id: data.node_id,
      device_id: machineId,
      name: name || (type === 'phone' ? 'Phone sensors' : 'ESP32 module'),
      source_type: type,
      mount_location: mountLocation || null,
      last_seen: null,
    }
    setMachines((ms) =>
      ms.map((m) =>
        m.id === machineId ? { ...m, sensorNodes: [...m.sensorNodes, node], sensorMode: m.sensors.length ? m.sensorMode : 'waiting' } : m,
      ),
    )
    if (!quiet) showToast('Sensor module added. Copy its token now: it is shown only once.')
    return { token: data.token, node }
  }

  const removeSensorModule = async (machineId, nodeId) => {
    const { error } = await supabase.from('sensor_nodes').delete().eq('id', nodeId)
    if (fail(error)) return
    await reload()
    showToast('Sensor module removed.')
  }

  // ---------- Alerts ----------
  // Demo helper: push a fault reading onto a healthy machine and raise an alert
  const simulateFault = useCallback(async () => {
    const target = machines.find((m) => m.status === 'healthy' && m.sensors.length)
    if (!target) {
      showToast(
        !machines.some((m) => m.sensors.length)
          ? 'No machine has sensor data. Load the demo plant or add a sensor module first.'
          : 'Every machine with sensors already has an open problem. Resolve one to run the demo again.',
      )
      return null
    }
    const s = target.sensors[0]
    const value = +(s.warnMax * 1.15).toFixed(2)
    setMachines((ms) =>
      ms.map((m) =>
        m.id !== target.id
          ? m
          : {
              ...m,
              status: 'critical',
              sensors: m.sensors.map((x, i) =>
                i === 0 ? { ...x, value, history: [...x.history.slice(1), { t: Date.now(), v: value }] } : x,
              ),
            },
      ),
    )
    const [{ data, error }, dRes] = await Promise.all([
      supabase
        .from('issues')
        .insert({
          device_id: target.id,
          user_id: user.id,
          title: `${s.label} above critical limit`,
          description: `${s.label} reading ${value} ${s.unit} (critical above ${s.warnMax} ${s.unit})`,
          severity: 'critical',
          status: 'open',
          sensor_key: s.key,
          trigger_value: value,
        })
        .select()
        .single(),
      supabase.from('devices').update({ status: 'broken' }).eq('id', target.id),
    ])
    if (fail(error || dRes.error)) return null
    const alert = toAlert(data, { [target.id]: target })
    setAlerts((as) => [alert, ...as])
    showToast(`${target.name} just went past its critical limit. A new alert is at the top.`)
    return alert
  }, [machines, showToast, user, fail])

  // A person reports a problem by hand (no sensor needed); the AI assistant then works on it
  const reportProblem = async (machineId, { title, description, severity = 'medium' }) => {
    const m = machines.find((x) => x.id === machineId)
    const { data, error } = await supabase
      .from('issues')
      .insert({ device_id: machineId, user_id: user.id, title, description, severity, status: 'open' })
      .select()
      .single()
    if (fail(error)) return null
    const alert = toAlert(data, { [machineId]: m })
    setAlerts((as) => [alert, ...as])
    if (m && m.status === 'healthy') setMachineStatus(machineId, 'warning')
    showToast(`Problem reported on ${m?.name ?? 'the machine'}.`)
    return alert
  }

  const acknowledge = (alertId) => updateAlert(alertId, { state: 'acknowledged' })

  const assign = (alertId, assignee = profile?.name) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return
    const m = machines.find((x) => x.id === a.machineId)
    const before = { state: a.state, assignee: a.assignee, machineStatus: m?.status }
    updateAlert(alertId, { state: 'assigned', assignee })
    if (m) setMachineStatus(a.machineId, 'repair')
    showToast(`Assigned to you. ${m?.name ?? 'The machine'} is now In repair.`, () => {
      updateAlert(alertId, { state: before.state, assignee: before.assignee ?? null })
      if (m) setMachineStatus(a.machineId, before.machineStatus)
    })
  }

  // Hand an assigned alert back to the queue; the machine goes back to what the alert says
  const unassign = (alertId) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return
    const m = machines.find((x) => x.id === a.machineId)
    updateAlert(alertId, { state: 'open', assignee: null })
    setMachineStatus(a.machineId, a.severity)
    showToast(`Unassigned. ${m?.name ?? 'The alert'} is back in the queue.`)
  }

  // The sensor misread: close the alert without a repair and put the machine back to healthy
  const falseAlarm = (alertId) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return
    const m = machines.find((x) => x.id === a.machineId)
    const before = { state: a.state, assignee: a.assignee ?? null, machineStatus: m?.status }
    updateAlert(alertId, { state: 'resolved', resolvedAt: Date.now(), falseAlarm: true })
    setMachineStatus(a.machineId, 'healthy')
    settleSensor(a)
    showToast(`Marked as a false alarm. ${m?.name ?? 'The machine'} is healthy.`, () => {
      updateAlert(alertId, { ...before, resolvedAt: null, falseAlarm: false })
      if (m) setMachineStatus(m.id, before.machineStatus)
    })
  }

  const logRepair = async (alertId, report) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return
    // Any earlier "Undo" is now stale: undoing an assignment on a resolved alert would reopen it
    dismissToast()
    updateAlert(alertId, { state: 'resolved', resolvedAt: Date.now() })
    setMachineStatus(a.machineId, report.outcome === 'fixed' ? 'healthy' : 'warning')
    if (report.outcome === 'fixed') settleSensor(a)
    const { data, error } = await supabase
      .from('repairs')
      .insert({
        device_id: a.machineId,
        issue_id: alertId,
        user_id: user.id,
        kind: 'repair',
        action_taken: report.actions,
        findings: report.found || null,
        root_cause: report.rootCause,
        parts_text: report.parts || null,
        duration_minutes: report.minutes,
        engineer_name: profile?.name,
        outcome: OUTCOME_TO_DB[report.outcome],
        // Feedback for the AI: was its advice useful for this repair? (null = not used)
        ai_helpful: report.aiHelpful ?? null,
        notes: report.photos?.length ? `Photos: ${report.photos.join(', ')}` : null,
      })
      .select()
      .single()
    if (fail(error)) return
    setRepairs((rs) => [toRepair(data), ...rs])
  }

  const value = useMemo(
    () => ({
      machines,
      alerts,
      repairs,
      loading,
      loadError,
      reload,
      showNotes,
      toggleNotes: () => setShowNotes((v) => !v),
      toast,
      dismissToast,
      machineById: (id) => machines.find((m) => m.id === id),
      alertById: (id) => alerts.find((a) => a.id === id),
      addMachine,
      removeMachine,
      loadDemo,
      simulateFault,
      reportProblem,
      addSensorModule,
      removeSensorModule,
      setEmailAlerts,
      componentsFor: (id) => components[id] ?? [],
      fanFor: (id) => (components[id] ?? []).find((c) => c.kind === 'fan' && c.controllable) ?? null,
      setFan,
      setFanAuto,
      setFanFault,
      acknowledge,
      assign,
      unassign,
      falseAlarm,
      logRepair,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [machines, alerts, repairs, components, loading, loadError, showNotes, toast, simulateFault, profile],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside <DataProvider>')
  return ctx
}
