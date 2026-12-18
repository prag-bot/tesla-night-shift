import { useEffect, useState, useRef } from 'react'
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  ChevronsRight,
  CircleHelp,
  ClipboardList,
  Clock3,
  Crosshair,
  Eye,
  EyeOff,
  Footprints,
  Keyboard,
  Layers,
  LibraryBig,
  LogOut,
  Map,
  Maximize,
  Menu,
  MessageCircle,
  Minimize,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ScanLine,
  UserRound,
  UsersRound,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react'
import { clock, nextStep } from './shift.js'
import { cases } from './scenarios.js'

export function Emblem({ full = false }) {
  return (
    <svg
      className={'emblem' + (full ? ' full' : '')}
      viewBox={full ? '0 0 174 35' : '0 0 35 35'}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M1 4.3Q17.5-1 34 4.3l-1 2.3q-15.5-4.9-31 0zm1.6 3.4q6.6-2.3 12.1-2.35l2.8 3.7 2.8-3.7q5.7.05 12.1 2.35l-2.7 4.1-2.2.6q-.34-2.72-6.32-2.8L17.5 34 13.82 9.6q-5.98.08-6.32 2.8l-2.2-.6z" />
      {full && (
        <g fill="white" transform="translate(47 11)">
          <path d="M0 0h21l-2 2.9h-7V14H9V2.9H2zM27 0h20l-2 2.85H29zM27 5.6h20l-2 2.8H29zM27 11.2h20L45 14H29zM73 0H54v8.4h16v2.8H54L56 14h17V5.6H57V2.85h14zM81 0h3v11.15h15L97 14H81zM106 0h20l-2 2.85h-16zM106 5.6h20V14h-3V8.4h-14V14h-3z" />
        </g>
      )}
    </svg>
  )
}

export function IconButton({ label, icon: Icon, on, children, ...props }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} className="icon" {...props}>
      {Icon && <Icon />}
      {children}
    </button>
  )
}
export function Utilities({ a, compact = false }) {
  const [full, setFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const handler = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])
  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      a.notice('Full screen isn’t available in this window.')
    }
  }
  return (
    <div className="utilities">
      <IconButton
        icon={a.audio ? Volume2 : VolumeX}
        label={a.audio ? 'Mute sound' : 'Enable sound'}
        on={a.audio}
        onClick={a.toggleAudio}
      />
      {!compact && <IconButton icon={Layers} label="Line atlas" onClick={() => a.open('atlas')} />}
      <IconButton icon={ScanLine} label="Equipment labels" on={a.labels} onClick={a.toggleLabels} />
      <IconButton icon={RotateCcw} label="Reset view" onClick={a.resetView} />
      {document.fullscreenEnabled && (
        <IconButton
          icon={full ? Minimize : Maximize}
          label={full ? 'Exit full screen' : 'Full screen'}
          onClick={toggleFull}
        />
      )}
    </div>
  )
}

export function Intro({ end }) {
  const ref = useRef(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return (
    <section className="intro" aria-label="Factory introduction">
      <span className="intro-label mono">
        Gigafactory Texas <span>/</span> 04
      </span>
      <span className="intro-label mono">Night shift</span>
      <div className="intro-logo">
        <Emblem full />
      </div>
      <button ref={ref} className="skip mono" onClick={end}>
        Skip intro <ChevronsRight />
      </button>
    </section>
  )
}

export function Departure({ unit, end }) {
  return (
    <div className="rollout">
      <span className="mono" role="status">
        <Check />
        Released · {unit}
      </span>
      <button className="skip mono" onClick={end}>
        View score <ChevronsRight />
      </button>
    </div>
  )
}

export function Lobby({ a }) {
  const c = a.incident
  return (
    <>
      <header className="top glass">
        <button className="brand" title="Replay intro" aria-label="Replay intro" onClick={a.replay}>
          <Emblem full />
        </button>
        <nav aria-label="Factory">
          <button onClick={() => a.open('crew')}>Meet the crew</button>
          <button onClick={a.explore}>Explore</button>
          <button onClick={() => a.open('monitor')}>Line monitor</button>
        </nav>
        <Utilities a={a} />
        <button aria-label="Menu" className="icon mobile" onClick={() => a.open('menu')}>
          <Menu />
        </button>
      </header>
      {!a.panel && !a.labels && (
        <section className="lobby" aria-label="Select a shift">
          <div className="kicker mono">
            <svg viewBox="0 0 80 20" width="82" height="20" aria-hidden="true">
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                d="M0 13h16l6-7h21l4 7h8l5-7h20M23 13h16"
              />
            </svg>
            Gigafactory Texas <span>/</span> Cell 04
          </div>
          <h1>
            Night <i>Shift</i>
          </h1>
          <div className="opening" key={c.id}>
            <span>Maya Chen</span>
            <p>{c.line}</p>
          </div>
          <div className="style-tabs" role="group" aria-label="Shift style">
            <button aria-pressed={a.guided} onClick={() => a.guide(true)}>
              <UsersRound />
              With Maya
            </button>
            <button aria-pressed={!a.guided} onClick={() => a.guide(false)}>
              <UserRound />
              Take the lead
            </button>
          </div>
          <div className="lobby-actions">
            <button className="primary play-button" onClick={a.start}>
              Start shift <ArrowRight />
            </button>
            <button className="ghost" onClick={() => a.open('cases')}>
              <LibraryBig />
              Scenarios
            </button>
          </div>
          <div className="minor">
            <button onClick={() => a.open('about')}>
              <ChevronRight />
              Fictional simulation · Privacy
            </button>
            <button onClick={a.explore}>
              <Footprints />
              Walk the floor
            </button>
          </div>
        </section>
      )}
      {a.labels && !a.panel && (
        <button className="back-title glass" onClick={a.toggleLabels}>
          <X />
          Back to title
        </button>
      )}
    </>
  )
}

const dock = [
  ['inspect', 'Inspect', ScanLine],
  ['orders', 'Actions', Wrench],
  ['talk', 'Ask crew', MessageCircle],
  ['log', 'Log', ClipboardList],
  ['monitor', 'Monitor', Activity],
  ['atlas', 'Atlas', Layers],
  ['explore', 'Explore', Footprints],
]
export function Console({ a }) {
  const next = nextStep(a.run)
  return (
    <>
      <div className="session-top">
        <button className="session-name" onClick={() => a.open('brief')}>
          <div className="badge glass">
            <Emblem />
          </div>
          <span>
            <span className="mono">Cell 04 · Simulation</span>
            <b>
              Model Y <small>{a.incident.unit}</small>
            </b>
          </span>
        </button>
        <div className="row session-ctl">
          {a.guided && (
            <button className="glass ask" onClick={a.advice}>
              <Radio />
              Ask Maya (−5)
            </button>
          )}
          <button className="glass" onClick={() => a.open('menu')}>
            <Menu />
            Shift tools
            <ChevronRight />
          </button>
        </div>
        <div className="glass readout">
          <button className="clock" onClick={a.pause} aria-label="Pause shift">
            <Clock3 />+{clock(a.seconds)}
            <Pause />
          </button>
          <Utilities a={a} compact />
        </div>
      </div>
      {!a.panel && (
        <>
          <div className="next glass">
            <button onClick={() => a.open('brief')}>
              Brief
              <ChevronRight />
            </button>
            <button onClick={() => a.open(...next.slice(1))}>
              {next[0]}
              <ArrowRight />
            </button>
          </div>
          {a.dialogue && (
            <div key={a.dialogue.text} role="status" className="dialogue glass">
              <span className="mono">{a.dialogue.person}</span>
              <p>{a.dialogue.text}</p>
              <IconButton label="Dismiss dialogue" icon={X} onClick={a.dismiss} />
            </div>
          )}
        </>
      )}
      <nav className="dock glass" aria-label="Shift actions">
        {dock.map(([id, title, Icon]) => (
          <button
            key={id}
            aria-pressed={id === a.panel}
            onClick={id === 'explore' ? a.explore : () => (a.panel === id ? a.close() : a.open(id))}
          >
            <Icon />
            <span>{title}</span>
            {id === 'orders' && a.run.stage !== 'inspect' && <i />}
          </button>
        ))}
      </nav>
    </>
  )
}

const mapPoints = {
  maya: 'Maya',
  luis: 'Luis',
  roof: 'Roof glass',
  terminal: 'Console',
  vehicle: 'Model Y',
  wheel: 'Wheel',
  probe: 'Probe',
  line: 'Gantry',
  rear: 'Liftgate',
}
export function Labels({ a, host }) {
  const game = a.mode === 'play'
  const inspect = game && a.panel === 'inspect' && !a.focus
  const ids = game ? a.incident.items.map((i) => i[0]) : ['maya', 'probe', 'vehicle', 'terminal', 'luis']
  return (
    <div ref={host} className="anchors">
      {((a.labels && !a.panel && !a.hidden && !a.paused) || inspect) &&
        ids.map((id) => (
          <div key={id} data-target={id}>
            <button
              aria-label={'View ' + mapPoints[id]}
              onClick={() => {
                if (game) a.open('inspect', id)
                else if (a.mode === 'explore') a.camera(id)
                else if (['maya', 'luis'].includes(id)) a.open('crew', id)
                else if (id === 'terminal') a.open('monitor')
                else a.tour(id)
              }}
            >
              <span />
              {mapPoints[id]}
            </button>
          </div>
        ))}
    </div>
  )
}

const views = [
  ['left', 'Left'],
  ['bay', 'Front'],
  ['right', 'Right'],
  ['rear', 'Rear'],
  ['above', 'Overhead'],
  ['line', 'Line'],
  ['exit', 'Exit'],
]
export function Explore({ a }) {
  const [help, setHelp] = useState(false)
  const knob = useRef(null)
  function steer(e) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.x) / r.width - 0.5,
      y = (e.clientY - r.y) / r.height - 0.5
    const div = Math.max(0.29, Math.hypot(x, y))
    a.move(x / div, -y / div)
    knob.current.style.transform = 'translate(' + (x / div) * 23 + 'px,' + (y / div) * 23 + 'px)'
  }
  function idle() {
    a.move(0, 0)
    knob.current.style.transform = ''
  }
  if (a.hidden)
    return (
      <button aria-label="Show controls" onClick={a.hide} className="glass round reveal">
        <Eye />
      </button>
    )
  return (
    <div className="explore">
      <div className="row explore-left">
        <button className="glass" onClick={() => a.open('atlas')}>
          <Map />
          Floor map
        </button>
        <button
          aria-label="Equipment labels"
          aria-pressed={a.labels}
          className="glass"
          onClick={a.toggleLabels}
        >
          <ScanLine />
          <span>Labels</span>
        </button>
      </div>
      <div className="row explore-right">
        <button aria-label="Take photo" title="Take photo (P)" onClick={a.photo} className="glass">
          <Camera />
        </button>
        <button aria-label="Hide controls" title="Hide controls (H)" onClick={a.hide} className="glass">
          <EyeOff />
        </button>
        <button
          className="glass"
          aria-label="Walking controls"
          aria-expanded={help}
          onClick={() => setHelp(!help)}
        >
          <Keyboard />
          <span>Controls</span>
        </button>
        <button className="glass" onClick={a.back}>
          <X />
          Return
        </button>
      </div>
      {help && (
        <aside className="help glass">
          <h2>Walk the floor</h2>
          {[
            ['Drag', 'Look around'],
            ['W A S D', 'Walk'],
            ['Scroll', 'Move closer or back'],
            ['Arrows', 'Turn and tilt'],
            ['Q / E', 'Lower or raise'],
            ['Shift', 'Move faster'],
            ['R', 'Reset view'],
            ['P / H', 'Photo / hide controls'],
            ['Esc', 'Return'],
          ].map(([key, label]) => (
            <div key={key}>
              <kbd>{key}</kbd>
              {label}
            </div>
          ))}
          <small>On touch, drag the circle to move. Drag elsewhere to look around.</small>
        </aside>
      )}
      {!help && (
        <div className="camera-hint" key={a.view}>
          Drag to look · WASD to move
        </div>
      )}
      <nav className="glass viewpoints" aria-label="Camera positions">
        {views.map(([k, t]) => (
          <button key={k} aria-pressed={a.view === k} onClick={() => a.camera(k)}>
            {t}
          </button>
        ))}
      </nav>
      <div
        className="joystick glass"
        role="group"
        aria-label="Move camera"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          steer(e)
        }}
        onPointerMove={steer}
        onLostPointerCapture={idle}
      >
        <div ref={knob}>
          <Footprints />
        </div>
      </div>
      <div className="crane glass">
        {[1, 0, -1].map((d) =>
          d ? (
            <IconButton
              key={d}
              icon={d > 0 ? ArrowUp : ArrowDown}
              label={d > 0 ? 'Raise camera' : 'Lower camera'}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                a.move(0, 0, d)
              }}
              onLostPointerCapture={() => a.move(0, 0, 0)}
              onClick={(e) => {
                if (!e.detail) {
                  a.move(0, 0, d)
                  setTimeout(() => a.move(0, 0, 0), 150)
                }
              }}
            />
          ) : (
            <IconButton key={d} label="Reset view" icon={Crosshair} onClick={a.resetView} />
          ),
        )}
      </div>
    </div>
  )
}

export function MainMenu({ a }) {
  return (
    <div className="menu-list">
      <h2>{a.run ? 'Shift tools' : 'Factory'}</h2>
      {(!a.run
        ? [
            [UsersRound, 'Meet the crew', () => a.open('crew')],
            [LibraryBig, 'Scenarios', () => a.open('cases')],
          ]
        : [
            [BookOpen, 'Shift brief', () => a.open('brief')],
            [Radio, 'Ask Maya for a hint (−5)', a.advice],
            [Pause, 'Pause shift', a.pause],
          ]
      )
        .concat([
          [Footprints, 'Explore the floor', a.explore],
          [Activity, 'Line monitor', () => a.open('monitor')],
          [Layers, 'Line atlas', () => a.open('atlas')],
          [
            ScanLine,
            a.labels ? 'Hide equipment labels' : 'Show equipment labels',
            () => {
              a.close()
              a.toggleLabels()
            },
          ],
          [a.audio ? VolumeX : Volume2, a.audio ? 'Mute sound' : 'Enable sound', a.toggleAudio],
          [RotateCcw, 'Reset view', a.resetView],
          a.run
            ? [LogOut, 'End shift', () => a.open('end')]
            : [CircleHelp, 'About this simulation', () => a.open('about')],
        ])
        .map(([Icon, label, fn]) => (
          <button className="list-btn" key={label} onClick={fn}>
            <Icon />
            {label}
            <ChevronRight />
          </button>
        ))}
      {a.mode === 'home' && (
        <button className="quiet" onClick={a.replay}>
          <Play />
          Replay intro
        </button>
      )}
    </div>
  )
}

export function Library({ a }) {
  return (
    <>
      <span className="eyebrow">Gigafactory Texas / Cell 04</span>
      <h2>Scenarios</h2>
      <p>Choose a shift. Each one starts with a Model Y on hold.</p>
      <div className="cases">
        {cases.map((c, i) => (
          <button
            className="list-btn"
            key={c.id}
            onClick={() => a.choose(i)}
            aria-pressed={a.incident.id === c.id}
          >
            <span className="num mono">0{i + 1}</span>
            <span className="grow">
              {c.title}
              <small>{c.dept}</small>
            </span>
            {a.bests[c.id] != null ? (
              <span className="score">
                <Check />
                {a.bests[c.id]}
              </span>
            ) : (
              <span className="level" aria-label={'Difficulty ' + c.level + ' of 3'}>
                {[1, 2, 3].map((n) => (
                  <i key={n} className={n <= c.level ? 'solid' : ''} />
                ))}
              </span>
            )}
            <ChevronRight />
          </button>
        ))}
      </div>
      <button
        className="secondary"
        onClick={() =>
          a.choose(
            (cases.indexOf(a.incident) + 1 + Math.floor(Math.random() * (cases.length - 1))) % cases.length,
          )
        }
      >
        Surprise me
      </button>
    </>
  )
}
