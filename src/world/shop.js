import * as T from 'three'

const pi = Math.PI,
  half = pi / 2
const boxShape = new T.BoxGeometry(),
  pipeShape = new T.CylinderGeometry(0.5, 0.5, 1, 16)
const colors = new Map()
function metal(c) {
  if (c.isMaterial) return c
  if (!colors.has(c)) colors.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.46, metalness: 0.37 }))
  return colors.get(c)
}
const lit = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false })
const steel = 0x8793a2,
  dark = 0x272e38,
  white = 0xe1e6e9,
  red = 0xc0212c,
  yellow = 0xf1a224,
  black = 0x10141a
const fluorescent = lit(0xf4fbff),
  ice = lit(0xa8e7ff),
  alarm = lit(0xff302c),
  green = lit(0x4bffc5)
const chrome = new T.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.23, metalness: 0.86 })

function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// The shell is a few large instance batches, not a draw call per bolt.
function workshop(scene) {
  const batches = new Map()
  const o = new T.Object3D()
  function add(geom, c, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0) {
    const mat = metal(c),
      key = mat.uuid + geom.uuid
    if (!batches.has(key)) batches.set(key, { geom, mat, transforms: [] })
    o.position.set(x, y, z)
    o.rotation.set(rx, ry, rz, 'YXZ')
    o.scale.set(w, h, d)
    o.updateMatrix()
    batches.get(key).transforms.push(o.matrix.clone())
  }
  const box = (...a) => add(boxShape, ...a)
  const pipe = (c, x, y, z, r, h, rz = 0, rx = 0) => add(pipeShape, c, x, y, z, r * 2, h, r * 2, rz, rx)
  function finish() {
    for (const { geom, mat, transforms } of batches.values()) {
      const mesh = new T.InstancedMesh(geom, mat, transforms.length)
      transforms.forEach((m, i) => mesh.setMatrixAt(i, m))
      scene.add(mesh)
    }
  }
  return { box, pipe, finish }
}

const plane = new T.PlaneGeometry()
function decal(parent, material, x, y, z, w, h, ry = 0, rx = 0) {
  const m = new T.Mesh(plane, material)
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, 0, 'YXZ')
  m.scale.set(w, h, 1)
  parent.add(m)
  return m
}
const signs = new Map()
function sign(scene, text, x, y, z, w, h, ry = 0, bg = '#131b25', fg = 'white', rx = 0) {
  const key = [text, w / h, bg, fg].join(':')
  if (!signs.has(key)) {
    const map = texture(Math.round((192 * w) / h), 192, (g, width, height) => {
      if (bg) {
        g.fillStyle = bg
        g.fillRect(0, 0, width, height)
      }
      g.fillStyle = fg
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = 'bold 118px Arial, sans-serif'
      g.fillText(text, width / 2, height * 0.536, width * 0.88)
    })
    signs.set(key, new T.MeshBasicMaterial({ map, transparent: !bg, toneMapped: false }))
  }
  return decal(scene, signs.get(key), x, y, z, w, h, ry, rx)
}

// Soft contact falloff beneath the skid, operators and caster wheels.
const soft = () =>
  texture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'white')
    g.addColorStop(0.42, 'rgba(255,255,255,.66)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
let blob
export function contact(scene, x, z, w, d, y = 0.012, opacity = 0.9) {
  const mat = new T.MeshBasicMaterial({
    map: (blob ??= soft()),
    color: 0x010208,
    transparent: true,
    depthWrite: false,
    opacity,
  })
  return decal(scene, mat, x, y, z, w, d, 0, -half)
}
function floor(scene) {
  const map = texture(512, 512, (ctx, w, h) => {
    const buf = ctx.createImageData(w, h)
    let seed = 4
    for (let p = 0; p < w * h; p++) {
      seed = (1664525 * seed + 1013904223) >>> 0
      const edge = p % w < 2 || Math.floor(p / w) < 2
      const v = (edge ? 54 : 89) + (seed / 4294967296) * 12
      buf.data.set([v, v + 4, v + 9, 255], p * 4)
    }
    ctx.putImageData(buf, 0, 0)
  })
  map.repeat.set(14, 23)
  map.wrapS = map.wrapT = T.RepeatWrapping
  const mat = new T.MeshStandardMaterial({ map, roughness: 0.34, metalness: 0.26, envMapIntensity: 0.5 })
  decal(scene, mat, 0, 0, -7, 42, 69, 0, -half).receiveShadow = true
}

// Bright overhead softboxes reflect as long stripes across the automotive paint.
export function lights(scene, renderer) {
  const env = new T.Scene()
  env.background = new T.Color(0x434d5a)
  function panel(x, y, z, w, h, d, c, intensity) {
    const m = new T.Mesh(
      boxShape,
      new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(intensity), side: T.DoubleSide }),
    )
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    env.add(m)
  }
  panel(0, -3, 0, 40, 0.1, 40, 0x7e8588, 0.6)
  panel(0, 6, 0, 40, 0.1, 40, 0x272c39, 1)
  for (let s of [-1, 1]) {
    for (let x of [1, 2.6, 5, 7]) panel(s * x, 5, 0, 0.43, 0.13, 28, 0xdbecff, 6)
    panel(s * 10, 2, 0, 0.1, 1, 35, 0xeffaff, 3.5)
    panel(s * 6, 0, -1, 0.12, 3, 1.5, 0xe02323, 1.3)
    panel(0, 2, s * 9, 6, 2, 0.1, 0xffeadc, 1.5)
    panel(0, 0.3, s * 9, 12, 0.3, 0.1, 0xe4f8ff, 2)
  }
  const pm = new T.PMREMGenerator(renderer)
  const target = pm.fromScene(env, 0.015, 0.1, 50)
  scene.environment = target.texture
  scene.environmentIntensity = 0.61
  env.children.forEach((c) => c.material.dispose())
  pm.dispose()
  const add = (color, strength, x, y, z) => {
    const l = new T.DirectionalLight(color, strength)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  scene.add(new T.HemisphereLight(0xdcf2ff, 0x52668b, 0.27))
  const key = add(0xf4fbff, 2.09, -2.4, 6, 2.4)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.2, far: 16 })
  const pixels = innerWidth < 800 ? 1024 : 2048
  key.shadow.mapSize.set(pixels, pixels)
  key.shadow.normalBias = 0.017
  key.shadow.bias = -0.00009
  add(0xb1dfff, 1.75, 3, 4, -6)
  add(0xffe3c3, 0.31, 5, 2, 3)
  const kicker = new T.PointLight(0xff3722, 13, 5)
  kicker.position.set(2.7, 2.1, -1.9)
  scene.add(kicker)
  scene.background = new T.Color(0x273646)
  scene.fog = new T.FogExp2(0x304255, 0.048)
  return target
}

export function buildShop(scene) {
  const { box, pipe, finish } = workshop(scene)
  floor(scene)
  // High bay skin, expansion joints, box columns, ring mains, maintenance galleries.
  box(dark, 0, 8.75, -7, 39, 0.18, 58)
  for (const s of [-1, 1]) {
    box(steel, 0, 4.45, -7 + 28.5 * s, 38, 8.9, 0.25)
    box(steel, 18.4 * s, 4.45, -7, 0.2, 8.9, 57)
    box(white, 17.9 * s, 3, -7, 0.2, 3.9, 56)
    box(red, 17.7 * s, 4.6, -7, 0.24, 0.45, 57)
    for (let z = -34; z <= 20; z += 2) {
      box(white, 17.85 * s, 6.2, z, 0.25, 2, 1.87)
      box(ice, 17.7 * s, 6.48, z, 0.06, 0.58, 1.84)
    }
    for (let i = 0; i < 6; i++)
      pipe(
        [steel, red, steel, white, steel, dark][i],
        s * (5.7 + i * 0.44),
        7.55,
        -7,
        0.1 + (i % 3) * 0.042,
        56,
        0,
        half,
      )
    for (const x of [1.8, 4, 8, 11, 14]) {
      box(steel, x * s, 7.25, -7, 0.16, 0.33, 56)
      box(dark, x * s, 6.89, -7, 0.2, 0.12, 56)
      for (let z = -32; z < 22; z += 5) {
        box(dark, x * s, 6.68, z, 0.33, 0.15, 4.45)
        box(fluorescent, x * s, 6.6, z, 0.27, 0.08, 4.24)
        for (let t of [-1, 1]) pipe(steel, x * s, 6.85, z + t * 1.82, 0.016, 0.57)
      }
    }
    for (let z = -32; z < 22; z += 6) {
      for (const x of [6.65, 15]) {
        box(white, x * s, 3.83, z, 0.37, 7.66, 0.42)
        box(dark, x * s, 0.38, z, 0.5, 0.76, 0.52)
        box(yellow, x * s, 0.52, z, 0.54, 0.29, 0.55)
        box(red, x * s, 4.22, z, 0.405, 0.25, 0.46)
        box(steel, x * s, 7.14, z, 1.54, 0.85, 0.3)
      }
    }
  }
  for (let z = -34; z <= 21; z += 3) {
    box(steel, 0, 7.87, z, 37, 0.37, 0.18)
    for (let j = -17; j < 18; j += 1.55) {
      box(steel, j, 7.95, z, 0.11, 1.77, 0.11, (Math.round(j / 1.55) % 2 ? 1 : -1) * 1.05)
    }
    box(steel, 0, 8.43, z, 37, 0.1, 0.2)
    pipe(chrome, 0, 7.38, z + 0.29, 0.07, 36, half)
  }

  // Roller beds and approach markings. Centre lane stops at the inspection exit.
  for (const axis of [0, -10.7, 10.7]) {
    const end = axis ? 15 : 9
    const len = end + 34
    box(dark, axis, 0.075, end - len / 2, 2.72, 0.15, len)
    box(steel, axis, 0.155, end - len / 2, 1.44, 0.015, len)
    for (const s of [-1, 1]) {
      box(chrome, axis + 1.32 * s, 0.16, end - len / 2, 0.062, 0.08, len)
      box(yellow, axis + 1.4 * s, 0.011, end - len / 2, 0.08, 0.005, len)
      box(white, axis + 4.24 * s, 0.009, -7, 0.1, 0.01, 55)
      box(yellow, axis + 4.4 * s, 0.009, -7, 0.044, 0.01, 55)
      for (let z = -33.85; z < end; z += 0.19) {
        pipe(chrome, axis + 1.005 * s, 0.12, z, 0.076, 0.55, half)
      }
      for (let z = -33.5; z < end; z += 0.75) {
        box(black, axis + 0.71 * s, 0.175, z, 0.09, 0.03, 0.5)
        box(steel, axis + 1.31 * s, 0.203, z, 0.05, 0.017, 0.25)
      }
    }
    for (let z = -33; z < end; z += 1.16) {
      box(black, axis, 0.165, z, 1.37, 0.003, 0.018)
      box(yellow, axis, 0.17, z, 0.19, 0.008, 0.031)
    }
    for (let z = -28; z <= 12; z += 8) {
      if (z > end + 0.05) continue
      for (let s of [-1, 1]) {
        const x = axis + s * 2.85
        box(dark, x, 0.075, z - 4.6, 1.38, 0.15, 1.54)
        box(steel, x, 0.145, z - 4.6, 1.3, 0.08, 1.42)
        for (let i = -3; i < 4; i++) {
          box(yellow, x + i * 0.16, 0.19, z - 3.93, 0.092, 0.008, 0.147, 0, 0, -0.52)
        }
        for (let j of [-1, 1]) {
          box(white, axis + 1.95 * s, 2.12, z - 7 + j * 0.25, 0.12, 4.24, 0.15)
        }
        box(steel, axis + 1.95 * s, 2, z - 7, 0.18, 4, 0.34)
        box(fluorescent, axis + 1.95 * s, 2.13, z - 6.78, 0.1, 3.64, 0.042)
        box(yellow, axis + 1.95 * s, 0.49, z - 7, 0.23, 0.013 + 0.9, 0.56)
        box(dark, axis + 1.95 * s, 0.2, z - 7, 0.236, 0.12, 0.57)
      }
      box(white, axis, 4.12, z - 7, 4.15, 0.4, 0.68)
      box(fluorescent, axis, 3.9, z - 7, 3.7, 0.058, 0.48)
      box(ice, axis, 4.1, z - 6.64, 3.42, 0.065, 0.023)
    }
  }

  // Raised service deck, cable tray, guard rails and physical bay signage.
  for (const s of [-1, 1]) {
    const x = s * 6.4
    for (let z = -32; z <= 18; z += 2) {
      box(dark, x, 4.54, z, 1.84, 0.22, 2)
      box(white, x, 4.73, z, 1.91, 0.16, 2)
      for (const a of [-1, 1]) {
        pipe(yellow, x + 0.89 * a, 5.31, z, 0.029, 1.06)
        pipe(yellow, x + 0.89 * a, 5.83, z, 0.035, 2, 0, half)
        pipe(yellow, x + 0.89 * a, 5.29, z, 0.023, 2, 0, half)
      }
      if (z % 4 === 0) box(fluorescent, x, 4.4, z, 0.21, 0.043, 1.81)
    }
    for (let z = -32; z <= 12; z += 8) {
      // Side cell barriers: powder-coated piers, mesh and warning stripes.
      for (let j = 0; j < 4; j++) {
        const p = z + j * 1.42 - 1.05
        pipe(yellow, s * 3.98, 0.63, p, 0.054, 1.21)
        box(dark, s * 3.98, 0.06, p, 0.29, 0.12, 0.29)
        if (j === 3) continue
        for (const y of [0.57, 1.22]) pipe(yellow, s * 3.98, y, p + 0.71, 0.047, 1.42, 0, half)
        for (let i = 1; i < 7; i++) pipe(dark, s * 3.98, 0.89, p + i * 0.2, 0.009, 0.64)
      }
      const a = 5.83 * s
      box(white, a, 1, z, 1.04, 1.96, 1.52)
      for (const f of [-1, 1]) {
        box(steel, a, 1, z + f * 0.77, 0.97, 1.84, 0.015)
        box(dark, a - s * 0.32, 1.27, z + f * 0.81, 0.042, 0.32, 0.042)
      }
      box(black, a, 0.09, z, 1.11, 0.17, 1.63)
      for (let i = 0; i < 5; i++) box(dark, a, 0.4 + i * 0.068, z + 0.79, 0.5, 0.027, 0.019)
      box(red, a, 1.95, z, 0.83, 0.08, 1.68)
      pipe(chrome, a, 2.22, z, 0.026, 0.58)
      pipe(green, a, 2.5, z, 0.066, 0.138)
      pipe(alarm, a, 2.65, z, 0.066, 0.115)
      for (let j = 0; j < 3; j++) {
        const b = 11 * s
        box(dark, b, 0.5 + j * 0.98, z + 2.5, 6, 0.08, 1.42)
        for (let k = -2; k <= 2; k++) {
          box(j === 1 ? steel : dark, b + k * 1.13, 0.97 + j * 0.98, z + 2.5, 1.04, 0.71, 1.19)
          box(white, b + k * 1.13, 0.99 + j * 0.98, z + 3.106, 0.43, 0.18, 0.015)
          box(red, b + k * 1.13, 0.63 + j * 0.98, z + 3.108, 0.96, 0.05, 0.015)
        }
      }
    }
  }
  // Front truss number, rear display and lane identification.
  for (let z = -27, n = 1; z <= -3; z += 8, n++) {
    const focus = n === 4
    const s = String(n).padStart(2, '0')
    box(dark, 0, 4.61, z, 4.14, 0.83, 0.59)
    box(red, -1.57, 4.61, z + 0.312, 0.99, 0.82, 0.08)
    sign(scene, s, -1.57, 4.61, z + 0.357, 0.93, 0.71, 0, '#cb1628')
    sign(scene, ['BODY', 'CLOSURES', 'TRIM', 'FINAL INSPECTION'][n - 1], 0.47, 4.61, z + 0.31, 2.87, 0.52)
    for (const x of [-1.7, 1.7]) pipe(steel, x, 5.75, z, 0.048, 2)
    if (focus) {
      sign(scene, '04', 4.25, 3.77, -1.75, 1.24, 1.08, -0.37, '#d92330')
      box(black, 4.274, 3.77, -1.819, 1.32, 1.19, 0.12, 0, 0, -0.37)
      pipe(dark, 4.3, 2.04, -1.86, 0.052, 4.52)
      pipe(steel, 4.3, 5.41, -1.86, 0.03, 2.33)
      sign(scene, '04', -6.64, 3.17, 0.26, 0.98, 0.84, 0, '#ce1e2e')
      box(dark, -6.64, 3.17, 0.19, 1.1, 1, 0.11)
    }
  }
  for (const side of [-1, 1]) {
    for (let z of [-9, 6, 15]) {
      const x = 8.48 * side
      box(black, x, 4.19, z, 5.75, 1.52, 0.22, 0, 0, -side * half)
      sign(scene, 'T  E  S  L  A', x - 0.12 * side, 4.19, z, 5.52, 1.38, -side * half, '#0b1016')
      for (const f of [-1, 1]) pipe(steel, x, 5.93, z + f * 1.91, 0.035, 2.3)
    }
  }
  box(dark, 0, 4.21, 11.6, 8, 1.92, 0.17)
  sign(scene, 'T  E  S  L  A', 0, 4.21, 11.5, 7.87, 1.76, pi, '#0f161c')
  for (let i of [-1, 1]) {
    pipe(steel, i * 3, 5.97, 11.6, 0.044, 2.24)
    sign(scene, '04', i * 2.38, 0.023, 3.61, 1.05, 0.91, 0, '', '#fff3c4', -half)
    // Tool cabinets and protective bollards alongside the operator station.
    const x = i * 3.71
    box(black, x, 0.12, 1.41, 1.15, 0.22, 0.55)
    box(red, x, 0.63, 1.41, 1.22, 0.86, 0.6)
    box(black, x, 1.1, 1.41, 1.26, 0.085, 0.69)
    for (let j = 0; j < 5; j++) {
      box(dark, x, 0.31 + j * 0.151, 1.72, 1.08, 0.128, 0.024)
      box(chrome, x, 0.341 + j * 0.151, 1.75, 1, 0.03, 0.025)
    }
    for (let j of [-1, 1]) {
      const z = 5.88 + j * 0.74
      pipe(yellow, x, 0.49, z, 0.09, 0.96)
      pipe(black, x, 0.67, z, 0.093, 0.135)
      pipe(dark, x, 0.037, z, 0.168, 0.074)
    }
    for (let z = -15; z <= 15; z += 0.68) box(white, 4.95 * i, 0.01, z, 0.073, 0.008, 0.31)
  }
  finish()
}

export function monitor(scene) {
  const group = new T.Group()
  group.position.set(1.98, 0, 1.02)
  group.rotation.y = -0.51
  scene.add(group)
  const { box, pipe, finish } = workshop(group)
  box(dark, 0, 0.055, 0, 0.57, 0.105, 0.51)
  box(steel, 0, 0.87, 0, 0.15, 1.74, 0.14)
  box(dark, 0, 1.44, 0, 1.04, 0.706, 0.115)
  box(steel, 0, 1.44, 0.061, 1.012, 0.676, 0.03)
  box(black, 0, 1.44, 0.079, 0.97, 0.65, 0.017)
  box(white, 0, 1, 0, 0.98, 0.155, 0.24)
  box(yellow, 0.327, 1, 0.131, 0.176, 0.145, 0.058)
  pipe(red, 0.327, 1, 0.184, 0.054, 0.08, 0, half)
  for (let i = 0; i < 3; i++) pipe([green, black, ice][i], -0.37 + i * 0.112, 1, 0.136, 0.026, 0.05, 0, half)
  pipe(steel, 0.39, 1.93, 0, 0.027, 0.42)
  pipe(black, 0.39, 2.16, 0, 0.063, 0.29)
  pipe(new T.MeshBasicMaterial({ color: 0x853315 }), 0.39, 2.13, 0, 0.065, 0.086)
  finish()
  const lamp = lit(0xff3c28)
  const lens = new T.Mesh(pipeShape, lamp)
  lens.position.set(0.39, 2.24, 0)
  lens.scale.set(0.133, 0.109, 0.133)
  group.add(lens)
  const map = texture(760, 490, () => {})
  const g = map.image.getContext('2d')
  decal(group, new T.MeshBasicMaterial({ map, toneMapped: false }), 0, 1.44, 0.09, 0.935, 0.606)
  contact(scene, 1.98, 1.02, 1.22, 1.1)
  return { group, lamp, map, g }
}

export function drawMonitor({ g, map, lamp }, t, title, status, values) {
  const clear = status === 'PASS'
  const color = clear ? '#46edb6' : '#ff7045'
  lamp.color.set(clear ? 0x21ef9a : Math.sin(t * 5) > 0.35 ? 0xff3e2a : 0x7b1d0c)
  g.fillStyle = '#070f16'
  g.fillRect(0, 0, 760, 490)
  g.fillStyle = '#203042'
  g.fillRect(0, 0, 760, 65)
  g.textBaseline = 'middle'
  g.font = 'bold 28px monospace'
  g.fillStyle = '#fff'
  g.fillText('T E S L A   /   ' + title.toUpperCase(), 21, 34, 530)
  g.fillStyle = color
  g.fillText(status, 612, 34, 125)
  values.forEach(([name, val], i) => {
    const y = 90 + i * 130
    g.fillStyle = ['#56e6c5', '#73ceff', color][i]
    g.fillText(name, 26, y + 12, 360)
    g.strokeStyle = '#263341'
    g.lineWidth = 1
    for (let j = 0; j < 11; j++) g.strokeRect(27 + j * 40, y + 40, 40, 48)
    g.strokeStyle = g.fillStyle
    g.beginPath()
    for (let x = 0; x < 440; x += 2) {
      const a = (x / 39 + t) * 3
      g.lineTo(x + 27, y + 65 - Math.sin(a * 0.26) * 11 - Math.cos(a * 2) * 4)
    }
    g.lineWidth = 3
    g.stroke()
    g.font = 'bold 44px monospace'
    g.fillText(val, 505, y + 45, 218)
    g.font = 'bold 28px monospace'
  })
  map.needsUpdate = true
}
