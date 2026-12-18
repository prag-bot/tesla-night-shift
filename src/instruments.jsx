import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Pause, Play } from 'lucide-react'
import { data } from './shift.js'

const STATIONS = [
  [
    'bay',
    'Cell 04',
    '#475569',
    'Final inspection',
    'The car stays on its carrier until the team can match a verified result to this unit.',
    'Line 04',
    'Model Y',
  ],
  [
    'vehicle',
    'Identity',
    '#0891b2',
    'Identify the car',
    'The body number links the physical car to a single build record.',
    'Source',
    'Body stamp',
  ],
  [
    'wheel',
    'Wheels',
    '#e11d48',
    'Check the wheels',
    'The fastening record needs one accepted result for every position.',
    'Source',
    'Tool trace',
  ],
  [
    'probe',
    'Scanner',
    '#d97706',
    'Check the tool',
    'A known reference separates drift in the instrument from a change on the car.',
    'Source',
    'Check fixture',
  ],
  [
    'roof',
    'Fit',
    '#059669',
    'Measure the fit',
    'An independent reading can confirm or challenge the optical result.',
    'Source',
    'Roof gauge',
  ],
  [
    'terminal',
    'Release',
    '#2563eb',
    'Confirm release',
    'A matching acknowledgment closes this unit and clears the station for the next one.',
    'Source',
    'Station log',
  ],
]

const angle = (k) => -Math.PI / 2 + ((k - 1) * 2 * Math.PI) / 5
const point = (a) => [190 + 132 * Math.cos(a), 190 + 132 * Math.sin(a)]
function arc(start, end) {
  const [x, y] = point(start),
    [x2, y2] = point(end)
  return 'M' + x + ' ' + y + 'A132 132 0 0 1 ' + x2 + ' ' + y2
}
function travel(t) {
  let u = t
  for (let i = 0; i < 7; i++) {
    const x = 3 * (1 - u) * (1 - u) * u * 0.45 + 3 * (1 - u) * u * u * 0.1 + u * u * u - t
    const dx = 3 * (1 - u) * (1 - u) * 0.45 - 6 * u * (1 - u) * 0.35 + 3 * u * u * 0.9
    u = Math.max(0, Math.min(1, u - x / dx))
  }
  return 3 * (1 - u) * u * u + u * u * u
}

// A stoppable guided tour. The same points can be picked from the floor itself.
export function Atlas({ a }) {
  const [index, pick] = useState(1)
  const [playing, play] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const pulse = useRef(),
    trail = useRef()
  useEffect(() => {
    const dot = pulse.current,
      path = trail.current
    const base = angle(index)
    const [x, y] = point(base)
    dot.setAttribute('cx', x)
    dot.setAttribute('cy', y)
    path.setAttribute('d', '')
    if (!playing || !index) return
    let frame,
      elapsed = 0,
      prev = 0
    function tick(ts) {
      elapsed += prev ? Math.min(ts - prev, 50) : 0
      prev = ts
      if (elapsed > 2300) {
        const u = Math.min(1, (elapsed - 2300) / 1150)
        const b = base + (2 * Math.PI * travel(u)) / 5
        const [px, py] = point(b)
        dot.setAttribute('cx', px)
        dot.setAttribute('cy', py)
        if (b - base > 0.29)
          path.setAttribute('d', arc(base + 0.27, Math.min(b, base + (2 * Math.PI) / 5 - 0.27)))
        if (u >= 1) {
          pick((index % 5) + 1)
          return
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [index, playing])
  const [key, name, color, title, desc, label, value] = STATIONS[index]
  return (
    <div className="atlas-wrap">
      <svg viewBox="0 0 380 380" aria-label="Inspection loop">
        {STATIONS.slice(1).map(([k], i) => {
          const j = i + 1,
            n = (j % 5) + 1,
            [x, y] = point(angle(j))
          return (
            <g key={k}>
              <path
                d={arc(angle(j) + 0.27, angle(j + 1) - 0.27)}
                stroke={STATIONS[n][2]}
                strokeOpacity=".22"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
              <line
                x1="190"
                y1="190"
                x2={190 + (x - 190) * 0.55}
                y2={190 + (y - 190) * 0.55}
                stroke="#e3e6ec"
                strokeWidth="1.5"
                strokeDasharray="2 5"
              />
            </g>
          )
        })}
        <path
          ref={trail}
          fill="none"
          stroke={STATIONS[(index % 5) + 1][2]}
          strokeWidth="4"
          strokeLinecap="round"
        />
        {STATIONS.map(([k, l, c], i) => {
          const [x, y] = i ? point(angle(i)) : [190, 190],
            r = i ? 26 : 40,
            on = index === i
          const choose = () => {
            pick(i)
            play(false)
          }
          return (
            <g
              key={k}
              className="node"
              tabIndex={0}
              role="button"
              aria-label={l}
              aria-pressed={on}
              onClick={choose}
              onKeyDown={(e) => {
                if ([' ', 'Enter'].includes(e.key)) {
                  e.preventDefault()
                  choose()
                }
              }}
            >
              <circle
                cx={x}
                cy={y}
                r={r}
                className="disc"
                fill={on ? c : '#fff'}
                stroke={c}
                strokeOpacity={on ? 1 : 0.45}
                strokeWidth="2"
              />
              <text x={x} y={y + 4.5} fill={on ? 'white' : c} fontSize="13">
                {i || '04'}
              </text>
              <text x={x} y={y + r + 18} fontSize="12" fill={on ? '#0f172a' : '#64748b'}>
                {l}
              </text>
            </g>
          )
        })}
        <circle ref={pulse} className="pulse" r={playing ? 6 : 0} fill="white" stroke={color} strokeWidth="3" />
      </svg>
      <div className="atlas-panel">
        <div key={key} className="atlas-text">
          <span className="chip" style={{ color, background: color + '19' }}>
            {name}
          </span>
          <h2>{title}</h2>
          <p>{desc}</p>
          <div className="atlas-spec">
            <b>{label}</b>
            <span>{value}</span>
          </div>
        </div>
        <div className="atlas-ctl">
          <button
            className="secondary"
            onClick={() => {
              if (index === 0) pick(1)
              play(!playing)
            }}
          >
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button className="primary" onClick={() => a.tour(key)}>
            View in 3D <ArrowUpRight />
          </button>
        </div>
      </div>
    </div>
  )
}

export function Monitor({ a }) {
  const c = a.incident
  const readings = data(c, a.run)
  const pass = readings.status === 'PASS'
  const verify = readings.status === 'TEST'
  const [sample, select] = useState(8)
  const values = c.trend.map((v) => (pass ? Math.min(v, c.limit * 0.62) : v))
  const color = pass ? '#6cdfbe' : '#ff835f'
  const yy = (v) => 106 - v * 88
  return (
    <>
      <span className="eyebrow">Inspection / {c.unit}</span>
      <h2>Line monitor</h2>
      <div className="display">
        <div className="row mono">
          Alarm index <b style={{ color }}>{readings.status}</b>
        </div>
        <svg viewBox="0 0 320 120" role="img" aria-label="Alarm index for the last nine cycles">
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} x1="4" x2="316" y1={14 + i * 23} y2={14 + i * 23} stroke="#263544" />
          ))}
          <line x1="4" x2="316" y1={yy(c.limit)} y2={yy(c.limit)} stroke={color} strokeDasharray="3 4" />
          <polyline
            points={values.map((v, i) => 8 + i * 38 + ',' + yy(v)).join(' ')}
            stroke={color}
            fill="none"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle
            cx={8 + sample * 38}
            cy={yy(values[sample])}
            r="4"
            stroke="white"
            fill={color}
            strokeWidth="1.5"
          />
        </svg>
        <div className="row">
          <small>Cycle {sample + 1} / 9</small>
          <small>
            {Math.round(values[sample] * 100)} · limit {Math.round(c.limit * 100)}
          </small>
        </div>
        <input
          type="range"
          aria-label="Review cycle"
          min="0"
          max="8"
          value={sample}
          onChange={(e) => select(+e.target.value)}
        />
        {readings.values.map(([name, value]) => (
          <div className="metric" key={name}>
            <span>{name}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <p>
        {pass
          ? 'Verification passed. Confirm the release in Actions.'
          : verify
            ? 'Work order accepted. Verify the result before release.'
            : c.brief}
      </p>
      <button
        className="primary"
        onClick={!a.run ? a.start : () => (pass || verify ? a.open('orders') : a.open('inspect', 'terminal'))}
      >
        {!a.run ? 'Start shift' : pass ? 'Review release' : verify ? 'Verify the fix' : 'Check station log'}{' '}
        <ArrowUpRight />
      </button>
    </>
  )
}
