// Mock data so the UI works before the device feed exists.
// The device team can swap these for real API data — keep the same shapes.

// Seeded RNG so the mock charts look the same on every reload
function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NOW = Date.now()
const MIN = 60_000
const HOUR = 60 * MIN

export const SENSOR_META = {
  vibration: { label: 'Vibration', unit: 'mm/s', normalMax: 4.5, warnMax: 7.1 },
  temperature: { label: 'Temperature', unit: '°C', normalMax: 70, warnMax: 85 },
}

// 48 readings over the last 24h (every 30 min). `drift` bends the end of the line up.
function series(seed, base, spread, drift = 0) {
  const r = rng(seed)
  return Array.from({ length: 48 }, (_, i) => {
    const p = i / 47
    return {
      t: NOW - (47 - i) * (HOUR / 2),
      v: +(base + (r() - 0.5) * spread + drift * p ** 3).toFixed(2),
    }
  })
}

export function sensor(key, seed, base, spread, drift) {
  const history = series(seed, base, spread, drift)
  return { key, ...SENSOR_META[key], history, value: history.at(-1).v }
}

export const initialMachines = [
  {
    id: 'pump-3',
    name: 'Pump 3',
    type: 'Centrifugal pump',
    location: 'Plant A · Line 2',
    status: 'critical',
    sensors: [sensor('vibration', 1, 3.1, 0.8, 5.0), sensor('temperature', 2, 58, 4, 9)],
  },
  {
    id: 'compressor-2',
    name: 'Compressor 2',
    type: 'Air compressor',
    location: 'Plant A · Utilities',
    status: 'warning',
    sensors: [sensor('temperature', 3, 63, 3, 15), sensor('vibration', 4, 2.6, 0.6)],
  },
  {
    id: 'gearbox-4',
    name: 'Gearbox 4',
    type: 'Reduction gearbox',
    location: 'Plant B · Line 1',
    status: 'repair',
    sensors: [sensor('vibration', 5, 4.0, 1.0, 4.2), sensor('temperature', 6, 66, 4)],
  },
  {
    id: 'conveyor-1',
    name: 'Conveyor Motor 1',
    type: 'Induction motor',
    location: 'Plant A · Line 1',
    status: 'healthy',
    sensors: [sensor('vibration', 7, 2.2, 0.7), sensor('temperature', 8, 52, 4)],
  },
  {
    id: 'fan-7',
    name: 'Fan Unit 7',
    type: 'Extraction fan',
    location: 'Plant B · Roof',
    status: 'healthy',
    sensors: [sensor('vibration', 9, 1.8, 0.6), sensor('temperature', 10, 41, 3)],
  },
  {
    id: 'pump-5',
    name: 'Pump 5',
    type: 'Centrifugal pump',
    location: 'Plant A · Line 3',
    status: 'healthy',
    sensors: [sensor('vibration', 11, 2.9, 0.8), sensor('temperature', 12, 55, 4)],
  },
  {
    id: 'lathe-1',
    name: 'Lathe Spindle 1',
    type: 'CNC lathe',
    location: 'Workshop',
    status: 'healthy',
    sensors: [sensor('vibration', 13, 1.4, 0.5), sensor('temperature', 14, 47, 3)],
  },
  {
    id: 'mixer-2',
    name: 'Mixer 2',
    type: 'Agitator',
    location: 'Plant B · Line 2',
    status: 'offline',
    lastSeen: NOW - 3 * HOUR,
    sensors: [sensor('vibration', 15, 2.4, 0.6), sensor('temperature', 16, 49, 3)],
  },
]

export const initialAlerts = [
  {
    id: 'a-1042',
    machineId: 'pump-3',
    sensorKey: 'vibration',
    severity: 'critical',
    value: initialMachines[0].sensors[0].value,
    createdAt: NOW - 4 * MIN,
    state: 'open', // open → acknowledged → assigned → resolved
  },
  {
    id: 'a-1041',
    machineId: 'compressor-2',
    sensorKey: 'temperature',
    severity: 'warning',
    value: initialMachines[1].sensors[0].value,
    createdAt: NOW - 38 * MIN,
    state: 'acknowledged',
  },
  {
    id: 'a-1039',
    machineId: 'gearbox-4',
    sensorKey: 'vibration',
    severity: 'critical',
    value: initialMachines[2].sensors[0].value,
    createdAt: NOW - 2 * HOUR,
    state: 'assigned',
    assignee: 'J. Okafor',
  },
]

export const ROOT_CAUSES = [
  'Bearing wear',
  'Misalignment',
  'Imbalance',
  'Lubrication',
  'Loose mounting',
  'Cooling / overheating',
  'Belt wear',
  'Electrical fault',
  'Sensor / false alarm',
  'Other',
]

export const OUTCOMES = {
  fixed: 'Fixed',
  temporary: 'Temporary fix',
  followup: 'Needs follow-up',
}

export const initialRepairs = [
  {
    id: 'r-311',
    machineId: 'fan-7',
    engineer: 'A. Patel',
    rootCause: 'Imbalance',
    found: 'Dust build-up on one blade causing imbalance.',
    actions: 'Cleaned blades, rebalanced impeller.',
    parts: '',
    minutes: 45,
    outcome: 'fixed',
    completedAt: NOW - 26 * HOUR,
  },
  {
    id: 'r-310',
    machineId: 'conveyor-1',
    engineer: 'M. Novak',
    rootCause: 'Belt wear',
    found: 'Drive belt glazed and slipping under load.',
    actions: 'Replaced drive belt, re-tensioned.',
    parts: 'Drive belt SPA-1250',
    minutes: 70,
    outcome: 'fixed',
    completedAt: NOW - 3 * 24 * HOUR,
  },
  {
    id: 'r-308',
    machineId: 'pump-5',
    engineer: 'J. Okafor',
    rootCause: 'Lubrication',
    found: 'Bearing grease low, slight temperature rise.',
    actions: 'Re-greased bearings. Re-check in 2 weeks.',
    parts: '',
    minutes: 20,
    outcome: 'temporary',
    completedAt: NOW - 6 * 24 * HOUR,
  },
  // Older history, so the dashboard's "top root causes" has a pattern to show
  {
    id: 'r-307',
    machineId: 'pump-3',
    engineer: 'J. Okafor',
    rootCause: 'Bearing wear',
    found: 'Rising vibration on the drive-end bearing.',
    actions: 'Replaced drive-end bearing, checked shaft run-out.',
    parts: 'Bearing 6309-2RS',
    minutes: 95,
    outcome: 'fixed',
    completedAt: NOW - 12 * 24 * HOUR,
  },
  {
    id: 'r-306',
    machineId: 'lathe-1',
    engineer: 'M. Novak',
    rootCause: 'Misalignment',
    found: 'Coupling out of line, vibration at twice running speed.',
    actions: 'Re-aligned motor to spindle with a dial gauge.',
    parts: '',
    minutes: 60,
    outcome: 'fixed',
    completedAt: NOW - 15 * 24 * HOUR,
  },
  {
    id: 'r-305',
    machineId: 'gearbox-4',
    engineer: 'A. Patel',
    rootCause: 'Bearing wear',
    found: 'Input shaft bearing noisy and warm.',
    actions: 'Replaced input shaft bearing and oil seal.',
    parts: 'Bearing 32210, oil seal',
    minutes: 140,
    outcome: 'fixed',
    completedAt: NOW - 18 * 24 * HOUR,
  },
  {
    id: 'r-304',
    machineId: 'compressor-2',
    engineer: 'J. Okafor',
    rootCause: 'Lubrication',
    found: 'Oil level low, discharge temperature creeping up.',
    actions: 'Topped up and changed oil, cleaned filter.',
    parts: 'Compressor oil 5 L',
    minutes: 40,
    outcome: 'fixed',
    completedAt: NOW - 20 * 24 * HOUR,
  },
  {
    id: 'r-303',
    machineId: 'fan-7',
    engineer: 'M. Novak',
    rootCause: 'Bearing wear',
    found: 'Bearing running hot after a long dry spell.',
    actions: 'Replaced both fan bearings.',
    parts: 'Bearing UCP206 x2',
    minutes: 85,
    outcome: 'fixed',
    completedAt: NOW - 22 * 24 * HOUR,
  },
  {
    id: 'r-302',
    machineId: 'pump-5',
    engineer: 'A. Patel',
    rootCause: 'Misalignment',
    found: 'Pump and motor shafts 0.4 mm out of line.',
    actions: 'Re-shimmed motor feet and re-aligned.',
    parts: 'Shim set',
    minutes: 55,
    outcome: 'temporary',
    completedAt: NOW - 24 * 24 * HOUR,
  },
  {
    id: 'r-301',
    machineId: 'conveyor-1',
    engineer: 'J. Okafor',
    rootCause: 'Bearing wear',
    found: 'Idler roller seized, belt tracking off.',
    actions: 'Replaced two idler rollers.',
    parts: 'Idler roller x2',
    minutes: 50,
    outcome: 'fixed',
    completedAt: NOW - 26 * 24 * HOUR,
  },
  {
    id: 'r-300',
    machineId: 'pump-3',
    engineer: 'A. Patel',
    rootCause: 'Misalignment',
    found: 'New vibration after the last service.',
    actions: 'Re-aligned coupling and torqued base bolts.',
    parts: '',
    minutes: 65,
    outcome: 'fixed',
    completedAt: NOW - 28 * 24 * HOUR,
  },
  {
    id: 'r-299',
    machineId: 'mixer-2',
    engineer: 'M. Novak',
    rootCause: 'Bearing wear',
    found: 'Gearbox bearing noise on start-up.',
    actions: 'Replaced output shaft bearing.',
    parts: 'Bearing 6208',
    minutes: 110,
    outcome: 'fixed',
    completedAt: NOW - 29 * 24 * HOUR,
  },
]

export const CURRENT_USER = { name: 'Field Engineer', initials: 'FE', role: 'Engineer' }

// Hash a string (e.g. a device uuid) into a stable seed, so a machine's simulated line never changes
export function seedOf(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}

// Simulated readings for a machine with no real sensor data yet (no ESP32 / phone attached).
// The status bends the line so the chart agrees with what the machine says.
export function simulatedSensors(id, status = 'healthy') {
  const seed = seedOf(id)
  const vibDrift = status === 'critical' ? 5 : status === 'repair' ? 4.2 : 0
  const tempDrift = status === 'warning' ? 15 : status === 'critical' ? 9 : 0
  const vib = sensor('vibration', seed, 2 + (seed % 20) / 10, 0.7, vibDrift)
  const temp = sensor('temperature', seed + 1, 45 + (seed % 20), 4, tempDrift)
  return status === 'warning' ? [temp, vib] : [vib, temp]
}

// Demo machines a new account can load with one click (same as the old mock data)
// Real brand + model per demo machine, so the AI assistant can look up actual manuals
const DEMO_MODELS = {
  'pump-3': ['Grundfos', 'CR 10-4'],
  'compressor-2': ['Atlas Copco', 'GA 11'],
  'gearbox-4': ['SEW-Eurodrive', 'R47'],
  'conveyor-1': ['Siemens', '1LE1001'],
  'fan-7': ['ebm-papst', 'W3G300'],
  'pump-5': ['Grundfos', 'NB 50-200'],
  'lathe-1': ['Haas', 'ST-10'],
  'mixer-2': ['Lightnin', 'XJ-50'],
}

export const DEMO_MACHINES = initialMachines
  .filter((m) => m.status !== 'offline')
  .map(({ id, name, type, location, status }) => ({
    key: id,
    name,
    type,
    location,
    status,
    brand: DEMO_MODELS[id]?.[0] ?? null,
    model: DEMO_MODELS[id]?.[1] ?? null,
  }))
