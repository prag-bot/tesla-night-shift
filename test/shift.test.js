import test from 'node:test'
import assert from 'node:assert/strict'
import { cases, CREW } from '../src/scenarios.js'
import {
  act,
  answer,
  clock,
  data,
  evidence,
  hint,
  missing,
  nextStep,
  prompts,
  report,
  resolution,
  scenario,
  score,
  solved,
  start,
} from '../src/shift.js'

// The two decisive checks and the correct action for each incident.
// This keeps the tests independent of which options are marked correct in data.
const routes = {
  roof: ['roof', 'probe', 'Request scanner calibration'],
  torque: ['wheel', 'terminal', 'Request a verified rework cycle'],
  identity: ['terminal', 'vehicle', 'Reconcile both carrier records'],
  hatch: ['probe', 'rear', 'Route the car to fit rework'],
  delay: ['terminal', 'vehicle', 'Request a queue reconciliation'],
}
const check = (key) => ({ type: 'check', key })
const order = (index) => ({ type: 'order', index })
const ask = (person, question) => ({ type: 'ask', person, question })
const verify = { type: 'verify' },
  release = { type: 'release' },
  advice = { type: 'advice' }

test('all five incidents have distinct IDs and units', () => {
  assert.deepEqual(cases.map((c) => c.id).sort(), Object.keys(routes).sort())
  assert.equal(new Set(cases.map((c) => c.unit)).size, cases.length)
})

for (const c of cases) {
  const [first, second, fix] = routes[c.id]
  const correct = c.choices.findIndex(([title]) => title === fix)
  const initial = c.readings.map(([label, value]) => [label, value])
  const final = c.readings.map(([label, , value]) => [label, value])

  test(c.id + ': optional checks and crew answers cannot substitute for either required check', () => {
    const startRun = start(c)
    assert.equal(scenario(startRun), c)
    assert.deepEqual(
      evidence(startRun).map((item) => item[0]),
      [first, second],
    )
    assert.deepEqual(
      c.choices.filter((choice) => choice[2]),
      [c.choices[correct]],
    )
    assert.equal(resolution(c)[0], fix)
    for (const key of [first, second]) {
      let run = act(startRun, ask('luis', prompts[0]), 1)
      for (const [id] of c.items) if (id !== key) run = act(run, check(id), 2)
      assert.deepEqual(
        missing(run).map((item) => item[0]),
        [key],
      )
      assert.equal(nextStep(run)[2], key)
      for (const action of [...c.choices.map((_, i) => order(i)), verify, release, check('no-such-check')]) {
        assert.equal(act(run, action, 3), run)
      }
      assert.equal(score(run), 100)
      assert.equal(data(c, run).status, 'HOLD')
    }
    assert.deepEqual(startRun.found, [])
    assert.equal(startRun.log.length, 1)
  })

  test(c.id + ': correction, verification and release are separate gates in both shift modes', () => {
    for (const guided of [true, false]) {
      let run = start(c, guided)
      assert.deepEqual(nextStep(run), guided ? ['Ask Luis', 'talk'] : ['Shift log', 'log'])
      assert.deepEqual(data(c, run).values, initial)
      assert.match(report(run), /On hold/)
      for (const key of guided ? [first, second] : [second, first]) {
        run = act(run, check(key), 5)
        assert.equal(act(run, check(key), 6), run)
      }
      assert.equal(missing(run).length, 0)
      assert.equal(act(run, order(99), 7), run)
      assert.equal(act(run, verify, 7), run)
      run = act(run, order(correct), 8)
      assert.equal(run.stage, 'verify')
      assert.equal(data(c, run).status, 'TEST')
      assert.deepEqual(data(c, run).values, initial)
      assert.equal(act(run, release, 9), run)
      assert.equal(act(run, order(correct), 9), run)
      run = act(run, verify, 10)
      assert.equal(run.stage, 'release')
      assert.equal(solved(run), false)
      assert.equal(act(run, verify, 11), run)
      assert.equal(data(c, run).status, 'PASS')
      assert.deepEqual(data(c, run).values, final)
      assert.equal(run.log.at(-1).text, c.proof)
      run = act(run, release, 3672.9)
      assert.equal(solved(run), true)
      assert.equal(score(run), 100)
      assert.equal(run.log.at(-1).text, c.result)
      assert.deepEqual(
        run.log.map((item) => item.at),
        [0, 5, 5, 8, 10, 3672.9],
      )
      const text = report(run)
      assert.ok(text.includes(guided ? 'Guided' : 'Solo'))
      assert.match(text, /Released · 100\/100/)
      assert.match(text, /01:01:12   Unit released/)
      for (const msg of [c.brief, c.proof, c.result, c.unit]) assert.ok(text.includes(msg))
      for (const action of [advice, release, verify, order(0), check(first), ask('maya', prompts[0])]) {
        assert.equal(act(run, action, 3674), run)
      }
    }
  })

  test(c.id + ': guidance follows the missing check when the second clue was found first', () => {
    let run = act(start(c), check(second), 1)
    assert.equal(nextStep(run)[2], first)
    assert.equal(hint(run), c.guidance[0])
    run = act(run, advice, 2)
    assert.equal(run.log.at(-1).text, c.guidance[0])
    assert.equal(score(run), 95)
    run = act(run, check(first), 3)
    assert.equal(hint(run), c.guidance[2])
  })

  test(c.id + ': advice and distinct wrong decisions cost points but still allow recovery', () => {
    let run = start(c)
    for (const [i, key] of [first, second, null].entries()) {
      assert.equal(hint(run), c.guidance[i])
      run = act(run, advice, i * 2)
      assert.equal(run.log.at(-1).text, c.guidance[i])
      assert.equal(score(run), 100 - (i + 1) * 5)
      if (key) run = act(run, check(key), i * 2 + 1)
    }
    const wrong = c.choices.map((_, i) => i).filter((i) => i !== correct)
    for (const [i, index] of wrong.entries()) {
      run = act(run, order(index), 7)
      assert.equal(run.stage, 'inspect')
      assert.equal(run.log.at(-1).text, c.choices[index][1])
      assert.equal(score(run), 85 - 15 * (i + 1))
      assert.equal(act(run, order(index), 8), run)
      assert.equal(act(run, verify, 8), run)
    }
    assert.deepEqual(run.misses, wrong)
    run = act(act(act(run, order(correct), 9), verify, 10), release, 11)
    assert.equal(solved(run), true)
    assert.equal(score(run), 55)
    assert.match(report(run), /Released · 55\/100/)
  })

  test(c.id + ': crew prompts record timestamped answers without advancing the incident', () => {
    let run = start(c)
    for (const [i, question] of prompts.entries()) {
      run = act(run, ask('luis', question), i + 1)
      assert.deepEqual(run.log.at(-1), {
        at: i + 1,
        title: CREW.luis.name + ' · ' + question,
        text: c.luis[i],
      })
    }
    assert.deepEqual(run.asked, ['luis'])
    assert.equal(nextStep(run)[2], first)
    assert.equal(answer(c, 'maya', 'WHAT HAPPENED?', run), c.opening)
    assert.ok(answer(c, 'maya', prompts[2], run).includes(c.unit))
    run = act(run, ask('maya', prompts[1]), 4)
    assert.deepEqual(run.asked, ['luis', 'maya'])
    assert.ok(run.log.at(-1).text)
    assert.notEqual(run.log.at(-1).text, hint(run), 'A free crew answer should not reveal a scored hint')
    assert.equal(run.hints, 0)
    assert.equal(act(run, ask('nobody', 'help'), 4), run)
    assert.equal(act(run, ask('maya', '   '), 4), run)
    assert.deepEqual(run.found, [])
    assert.equal(score(run), 100)
  })
}

test('the score never goes negative and the clock discards fractional seconds', () => {
  let run = start(cases[0])
  for (let i = 0; i < 24; i++) run = act(run, advice, i)
  assert.equal(score(run), 0)
  assert.equal(clock(59.99), '00:00:59')
  assert.equal(clock(3600), '01:00:00')
})
