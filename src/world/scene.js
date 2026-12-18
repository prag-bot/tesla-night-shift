import * as T from 'three'
import { buildShop, lights, contact, monitor, drawMonitor } from './shop.js'
import { createCar, rollCar } from './car.js'
import { createRobot } from './robot.js'
import { createCrew } from './crew.js'

const PI = Math.PI
const v = (x, y, z) => new T.Vector3(x, y, z)
const clamp = T.MathUtils.clamp
export const VIEWS = {
  // Eye position, look-at point and vertical angle. All coordinates in metres.
  intro: [[-4.8, 3.25, 9.4], [0, 1.69, -2], 43],
  home: [[-1.35, 1.56, 6.07], [-0.1, 1.02, 0.35], 43],
  bay: [[-1.25, 2.17, 5.91], [0, 1.07, 0], 42],
  vehicle: [[0.11, 1.4, 4.8], [0, 0.99, 1.13], 44],
  left: [[-4.93, 1.92, 1.17], [0, 1, 0], 50],
  right: [[4.91, 1.81, 0.64], [0, 1, 0], 50],
  rear: [[1.56, 1.9, -5.34], [0, 1.22, -1.41], 46],
  above: [[0, 6.41, 0.27], [0, 0.67, 0], 60],
  line: [[4.7, 3.88, 7.7], [0, 1.04, -6], 49],
  probe: [[-1.72, 2.1, 1.22], [-1.6, 1.88, -0.58], 52],
  roof: [[-1.05, 3.41, 1.41], [-0.12, 1.38, 0.1], 52],
  wheel: [[-1.99, 1.07, 2.22], [-0.84, 0.56, 1.45], 43],
  terminal: [[1.26, 1.53, 2.43], [1.98, 1.4, 1.02], 40],
  maya: [[-1.33, 1.62, 3.83], [-2.09, 1.4, 2.54], 39],
  luis: [[1.47, 1.63, 3.72], [2.36, 1.39, 2.28], 38],
  exit: [[0.65, 1.45, 8.8], [0, 1.18, 0], 55],
  dispatch: [[-3.21, 1.44, 7.6], [0, 1.06, 0], 42],
}

function populate(scene) {
  const car = createCar(undefined, { rolling: true })
  car.position.y = 0.2
  const shadows = new T.Group()
  scene.add(car, shadows)
  contact(shadows, 0, 0, 3.9, 7, 0.215, 0.99)
  contact(shadows, 0, 0.09, 2.8, 6.36, 0.213, 0.97)
  for (const z of [-1.45, 1.44])
    for (const s of [-1, 1]) contact(shadows, s * 0.823, z, 0.77, 1.21, 0.218, 0.99)
  const robots = []
  for (const s of [-1, 1]) {
    for (const [i, z] of [-0.6, -8.6, -16.6].entries()) {
      const arm = createRobot((s === 1 ? 1 : 0) + i * 2)
      scene.add(arm.group)
      arm.group.position.set(2.85 * s, 0.185, z)
      arm.group.rotation.y = (-s * PI) / 2
      robots.push(arm)
      contact(scene, 2.85 * s, z, 2.6, 2.71)
    }
  }
  const next = createCar(0x485463)
  for (const [i, [x, z]] of [
    [0, -8],
    [0, -16],
    [10.7, -5],
    [-10.7, -4],
  ].entries()) {
    const other = i % 2 === 0 ? next.clone() : car.clone()
    other.position.set(x, 0.2, z)
    scene.add(other)
    contact(scene, x, z, 3.9, 7, 0.212, 0.94)
  }
  const hmi = monitor(scene)
  buildShop(scene)
  const people = ['maya', 'luis'].map((key, i) => {
    const person = createCrew(key)
    const { x, z } = anchorPoints[key]
    person.group.position.set(x, 0, z)
    person.group.rotation.y = i ? -0.62 : 0.49
    contact(scene, x, z, 1.38, 1.02)
    contact(scene, x, z, 0.83, 0.5)
    scene.add(person.group)
    return person
  })
  return { car, robots, hmi, shadows, people }
}

// Lens blooms are small, depth-tested sprites. No image downloads or post stack.
function halo() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [r, a] of [
    [0, 1],
    [0.09, 0.68],
    [0.26, 0.22],
    [0.6, 0.045],
    [1, 0],
  ])
    g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(c)
}

function atmosphere(scene, cell) {
  const map = halo()
  function bloom(parent, x, y, z, color, w, h, opacity = 0.9) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        color,
        map,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        opacity,
      }),
    )
    s.position.set(x, y, z)
    s.scale.set(w, h, 1)
    parent.add(s)
    return s
  }
  const probes = cell.robots.map((a) => bloom(a.tip, 0, 0, 0.02, 0x70d7ff, 0.32, 0.32))
  const beacon = bloom(cell.hmi.group, 0.39, 2.24, 0.087, 0xff381e, 0.61, 0.61)
  const spark = []
  // Welding flashes from the screened-off cell beyond the adjacent gantry.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) bloom(scene, s * 1.92, 2.37, -2.71 - 8 * i, 0xccefff, 0.72, 5.4, 0.26)
    for (const a of [1.8, 4, 8]) bloom(scene, s * a, 6.53, -2, 0xd9f6ff, 1.01, 3.3, 0.37)
    spark.push(bloom(scene, s * 2.3, 1.54, -7.45, 0x87ceff, 2.43, 2.35))
  }
  return (t, pass) => {
    beacon.material.opacity = pass ? 0.2 : Math.sin(t * 5) > 0.35 ? 0.9 : 0.16
    beacon.material.color.set(pass ? 0x45ffce : 0xff381e)
    probes.forEach((p, i) => (p.material.opacity = 0.57 + 0.39 * Math.sin(t * 4 + i * 1.5)))
    spark.forEach((p, i) => {
      const f = (t + i * 2.8) % 6
      p.material.opacity = f < 0.4 || (f > 1 && f < 1.15) ? 0.42 + 0.23 * Math.sin(t * 60) : 0
    })
  }
}

const anchorPoints = {
  maya: v(-2.09, 1.74, 2.54),
  luis: v(2.36, 1.81, 2.28),
  vehicle: v(-0.3, 1.06, 2.2),
  wheel: v(-1, 0.59, 1.58),
  roof: v(0, 1.8, -0.33),
  terminal: v(1.98, 1.49, 1.04),
  probe: v(-1.38, 2, -0.58),
  rear: v(0, 1.41, -2.34),
  line: v(0.58, 4.57, -2.68),
}
function updateLabels(camera, host) {
  if (!host.firstChild) return
  const p = v(0, 0, 0)
  for (const el of host.children) {
    const a = anchorPoints[el.dataset.target]
    if (!a) continue
    p.copy(a).project(camera)
    const show = p.z > -1 && p.z < 1 && Math.abs(p.x) < 0.88 && p.y < 0.69 && p.y > -0.64
    if (el.hidden === show) el.hidden = !show
    if (show)
      el.style.transform =
        'translate3d(' + (p.x + 1) * innerWidth * 0.5 + 'px,' + (1 - p.y) * innerHeight * 0.5 + 'px,0)'
  }
}

export function createWorld(canvas, host, reduced, onArrival) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.85
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(44, 1, 0.038, 80)
  camera.rotation.order = 'YXZ'
  const env = lights(scene, renderer)
  const cell = populate(scene)
  scene.traverse((m) => {
    if (!m.isMesh || m.material.isMeshBasicMaterial) return
    m.receiveShadow = true
    if (!m.isInstancedMesh && !m.geometry.isPlaneGeometry && m.geometry.type !== 'PlaneGeometry')
      m.castShadow = true
  })
  const effects = atmosphere(scene, cell)
  let active = 'intro',
    mode = 'home',
    frozen = false,
    dirty = true,
    time = 0
  let departureAt = null
  let stats = {
    title: 'Cell 04',
    status: 'HOLD',
    values: [
      ['Cycle', '82 s'],
      ['Offset', '3.4 mm'],
      ['Output', '0/h'],
    ],
  }
  let pending = null,
    zoom = 0,
    prev = 0,
    lastMonitor = -1,
    frame,
    scrub = null
  let moveX = 0,
    moveZ = 0,
    moveY = 0,
    dragX = 0,
    dragY = 0
  const held = new Set(),
    ease = (u) => u * u * (3 - 2 * u)
  const target = new T.Vector3(),
    from = new T.Vector3(),
    startLook = new T.Vector3()
  const pad = new T.Vector2()
  const gaze = new T.Vector2()
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, Math.sqrt(3500000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    switchView(active, mode, true)
  }

  function switchView(key, nextMode, instant = false) {
    key = VIEWS[key] ? key : 'bay'
    if (key === 'dispatch') {
      if (active !== 'dispatch') departureAt = performance.now()
      instant = true
    } else if (active === 'dispatch') {
      departureAt = null
      rollCar(cell.car, 0)
      cell.shadows.position.z = 0
      instant = true
    }
    const [p, l, f] = VIEWS[key]
    const eye = v(...p),
      aim = v(...l)
    let angle = f
    const narrow = camera.aspect < 1.14
    if (key === 'home' || key === 'intro') {
      if (narrow) {
        aim.set(0, -0.16, 0.3)
        eye.set(key === 'intro' ? -1.87 : -1.06, 2.34, key === 'intro' ? 10 : 7.7)
        angle = 51
      } else if (camera.aspect > 2.12) {
        angle = 36
      }
    } else if (narrow && key === 'dispatch') {
      eye.set(-1.6, 1.9, 8.9)
      angle = 58
    } else if (narrow) {
      angle = Math.min(f + 14, 72)
      if (['above', 'bay', 'line', 'rear', 'left', 'right'].includes(key)) angle = 72
    }
    if (nextMode === 'detail' && !narrow) {
      const right = aim.clone().sub(eye).normalize().cross(camera.up)
      aim.addScaledVector(right, -Math.min(1.52, eye.distanceTo(aim) * 0.21))
    }
    if (nextMode === 'detail' && narrow) aim.y -= eye.distanceTo(aim) * 0.33
    from.copy(camera.position)
    camera
      .getWorldDirection(startLook)
      .multiplyScalar(Math.max(0.8, from.distanceTo(target)))
      .add(from)
    dragX = dragY = zoom = 0
    gaze.set(0, 0)
    pad.set(0, 0)
    held.clear()
    moveX = moveZ = moveY = 0
    const duration =
      instant || reduced
        ? 0
        : active === 'intro'
          ? 2.24
          : clamp(0.48 + from.distanceTo(eye) * 0.076, 0.59, 1.26)
    const arch =
      from.distanceTo(eye) > 5.4 && active !== 'intro' ? Math.max(0, 3.64 - (from.y + eye.y) * 0.5) : 0
    pending = { eye, aim, angle, fov: camera.fov, duration, u: 0, arch }
    active = key
    mode = nextMode
    dirty = true
    if (!duration) motion(0)
  }

  // Dolly with the car at a fraction of its speed, keeping the nose in frame.
  // Use absolute travel so the tires never slip, even after a suspended tab.
  function dispatch(ms) {
    const u = mode === 'done' ? 1 : clamp((ms - departureAt - 320) / 3100, 0, 1)
    const t = ease(u)
    const distance = t * 5.6
    rollCar(cell.car, distance)
    cell.shadows.position.z = distance
    const portrait = camera.aspect < 1.14
    camera.position.z = portrait ? 8.9 + t * 3.45 : VIEWS.dispatch[0][2] + t * 1.95
    target.z = distance
    camera.lookAt(target)
    if (u === 1 && departureAt !== null) {
      departureAt = null
      if (mode !== 'done') onArrival()
    }
  }

  function motion(dt) {
    if (pending) {
      const q = pending
      q.u = q.duration ? Math.min(1, q.u + dt / q.duration) : 1
      const u = ease(q.u)
      camera.position.lerpVectors(from, q.eye, u)
      camera.position.y += 4 * u * (1 - u) * q.arch
      camera.fov = q.fov + (q.angle - q.fov) * u
      camera.updateProjectionMatrix()
      target.lerpVectors(startLook, q.aim, u)
      camera.lookAt(target)
      if (q.u === 1) pending = null
      return
    }
    if (mode === 'home') {
      if (reduced || frozen) return
      const f = 1 - Math.exp(-3.4 * dt)
      gaze.lerp(pad, f)
      const [p] = VIEWS[active]
      const base = camera.aspect < 1.14 ? -1.06 : p[0]
      if (active === 'home') {
        camera.position.x = base + Math.sin(time * 0.19) * 0.195 + gaze.x * 0.21
        camera.position.y = (camera.aspect < 1.14 ? 2.34 : p[1]) + Math.cos(time * 0.32) * 0.045 - gaze.y * 0.08
        camera.lookAt(target)
      }
      return
    }
    if (mode !== 'explore') return
    const key = (k) => (held.has(k) ? 1 : 0)
    const speed = dt * (held.has('shift') ? 4.65 : 2.43)
    const side = (key('d') - key('a') + moveX) * speed
    const forward = (key('w') - key('s') + moveZ) * speed
    const rise = (key('e') - key('q') + moveY) * speed
    const turn = (key('arrowleft') - key('arrowright')) * dt * 1.4
    const tilt = (key('arrowup') - key('arrowdown')) * dt * 1.1
    if (!(side || forward || rise || turn || tilt || dragX || dragY || zoom)) return
    camera.rotation.y += turn - dragX * 0.004
    camera.rotation.x = clamp(camera.rotation.x + tilt - dragY * 0.004, -1.54, 1.48)
    camera.rotation.z = 0
    const yaw = camera.rotation.y,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    const p = camera.position
    const x = clamp(p.x + side * c - (forward + zoom) * s, -5.4, 5.4)
    const z = clamp(p.z - side * s - (forward + zoom) * c, -10.6, 10)
    const y = clamp(p.y + rise, 0.55, 6.42)
    const clear = (x, y, z) => {
      if (Math.abs(x) < 1.14 && y < 2.12 && Math.min(Math.abs(z), Math.abs(z + 8)) < 2.57) return false
      if (
        Math.abs(Math.abs(x) - 2.85) < 0.72 &&
        y < 1.12 &&
        Math.min(Math.abs(z + 0.6), Math.abs(z + 8.6)) < 0.8
      )
        return false
      return ![anchorPoints.terminal, anchorPoints.maya, anchorPoints.luis].some(
        (p) => y < 1.92 && Math.hypot(x - p.x, z - p.z) < 0.49,
      )
    }
    if (clear(x, p.y, p.z)) p.x = x
    if (clear(p.x, p.y, z)) p.z = z
    if (clear(p.x, y, p.z)) p.y = y
    camera.getWorldDirection(target).multiplyScalar(3).add(p)
    dragX = dragY = zoom = 0
    dirty = true
  }

  function down(e) {
    if (mode !== 'explore' || scrub) return
    canvas.setPointerCapture(e.pointerId)
    scrub = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  function pointer(e) {
    if (mode === 'home') pad.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5)
    if (scrub?.id !== e.pointerId) return
    dragX += e.clientX - scrub.x
    dragY += e.clientY - scrub.y
    scrub.x = e.clientX
    scrub.y = e.clientY
  }
  function up(e) {
    if (scrub?.id === e.pointerId) scrub = null
  }
  function wheel(e) {
    if (mode === 'explore') {
      e.preventDefault()
      zoom = clamp(zoom - e.deltaY * 0.003, -0.5, 0.5)
    }
  }
  function keydown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || mode !== 'explore' || e.target.matches('input,textarea,select'))
      return
    const k = e.key.toLowerCase()
    if (
      ['a', 'w', 's', 'd', 'e', 'q', 'shift', 'arrowright', 'arrowleft', 'arrowup', 'arrowdown'].includes(k)
    ) {
      e.preventDefault()
      held.add(k)
    }
  }
  const keyup = (e) => held.delete(e.key.toLowerCase())
  const blur = () => {
    held.clear()
    moveX = moveY = moveZ = 0
    scrub = null
  }

  const listeners = [
    [window, 'resize', resize],
    [window, 'keydown', keydown],
    [window, 'keyup', keyup],
    [window, 'blur', blur],
    [canvas, 'pointerdown', down],
    [window, 'pointermove', pointer],
    [canvas, 'lostpointercapture', up],
    [canvas, 'wheel', wheel],
  ]
  listeners.forEach(([node, name, fn]) => node.addEventListener(name, fn))
  function tick(ms) {
    frame = requestAnimationFrame(tick)
    if (document.hidden || (ms - prev < 1000 / 61 && !dirty)) return
    const dt = Math.min(0.06, (ms - prev) / 1000)
    prev = ms
    if (!frozen && !reduced) time += dt
    const animate = !frozen && !reduced
    const tweening = !!pending
    motion(dt)
    if (!dirty && !tweening && !animate) return
    if (active === 'dispatch') dispatch(ms)
    if (time - lastMonitor > 0.115 || dirty) {
      drawMonitor(cell.hmi, time, stats.title, stats.status, stats.values)
      lastMonitor = time
    }
    for (const bot of cell.robots) bot.update(time)
    for (const person of cell.people) person.update(time)
    effects(time, stats.status === 'PASS')
    renderer.render(scene, camera)
    updateLabels(camera, host)
    dirty = false
  }
  resize()
  tick(performance.now())
  return {
    view: switchView,
    refresh() {
      dirty = true
    },
    setData(data) {
      stats = data
      dirty = true
    },
    freeze(on) {
      frozen = on
      dirty = true
    },
    move(x, z, y = 0) {
      moveX = x
      moveZ = z
      moveY = y
    },
    snapshot() {
      renderer.render(scene, camera)
      return canvas.toDataURL('image/png')
    },
    destroy() {
      cancelAnimationFrame(frame)
      listeners.forEach(([node, name, fn]) => node.removeEventListener(name, fn))
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
        if (o.isInstancedMesh) o.dispose()
      })
      env.dispose()
      renderer.dispose()
    },
  }
}
