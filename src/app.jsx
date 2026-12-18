import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createWorld } from './world/scene.js'
import { Intro, Lobby, Console, Labels, Explore, Departure } from './interface.jsx'
import { cases, CREW } from './scenarios.js'
import { start as startRun, data, act, score, report } from './shift.js'
import { sound, chime, speak } from './audio.js'
import { Panels } from './panels.jsx'
import './base.css'

function App() {
  const canvas = useRef(null),
    labels = useRef(null),
    world = useRef(null)
  const [ready, setReady] = useState(false),
    [error, setError] = useState(false)
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [mode, setMode] = useState(reduced ? 'home' : 'intro')
  const [view, setView] = useState('home')
  const [panel, setPanel] = useState(''),
    [focus, setFocus] = useState('')
  const [labelsOn, showLabels] = useState(false),
    [hidden, hideControls] = useState(false)
  const [audio, setAudio] = useState(false),
    [paused, setPaused] = useState(false)
  const [index, setIndex] = useState(0),
    [guided, guide] = useState(true)
  const [run, setRun] = useState(null),
    [seconds, setSeconds] = useState(0)
  const [dialogue, setDialogue] = useState(null),
    [message, notice] = useState('')
  const [bests, setBests] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('shift.bests')) || {}
    } catch {
      return {}
    }
  })
  const incident = cases[index]
  const endIntro = () => {
    setMode('home')
    setView('home')
  }
  useEffect(() => {
    try {
      const w = createWorld(canvas.current, labels.current, reduced, () => setPanel('done'))
      world.current = w
      setReady(true)
      return () => w.destroy()
    } catch (e) {
      console.error(e)
      setError(true)
      setReady(true)
    }
  }, [reduced])
  useEffect(() => {
    if (!ready || mode !== 'intro') return
    const id = setTimeout(endIntro, 2550)
    return () => clearTimeout(id)
  }, [ready, mode])
  const detail = panel === 'crew' || panel === 'talk' || panel === 'inspect' || panel === 'monitor'
  const lens = mode === 'intro' ? 'intro' : panel === 'monitor' ? 'terminal' : detail ? focus || 'bay' : view
  const style = panel === 'done' ? 'done' : detail ? 'detail' : mode === 'explore' && panel ? 'still' : mode
  useEffect(() => {
    world.current?.view(lens, style, mode === 'intro')
  }, [lens, style, ready])
  useEffect(() => {
    world.current?.refresh()
  }, [labelsOn, hidden, panel, focus])
  useEffect(() => {
    world.current?.freeze(paused)
  }, [paused])
  useEffect(() => {
    world.current?.setData(data(incident, run))
  }, [incident, run, ready])
  useEffect(() => {
    if (!run || run.stage === 'done' || paused || mode === 'explore' || panel === 'end') return
    const id = setInterval(() => {
      if (!document.hidden) setSeconds((t) => t + 1)
    }, 1000)
    return () => clearInterval(id)
  }, [!!run, run?.stage, mode, paused, panel === 'end'])
  useEffect(() => {
    if (!message) return
    const id = setTimeout(() => notice(''), 3100)
    return () => clearTimeout(id)
  }, [message])
  useEffect(() => {
    function change() {
      sound(audio && !paused && !document.hidden)
    }
    change()
    document.addEventListener('visibilitychange', change)
    return () => document.removeEventListener('visibilitychange', change)
  }, [audio, paused])

  function close() {
    setPanel('')
    setFocus('')
  }
  function open(id, key = '') {
    setFocus(key || { crew: 'maya', talk: 'luis' }[id] || '')
    setPanel(id)
    setDialogue(null)
    chime()
  }
  function deliver(speaker, text) {
    setDialogue({ person: CREW[speaker]?.name || speaker, text })
    speak(text, speaker)
  }
  function lobby() {
    window.speechSynthesis?.cancel()
    setMode('home')
    setView('home')
    close()
    showLabels(false)
    setRun(null)
    setDialogue(null)
    setSeconds(0)
    setPaused(false)
    hideControls(false)
  }
  function start() {
    close()
    showLabels(false)
    setPaused(false)
    setRun(startRun(incident, guided))
    setSeconds(0)
    setMode('play')
    setView('bay')
    deliver('maya', incident.opening)
    chime()
  }
  function apply(action) {
    const next = act(run, action, seconds)
    if (next === run) return
    setRun(next)
    const latest = next.log.at(-1)
    if (action.type === 'ask') speak(latest.text, action.person)
    if (action.type === 'advice') {
      close()
      deliver('maya', latest.text)
    }
    if (next.stage === 'done') {
      dismiss()
      close()
      showLabels(false)
      setMode('departure')
      setView('dispatch')
      if (reduced || error) setPanel('done')
      const records = { ...bests, [next.id]: Math.max(bests[next.id] || 0, score(next)) }
      setBests(records)
      try {
        localStorage.setItem('shift.bests', JSON.stringify(records))
      } catch {}
    }
    chime(next.misses.length > run.misses.length ? 'hold' : next.stage !== run.stage ? 'clear' : 'tap')
  }
  function camera(key) {
    close()
    if (view === key) world.current?.view(key, mode)
    setView(key)
  }
  function tour(key) {
    close()
    hideControls(false)
    showLabels(false)
    setMode('explore')
    setView(key)
  }
  function back() {
    close()
    hideControls(false)
    showLabels(false)
    setMode(run ? 'play' : 'home')
    setView(run ? 'bay' : 'home')
  }
  function resetView() {
    camera(mode === 'home' ? 'home' : 'bay')
    showLabels(false)
  }
  function photo() {
    if (!world.current) return
    const link = document.createElement('a')
    link.download = 'Tesla-Cell-04.png'
    link.href = world.current.snapshot()
    link.click()
  }
  function saveLog() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([report(run)], { type: 'text/plain;charset=UTF-8' }))
    link.download = 'Night-Shift-' + incident.id + '.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 500)
  }
  function choose(i) {
    lobby()
    setIndex(i)
  }
  function toggleAudio() {
    try {
      sound(!audio)
      setAudio(!audio)
      if (!audio) chime('clear')
    } catch {
      notice('Sound is not available in this browser.')
    }
  }
  const hide = () => hideControls((h) => !h)
  const pause = () => setPaused(true)
  const dismiss = () => {
    setDialogue(null)
    window.speechSynthesis?.cancel()
  }
  useEffect(() => {
    function key(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
      const k = e.key.toLowerCase()
      if (mode === 'departure' && !panel) {
        if (e.key === 'Escape') setPanel('done')
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        if (mode === 'intro') endIntro()
        else if (paused) setPaused(false)
        else if (panel === 'done') lobby()
        else if (panel) close()
        else if (hidden) hide()
        else if (mode === 'explore') back()
        else if (labelsOn) showLabels(false)
        else if (dialogue) dismiss()
        else if (mode === 'play') pause()
        return
      }
      if (panel || paused || e.target.matches('input,textarea,select')) return
      if (k === 'r' && mode !== 'intro') resetView()
      if (mode === 'explore') {
        if (k === 'p') photo()
        if (k === 'h') hide()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const a = {
    open,
    close,
    mode,
    view,
    panel,
    focus,
    incident,
    guided,
    guide,
    choose,
    start,
    run,
    apply,
    seconds,
    bests,
    labels: labelsOn,
    toggleLabels: () => showLabels((v) => !v),
    hidden,
    hide,
    pause,
    paused,
    resume: () => setPaused(false),
    audio,
    toggleAudio,
    dialogue,
    deliver,
    dismiss,
    notice,
    lobby,
    replay: () => {
      lobby()
      setMode('intro')
    },
    camera,
    resetView,
    tour,
    back,
    photo,
    saveLog,
    advice: () => apply({ type: 'advice' }),
    explore: () => tour('bay'),
    move: (...args) => world.current?.move(...args),
  }
  return (
    <main className={mode + (panel ? ' in-panel' : '')}>
      <canvas ref={canvas} aria-label="Model Y in a robotic inspection cell on the Tesla factory floor" />
      <div className="shade" />
      {error && (
        <div className="unsupported">
          3D view unavailable. Enable WebGL 2 to walk the floor. Shift decisions still work.
        </div>
      )}
      <Labels a={a} host={labels} />
      {mode === 'intro' && <Intro end={endIntro} />}
      {mode === 'home' && <Lobby a={a} />}
      {mode === 'play' && <Console a={a} />}
      {mode === 'explore' && <Explore a={a} />}
      {mode === 'departure' && !panel && <Departure unit={incident.unit} end={() => setPanel('done')} />}
      <Panels a={a} />
      {message && (
        <div className="notice glass" role="status">
          {message}
        </div>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)
