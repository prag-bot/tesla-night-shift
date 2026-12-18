import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronRight,
  CircleCheck,
  Download,
  ListChecks,
  LockKeyhole,
  Radio,
  RotateCcw,
  Scan,
  ScanLine,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Library, MainMenu, IconButton } from './interface.jsx'
import { CREW, cases } from './scenarios.js'
import { clock, score, missing, evidence, nextStep, resolution, prompts, hint } from './shift.js'
import { speak } from './audio.js'
import { Atlas, Monitor } from './instruments.jsx'

function Primary({ children, onClick, disabled = false }) {
  return (
    <button className="primary" disabled={disabled} onClick={onClick}>
      {children}
      <ArrowRight />
    </button>
  )
}

function Crew({ a }) {
  const id = a.focus || 'maya'
  const person = CREW[id]
  return (
    <>
      <span className="eyebrow">Cell 04 · Night shift</span>
      <h2>Meet the crew</h2>
      <div className="tabs">
        {Object.entries(CREW).map(([k, p]) => (
          <button key={k} aria-pressed={k === id} onClick={() => a.open('crew', k)}>
            {p.name.split(' ')[0]}
          </button>
        ))}
      </div>
      <div key={id} className="body-copy">
        <h3>{person.name}</h3>
        <span className="role">{person.role}</span>
        <p>{person.line}</p>
        <button
          className="quiet"
          onClick={() => {
            if (!a.audio) a.toggleAudio()
            speak(person.line, id)
          }}
        >
          <Radio />
          Listen to {person.name.split(' ')[0]}
        </button>
      </div>
      <Primary onClick={a.start}>Start shift</Primary>
    </>
  )
}

function About() {
  return (
    <>
      <span className="eyebrow">Independent project</span>
      <h2>About Night Shift</h2>
      <p>
        Explore an imagined Tesla assembly cell and investigate a production hold. Choose{' '}
        <strong>With Maya</strong> for a suggested next step, or <strong>Take the lead</strong> to investigate
        on your own.
      </p>
      <h3>Fictional simulation</h3>
      <p>
        The crew, incidents, layout and measurements are fictional. This is not a Tesla product, training
        material or guidance for operating equipment.
      </p>
      <h3>Privacy</h3>
      <p>
        Questions match written dialogue on this device. Sound uses local voices where available. No microphone,
        account or server is required.
      </p>
      <p>
        Only your best scores are saved automatically in this browser. Export a shift log if you want to keep
        your questions and findings.
      </p>
    </>
  )
}

function Brief({ a }) {
  const next = nextStep(a.run)
  return (
    <>
      <span className="eyebrow">Shift brief / {a.incident.unit}</span>
      <h2>{a.incident.title}</h2>
      <p>{a.incident.brief}</p>
      <div className="checklist">
        {[
          ['Find two independent clues', !missing(a.run).length],
          ['Choose a corrective action', a.run.stage !== 'inspect'],
          ['Verify the result', a.run.stage === 'release'],
          ['Sign the release', false],
        ].map(([text, done]) => (
          <div key={text} className={done ? 'good' : ''}>
            {done ? <CircleCheck /> : <span className="open-dot" />}
            {text}
          </div>
        ))}
      </div>
      <Primary onClick={() => (a.guided ? a.open(...next.slice(1)) : a.open('inspect'))}>
        {a.guided ? next[0] : 'Inspect the cell'}
      </Primary>
    </>
  )
}

function Talk({ a }) {
  const [draft, setDraft] = useState('')
  const person = a.focus || 'luis',
    speaker = CREW[person]
  const latest = a.run.log.findLast((item) => item.title.startsWith(speaker.name))
  function ask(question) {
    if (!question.trim()) return
    a.apply({ type: 'ask', person, question: question.trim().slice(0, 180) })
    setDraft('')
  }
  return (
    <>
      <span className="eyebrow">Crew radio</span>
      <h2>{speaker.name}</h2>
      <div className="tabs">
        {['luis', 'maya'].map((id) => (
          <button key={id} onClick={() => a.open('talk', id)} aria-pressed={id === person}>
            {CREW[id].role}
          </button>
        ))}
      </div>
      <div className="quote" role="status">
        {latest && <small>{latest.title.slice(speaker.name.length + 3)}</small>}
        <p>{latest ? latest.text : speaker.line}</p>
      </div>
      <div className="queries">
        {prompts.map((q) => (
          <button key={q} onClick={() => ask(q)}>
            {q}
            <ChevronRight />
          </button>
        ))}
      </div>
      <form
        className="question"
        onSubmit={(e) => {
          e.preventDefault()
          ask(draft)
        }}
      >
        <input
          aria-label="Ask a question"
          maxLength="180"
          placeholder="Ask about the hold…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <IconButton label="Send question" type="submit" icon={Send} disabled={!draft.trim()} />
      </form>
      <small>Scripted replies · Saved to the shift log</small>
      <button className="secondary" onClick={() => a.open('inspect')}>
        Inspect equipment
        <ScanLine />
      </button>
    </>
  )
}

function Inspect({ a }) {
  const { run: r, incident: c, focus } = a
  const [testing, setTesting] = useState(false)
  const check = c.items.find((i) => i[0] === focus)
  const found = r.found.includes(focus),
    todo = missing(r)
  useEffect(() => {
    if (!testing) return
    const t = setTimeout(() => {
      a.apply({ type: 'check', key: focus })
      setTesting(false)
    }, 980)
    return () => clearTimeout(t)
  }, [testing, focus])
  if (check)
    return (
      <>
        <button className="return" onClick={() => a.open('inspect')}>
          <ArrowLeft />
          Inspections
        </button>
        <h2>{check[1]}</h2>
        <p>
          {check[2]} · {c.unit}
        </p>
        <div className={'scan-window' + (testing ? ' testing' : '')}>
          <Scan className="glyph" />
          <div className="scan-grid">
            {Array.from({ length: 28 }, (_, i) => (
              <i key={i} style={{ height: (Math.sin(i * 1.6) * 0.3 + 0.4) * 65 + 20 + '%' }} />
            ))}
          </div>
          <span className="mono">{found ? check[4] : testing ? 'Reading…' : 'Ready'}</span>
        </div>
        {found ? (
          <>
            <div role="status" className="finding">
              <h3>
                <CircleCheck />
                {check[5] ? 'Evidence recorded' : 'Check recorded'}
              </h3>
              <p>{check[3]}</p>
            </div>
            <Primary
              onClick={() => (todo.length ? a.open('inspect', a.guided ? todo[0][0] : '') : a.open('orders'))}
            >
              {todo.length
                ? a.guided
                  ? 'Check ' + todo[0][1].toLowerCase()
                  : 'Other inspections'
                : 'Review actions'}
            </Primary>
          </>
        ) : r.stage === 'inspect' ? (
          <Primary disabled={testing} onClick={() => setTesting(true)}>
            {testing ? 'Checking…' : 'Run check'}
          </Primary>
        ) : (
          <p>This inspection closed when the work order was accepted.</p>
        )}
      </>
    )
  return (
    <>
      <span className="eyebrow">Cell 04 · {c.dept}</span>
      <h2>Inspect</h2>
      <p>{a.guided && todo.length ? hint(r) : 'Open a check to see the station close up.'}</p>
      <span className="progress-line">
        <ListChecks />
        {2 - todo.length} of 2 key findings
      </span>
      <div className="checks">
        {c.items.map(([id, name, label]) => (
          <button key={id} className="list-btn" onClick={() => a.open('inspect', id)}>
            {r.found.includes(id) ? <CircleCheck className="good" /> : <ScanLine />}
            <span className="grow">
              {name}
              <small>{label}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </div>
      {!todo.length && <Primary onClick={() => a.open('orders')}>Review actions</Primary>}
    </>
  )
}

function Orders({ a }) {
  const c = a.incident,
    r = a.run,
    todo = missing(r)
  const fix = resolution(c)
  const pending = r.stage === 'verify',
    clear = r.stage === 'release'
  return (
    <>
      <span className="eyebrow">
        {clear ? 'Quality passed' : 'Unit on hold'} / {c.unit}
      </span>
      <h2>{pending ? 'Verify the fix' : clear ? 'Ready for release' : 'Actions'}</h2>
      {todo.length ? (
        <div>
          <p>Collect two independent findings before placing a work order.</p>
          <div className="checklist">
            {evidence(r).map((item) => {
              const done = r.found.includes(item[0])
              return (
                <div key={item[0]}>
                  {done ? <CircleCheck className="good" /> : <LockKeyhole />}
                  {done ? item[4] : a.guided ? item[1] : 'Missing evidence'}
                </div>
              )
            })}
          </div>
          <Primary onClick={() => a.open('inspect', a.guided ? todo[0][0] : '')}>Inspect equipment</Primary>
        </div>
      ) : pending || clear ? (
        <>
          <div className="finding">
            <h3>
              <BadgeCheck />
              {fix[0]}
            </h3>
            <p>{fix[1]}</p>
          </div>
          {clear && (
            <div className="finding pass">
              <h3>
                <ShieldCheck />
                Verification passed
              </h3>
              <p>{c.proof}</p>
            </div>
          )}
          <Primary onClick={() => a.apply({ type: pending ? 'verify' : 'release' })}>
            {pending ? fix[2] : 'Release vehicle'}
          </Primary>
        </>
      ) : (
        <>
          <div className="evidence">
            {evidence(r).map((item) => (
              <div key={item[0]}>
                <Check />
                {item[4]}
              </div>
            ))}
          </div>
          <p>What should the team do next?</p>
          {c.choices.map(([name, why], i) => {
            const missed = r.misses.includes(i)
            return (
              <div key={name}>
                <button
                  className="decision"
                  disabled={missed}
                  onClick={() => a.apply({ type: 'order', index: i })}
                >
                  {name}
                  {missed ? <X /> : <ArrowUpRight />}
                </button>
                {missed && (
                  <p className="correction" role="status">
                    {why} <b>−15</b>
                  </p>
                )}
              </div>
            )
          })}
        </>
      )}
    </>
  )
}

function ShiftLog({ a }) {
  return (
    <>
      <span className="eyebrow">
        {a.incident.unit} / {a.guided ? 'Guided' : 'Solo'}
      </span>
      <h2>Shift log</h2>
      <button className="quiet" onClick={a.saveLog}>
        <Download />
        Save log
      </button>
      <ol className="log">
        {a.run.log
          .slice()
          .reverse()
          .map((e, i) => (
            <li key={i}>
              <time className="mono">+{clock(e.at)}</time>
              <strong>{e.title}</strong>
              <p>{e.text}</p>
            </li>
          ))}
      </ol>
    </>
  )
}
function Debrief({ a }) {
  const r = a.run
  const next = (cases.indexOf(a.incident) + 1) % cases.length
  return (
    <>
      <div className="cleared">
        <ShieldCheck />
        Vehicle released · {a.incident.unit}
      </div>
      <h2>Shift complete</h2>
      <div className="numbers">
        <div>
          <b>
            {score(r)}
            <small>/100</small>
          </b>
          <span>Score</span>
        </div>
        <div>
          <b>{clock(a.seconds)}</b>
          <span>Shift time</span>
        </div>
        <div>
          <b>
            {r.found.length}
            <small>/4</small>
          </b>
          <span>Checks</span>
        </div>
      </div>
      <p>{a.incident.result}</p>
      <div className="summary">
        <div>
          Work order retries{' '}
          <span>
            {r.misses.length}
            {r.misses.length > 0 && ' (−' + r.misses.length * 15 + ')'}
          </span>
        </div>
        <div>
          Extra hints{' '}
          <span>
            {r.hints}
            {r.hints > 0 && ' (−' + r.hints * 5 + ')'}
          </span>
        </div>
      </div>
      <Primary onClick={() => a.choose(next)}>Next: {cases[next].title}</Primary>
      <div className="end-links">
        <button onClick={a.lobby}>
          <ArrowLeft />
          Title
        </button>
        <button onClick={a.start}>
          <RotateCcw />
          Retry
        </button>
        <button onClick={a.saveLog}>
          <Download />
          Save log
        </button>
      </div>
    </>
  )
}
function End({ a }) {
  return (
    <>
      <span className="eyebrow">{a.incident.unit} / Hold</span>
      <h2>End this shift?</h2>
      <p>
        The unit will stay on hold. You can save your log before leaving. An unfinished shift won’t change your
        best score.
      </p>
      <div className="end-links">
        <button onClick={a.close}>Keep playing</button>
        <button onClick={a.saveLog}>
          <Download />
          Save log
        </button>
      </div>
      <Primary onClick={a.lobby}>End shift</Primary>
    </>
  )
}
function Paused({ a }) {
  return (
    <>
      <span className="eyebrow">
        {a.incident.unit} · +{clock(a.seconds)}
      </span>
      <h2>Shift paused</h2>
      <Primary onClick={a.resume}>Resume shift</Primary>
      <button
        className="secondary"
        onClick={() => {
          a.resume()
          a.open('end')
        }}
      >
        End shift
      </button>
    </>
  )
}

const PANELS = {
  crew: Crew,
  about: About,
  menu: MainMenu,
  cases: Library,
  atlas: Atlas,
  monitor: Monitor,
  brief: Brief,
  talk: Talk,
  inspect: Inspect,
  orders: Orders,
  log: ShiftLog,
  done: Debrief,
  end: End,
  paused: Paused,
}

function Sheet({ a, id }) {
  const Body = PANELS[id]
  const pane = useRef(null)
  const close = id === 'paused' ? a.resume : id === 'done' ? a.lobby : a.close
  const modal = ['cases', 'atlas', 'about', 'done', 'paused', 'end', 'menu'].includes(id)
  const title =
    {
      atlas: 'Line atlas',
      done: 'Shift complete',
      paused: 'Shift paused',
      cases: 'Scenarios',
      end: 'End shift',
      menu: 'Menu',
      about: 'About',
      orders: 'Actions',
      monitor: 'Line monitor',
      talk: 'Crew radio',
      inspect: 'Inspection',
    }[id] || id
  useEffect(() => {
    const last = document.activeElement
    pane.current?.focus({ preventScroll: true })
    return () => {
      if (last?.isConnected) last.focus({ preventScroll: true })
    }
  }, [id])
  function trap(e) {
    if (!modal || e.key !== 'Tab') return
    const all = [...pane.current.querySelectorAll('button:not([disabled]),input,[tabindex="0"]')]
    const first = all[0],
      last = all.at(-1)
    if (e.shiftKey && (document.activeElement === first || document.activeElement === pane.current)) {
      e.preventDefault()
      last?.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first?.focus()
    }
  }
  return (
    <div
      className={modal ? 'veil' : 'side-wrap'}
      onClick={(e) => {
        if (e.target === e.currentTarget && id !== 'done') close()
      }}
    >
      <section
        ref={pane}
        className={'sheet ' + (modal ? 'paper ' : 'glass ') + id}
        role={modal ? 'dialog' : 'region'}
        aria-modal={modal || undefined}
        aria-label={title}
        tabIndex={-1}
        onKeyDown={trap}
      >
        <div className="sheet-close">
          <IconButton label="Close" icon={X} onClick={close} />
        </div>
        <Body key={id + ':' + a.focus} a={a} />
      </section>
    </div>
  )
}
export function Panels({ a }) {
  const id = a.paused ? 'paused' : a.panel
  return PANELS[id] ? <Sheet key={id} a={a} id={id} /> : null
}
