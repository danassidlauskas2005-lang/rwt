import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CURRENT_USER, initialAlerts, initialMachines, initialRepairs } from './mock'

// One place for app state. Replace the mock initial values / actions with API calls later.
const DataContext = createContext(null)

let alertSeq = 1043
let repairSeq = 312

export function DataProvider({ children }) {
  const [machines, setMachines] = useState(initialMachines)
  const [alerts, setAlerts] = useState(initialAlerts)
  const [repairs, setRepairs] = useState(initialRepairs)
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

  const setMachineStatus = (id, status) =>
    setMachines((ms) => ms.map((m) => (m.id === id ? { ...m, status } : m)))

  const updateAlert = (id, patch) =>
    setAlerts((as) => as.map((a) => (a.id === id ? { ...a, ...patch } : a)))

  // Mock: after a fix (or a false alarm) the sensor that raised the alert reads normal again
  const settleSensor = (a) =>
    setMachines((ms) =>
      ms.map((m) =>
        m.id !== a.machineId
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

  // Demo helper: push a fault reading onto a healthy machine and raise an alert
  const simulateFault = useCallback(() => {
    const target = machines.find((m) => m.status === 'healthy')
    if (!target) {
      showToast('Every machine already has an open problem. Resolve one to run the demo again.')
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
    const alert = {
      id: `a-${alertSeq++}`,
      machineId: target.id,
      sensorKey: s.key,
      severity: 'critical',
      value,
      createdAt: Date.now(),
      state: 'open',
    }
    setAlerts((as) => [alert, ...as])
    showToast(`${target.name} just went past its critical limit. A new alert is at the top.`)
    return alert
  }, [machines, showToast])

  const acknowledge = (alertId) => updateAlert(alertId, { state: 'acknowledged' })

  const assign = (alertId, assignee = CURRENT_USER.name) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return
    const m = machines.find((x) => x.id === a.machineId)
    const before = { state: a.state, assignee: a.assignee, machineStatus: m?.status }
    updateAlert(alertId, { state: 'assigned', assignee })
    if (m) setMachineStatus(a.machineId, 'repair')
    showToast(`Assigned to you. ${m?.name ?? 'The machine'} is now In repair.`, () => {
      updateAlert(alertId, { state: before.state, assignee: before.assignee })
      if (m) setMachineStatus(a.machineId, before.machineStatus)
    })
  }

  // Hand an assigned alert back to the queue; the machine goes back to what the alert says
  const unassign = (alertId) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return
    const m = machines.find((x) => x.id === a.machineId)
    updateAlert(alertId, { state: 'open', assignee: undefined })
    setMachineStatus(a.machineId, a.severity)
    showToast(`Unassigned. ${m?.name ?? 'The alert'} is back in the queue.`)
  }

  // The sensor misread: close the alert without a repair and put the machine back to healthy
  const falseAlarm = (alertId) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return
    const m = machines.find((x) => x.id === a.machineId)
    const before = { state: a.state, assignee: a.assignee }
    updateAlert(alertId, { state: 'resolved', resolvedAt: Date.now(), falseAlarm: true })
    setMachineStatus(a.machineId, 'healthy')
    settleSensor(a)
    showToast(`Marked as a false alarm. ${m?.name ?? 'The machine'} is healthy.`, () => {
      updateAlert(alertId, { ...before, resolvedAt: undefined, falseAlarm: undefined })
      if (m) setMachines((ms) => ms.map((x) => (x.id === m.id ? { ...x, status: m.status, sensors: m.sensors } : x)))
    })
  }

  const logRepair = (alertId, report) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return
    // Any earlier "Undo" is now stale: undoing an assignment on a resolved alert would reopen it
    dismissToast()
    updateAlert(alertId, { state: 'resolved', resolvedAt: Date.now() })
    setMachineStatus(a.machineId, report.outcome === 'fixed' ? 'healthy' : 'warning')
    if (report.outcome === 'fixed') settleSensor(a)
    setRepairs((rs) => [
      {
        id: `r-${repairSeq++}`,
        machineId: a.machineId,
        alertId,
        engineer: CURRENT_USER.name,
        completedAt: Date.now(),
        ...report,
      },
      ...rs,
    ])
  }

  const value = useMemo(
    () => ({
      machines,
      alerts,
      repairs,
      showNotes,
      toggleNotes: () => setShowNotes((v) => !v),
      toast,
      dismissToast,
      machineById: (id) => machines.find((m) => m.id === id),
      alertById: (id) => alerts.find((a) => a.id === id),
      simulateFault,
      acknowledge,
      assign,
      unassign,
      falseAlarm,
      logRepair,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [machines, alerts, repairs, showNotes, toast, simulateFault],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside <DataProvider>')
  return ctx
}
