import { cases, CREW } from './scenarios.js'

export function clock(seconds) {
  const t = Math.floor(seconds)
  return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
}

export function start(incident, guided = true) {
  return {
    id: incident.id,
    guided,
    found: [],
    asked: [],
    stage: 'inspect',
    misses: [],
    hints: 0,
    log: [{ at: 0, title: 'Unit held · ' + incident.unit, text: incident.brief }],
  }
}

export const scenario = (run) => cases.find((c) => c.id === run.id)
export const evidence = (run) => scenario(run).items.filter((item) => item[5])
export const missing = (run) => evidence(run).filter((item) => !run.found.includes(item[0]))
export const score = (run) => Math.max(0, 100 - run.misses.length * 15 - run.hints * 5)
export const solved = (run) => run.stage === 'done'
export const resolution = (c) => c.choices.find((choice) => choice[2])

export function data(incident, run) {
  const passed = run && ['release', 'done'].includes(run.stage)
  return {
    title: 'Cell 04',
    status: passed ? 'PASS' : run?.stage === 'verify' ? 'TEST' : 'HOLD',
    values: incident.readings.map(([title, oldValue, newValue]) => [title, passed ? newValue : oldValue]),
  }
}

export function hint(run) {
  const c = scenario(run)
  if (run.stage === 'verify') return 'Check the result before you clear the hold.'
  if (run.stage === 'release') return 'Quality confirmed the result. Sign the release to finish.'
  const next = evidence(run).findIndex(([key]) => !run.found.includes(key))
  return c.guidance[next < 0 ? 2 : next]
}

export const prompts = ['What changed?', 'What can we check?', 'What’s on hold?']
export function answer(c, key, input, run) {
  const q = input.toLowerCase()
  const i = /(hold|held|stop|safe|release|who|move|next|help|block)/.test(q)
    ? 2
    : /(check|test|measure|scan|gauge|trace|tool|log|read|verify|proof|equipment|inspect)/.test(q)
      ? 1
      : /(when|start|happen|chang|alarm|why|issue|wrong|history|problem|notice|see|last|before|what)/.test(q)
        ? 0
        : -1
  if (i < 0) return 'I can cover the incident, checks and holds. Which one do you want to ask about?'
  if (key === 'luis') return c.luis[i]
  if (i === 0) return c.opening
  if (i === 1)
    return run ? 'Compare a physical check with the station record. Your call on where to start.' : c.brief
  return run?.stage === 'done'
    ? c.proof
    : 'Keep the hold on ' + c.unit + ' until the cause is addressed and the result is verified.'
}

// All changes to a shift go through this function. Camera changes, hints and
// restarts cannot silently advance the evidence or verification gates.
export function act(run, action, at) {
  if (solved(run)) return run
  const c = scenario(run)
  const record = (title, text, patch = {}) => ({ ...run, ...patch, log: [...run.log, { at, title, text }] })
  switch (action.type) {
    case 'ask': {
      const { person, question } = action
      if (!CREW[person] || !question.trim()) return run
      const text = answer(c, person, question, run)
      return record(CREW[person].name + ' · ' + question, text, { asked: [...new Set([...run.asked, person])] })
    }
    case 'check': {
      const item = c.items.find((i) => i[0] === action.key)
      if (!item || run.stage !== 'inspect' || run.found.includes(item[0])) return run
      return record(item[1] + ' · ' + item[4], item[3], { found: [...run.found, item[0]] })
    }
    case 'advice':
      return record('Maya · Hint', hint(run), { hints: run.hints + 1 })
    case 'order': {
      if (run.stage !== 'inspect' || missing(run).length) return run
      const choice = c.choices[action.index]
      if (!choice || run.misses.includes(action.index)) return run
      if (!choice[2])
        return record('Hold retained · ' + choice[0], choice[1], { misses: [...run.misses, action.index] })
      return record(choice[0], choice[1], { stage: 'verify' })
    }
    case 'verify':
      if (run.stage !== 'verify') return run
      return record('Verification passed', c.proof, { stage: 'release' })
    case 'release':
      if (run.stage !== 'release') return run
      return record('Unit released · ' + c.unit, c.result, { stage: 'done' })
    default:
      return run
  }
}

export function nextStep(run) {
  if (run.stage === 'verify') return ['Verify', 'orders']
  if (run.stage === 'release') return ['Release', 'orders']
  if (!run.guided) return ['Shift log', 'log']
  if (!run.asked.includes('luis') && run.found.length === 0) return ['Ask Luis', 'talk']
  const target = missing(run)[0]
  return target ? ['Check ' + target[1].toLowerCase(), 'inspect', target[0]] : ['Choose action', 'orders']
}

export function report(run) {
  const c = scenario(run)
  return [
    'NIGHT SHIFT   /   TESLA FACTORY SIMULATION',
    c.title + ' · ' + c.unit + ' · ' + (run.guided ? 'Guided' : 'Solo'),
    solved(run) ? 'Released · ' + score(run) + '/100' : 'On hold',
    '',
    ...run.log.flatMap((e) => [clock(e.at) + '   ' + e.title, e.text, '']),
    'Fictional simulation · Not Tesla guidance.',
  ].join('\n')
}
