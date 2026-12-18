// A low ventilation bed, a servo whine and a few short instrument cues.
// No microphone, external clips or remote speech services.
let context,
  master,
  enabled = false
function boot() {
  if (context || !window.AudioContext) return
  const ctx = (context = new AudioContext())
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const buffer = ctx.createBuffer(1, 3 * ctx.sampleRate, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * 0.39
  const fan = ctx.createBufferSource()
  fan.buffer = buffer
  fan.loop = true
  const filter = ctx.createBiquadFilter()
  filter.frequency.value = 380
  fan.connect(filter).connect(master)
  fan.start()
  for (const [freq, vol] of [
    [60, 0.019],
    [120, 0.007],
    [363, 0.0025],
  ]) {
    const motor = ctx.createOscillator(),
      gain = ctx.createGain()
    motor.frequency.value = freq
    gain.gain.value = vol
    motor.connect(gain).connect(master)
    const lfo = ctx.createOscillator(),
      mod = ctx.createGain()
    lfo.frequency.value = 0.125
    mod.gain.value = freq > 200 ? 49 : 0.8
    lfo.connect(mod).connect(motor.frequency)
    lfo.start()
    motor.start()
  }
}

export function sound(on) {
  enabled = on
  if (on) boot()
  if (!on) window.speechSynthesis?.cancel()
  if (!context) return
  if (on) context.resume().catch(() => {})
  master.gain.setTargetAtTime(on ? 0.72 : 0, context.currentTime, 0.055)
}

export function chime(kind = 'tap') {
  if (!enabled || !context) return
  const notes = kind === 'clear' ? [494, 659, 988] : kind === 'hold' ? [330, 220] : [880]
  notes.forEach((freq, i) => {
    const o = context.createOscillator(),
      gain = context.createGain(),
      t = context.currentTime + i * 0.118
    o.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.059, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.29)
    o.connect(gain).connect(master)
    o.start(t)
    o.stop(t + 0.31)
  })
}

export function speak(text, who = 'maya') {
  const engine = window.speechSynthesis
  if (!engine || !enabled) return
  engine.cancel()
  const voices = engine.getVoices().filter((v) => v.localService && v.lang.startsWith('en'))
  if (!voices.length) return
  const voice = voices.find((v) =>
    (who === 'maya' ? /samantha|ava|karen|serena|victoria/i : /alex|daniel|tom|aaron|fred/i).test(v.name),
  )
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice || voices[who === 'maya' ? 0 : 1] || voices[0]
  u.rate = 0.99
  u.pitch = who === 'maya' ? 1 : 0.9
  u.volume = 0.75
  engine.speak(u)
}
