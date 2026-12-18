import * as THREE from 'three'

// Dimensions in metres. The skinned surfaces share a longitudinal station
// coordinate: positive Z is the nose, and the wheel contact plane is Y = 0.
const front = 2.12
const rear = -2.2
const axles = [-1.45, 1.44]
const radius = 0.368
const sides = [-1, 1]
const { sin, cos, abs, sqrt, PI, max, min } = Math
const tau = PI * 2
const mix = (a, b, t) => a + (b - a) * t
const clamp = (t) => min(1, max(0, t))
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const bump = (t) => Math.exp(-t * t)

// Cubic profile with horizontal tangents at peaks, so a highlight can bend
// around a wheel or a shoulder without overshooting the control stations.
function profile(points) {
  const last = points.length - 1
  const slope = (i) => (points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0])
  const tangents = points.map((_, i) => {
    if (i === 0) return slope(0)
    if (i === last) return slope(last - 1)
    const a = slope(i - 1),
      b = slope(i)
    return a * b > 0 ? (2 * a * b) / (a + b) : 0
  })
  return (x) => {
    if (x <= points[0][0]) return points[0][1]
    if (x >= points[last][0]) return points[last][1]
    let i = 0
    while (x > points[i + 1][0]) i++
    const [x0, y0] = points[i],
      [x1, y1] = points[i + 1]
    const dx = x1 - x0,
      t = (x - x0) / dx
    return mix(y0, y1, t * t * (3 - 2 * t)) + t * (1 - t) * dx * ((1 - t) * tangents[i] - t * tangents[i + 1])
  }
}

const width = profile([
  [rear, 0.817],
  [-2.1, 0.889],
  [-1.91, 0.933],
  [-1.52, 0.944],
  [-1.15, 0.936],
  [-0.65, 0.918],
  [0, 0.911],
  [0.62, 0.913],
  [1.14, 0.923],
  [1.45, 0.931],
  [1.8, 0.916],
  [2.01, 0.88],
  [front, 0.814],
])
const shoulder = profile([
  [rear, 1.055],
  [-2.02, 1.082],
  [-1.67, 1.105],
  [-1.32, 1.087],
  [-0.77, 1.038],
  [-0.15, 1.001],
  [0.68, 0.963],
  [1.2, 0.949],
  [1.47, 0.934],
  [1.82, 0.877],
  [2.01, 0.816],
  [front, 0.775],
])
const crown = profile([
  [rear, 1.136],
  [-1.99, 1.12],
  [-1.8, 1.129],
  [-0.55, 1.054],
  [0.65, 1.014],
  [1.02, 0.985],
  [1.35, 0.923],
  [1.85, 0.83],
  [front, 0.787],
])
const wall = profile([
  [0, 0],
  [0.039, 0.015],
  [0.076, 0.019],
  [0.11, 0.017],
  [0.14, 0.013],
  [0.23, 0.006],
  [0.49, -0.003],
  [0.67, -0.004],
  [0.79, -0.016],
  [0.835, -0.005],
  [0.89, 0.003],
  [0.965, -0.003],
  [1, -0.019],
])
const detailRows = [
  0, 0.025, 0.048, 0.073, 0.091, 0.13, 0.18, 0.25, 0.36, 0.48, 0.59, 0.68, 0.749, 0.78, 0.8, 0.837, 0.88, 0.907,
  0.946, 0.98, 1,
]
const rocker = (s) => 0.18 + 0.047 * smooth((abs(s) - 1.76) / 0.47)
const endRoll = (s) => 0.254 * smooth((s - 1.42) / 0.7) - 0.161 * smooth((-s - 1.61) / 0.59)

function top(u, s) {
  const w = abs(u)
  const arch = bump((w - 0.837) / 0.14)
  const crease = bump((w - 0.688) / 0.056)
  const relief = 0.019 * (arch - w ** 12 * bump(0.163 / 0.14)) - 0.012 * crease
  const fender = smooth((s - 0.61) / 0.72) * (1 - 0.82 * smooth((s - 1.8) / 0.32))
  const y =
    mix(crown(s), shoulder(s), w ** 3.6) +
    fender * (0.035 * sin(PI * w) * (w - 0.48) + relief) +
    (0.022 + 0.025 * bump((s + 1.55) / 0.65)) * sin(PI * w ** 6)
  return [u * width(s), y, s + endRoll(s) * (1 - w ** 3.2)]
}

function archHeight(s) {
  const d = min(abs(s - axles[0]), abs(s - axles[1]))
  if (d <= 0.411) return radius + sqrt(0.411 ** 2 - d ** 2)
  return mix(radius, rocker(s), clamp((d - 0.411) / 0.016))
}

function sidePoint(sign, s, v) {
  const y = mix(shoulder(s), rocker(s), v)
  const d = min(abs(s - axles[0]), abs(s - axles[1]))
  const flare = 0.024 * bump((Math.hypot(d, max(0, y - radius)) - 0.407) / 0.105)
  return [sign * (width(s) + wall(v) + flare * smooth(v * 8)), y, s]
}

const sideAt = (sign, s, y) => sidePoint(sign, s, clamp((shoulder(s) - y) / (shoulder(s) - rocker(s))))

const bumper = profile([
  [0, 0],
  [0.025, 0.005],
  [0.092, 0.004],
  [0.161, -0.011],
  [0.245, 0.011],
  [0.358, 0.015],
  [0.5, 0.007],
  [0.64, -0.009],
  [0.78, -0.054],
  [0.87, -0.089],
  [0.95, -0.084],
  [1, -0.13],
])

function face(sign, u, v, offset = 0) {
  const s = sign > 0 ? front : rear
  const [x, y] = sidePoint(1, s, v)
  const [, yt, z] = top(u, s)
  const depth = bumper(v) * (sign > 0 ? 1 : 1.42)
  return [u * x, y + (yt - shoulder(s)) * (1 - v), z + sign * (offset + depth * (1 - abs(u) ** 6))]
}

// Collect parametric patches by finish, one draw call per finish per group.
// Indexed patches retain smooth surface normals.
function paintShop() {
  const batches = new Map()
  function patch(material, cols, rows, position, reverse = false) {
    if (!batches.has(material)) batches.set(material, { xyz: [], triangles: [] })
    const { xyz, triangles } = batches.get(material)
    // Reuse collapsed rows below the wheel-arch cut, and the pole at
    // either end of each mirror. Avoid undefined normals at degenerate faces.
    const rowsAbove = new Int32Array(cols + 1)
    for (let j = 0; j <= rows; j++) {
      let a = -1,
        c = -1
      for (let i = 0; i <= cols; i++) {
        const [x, y, z] = position(i / cols, j / rows, i, j)
        const b = rowsAbove[i]
        const matches = (k) => abs(x - xyz[3 * k]) + abs(y - xyz[3 * k + 1]) + abs(z - xyz[3 * k + 2]) < 1e-7
        let d
        if (j && matches(b)) d = b
        else if (i && matches(c)) d = c
        else {
          d = xyz.length / 3
          xyz.push(x, y, z)
        }
        rowsAbove[i] = d
        if (i && j && b !== c) {
          if (a !== b && a !== c) triangles.push(a, reverse ? c : b, reverse ? b : c)
          if (d !== b && d !== c) triangles.push(c, reverse ? d : b, reverse ? b : d)
        }
        a = b
        c = d
      }
    }
  }

  // A low-segment extruded trim bead, oriented with an approximate
  // surface normal. The tangent is calculated from the sampled centreline.
  function bead(material, steps, thickness, position, normal, facets = 4) {
    const pts = Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector3(...position(i / steps)))
    const n = new THREE.Vector3(...normal)
    const frame = pts.map((p, i) => {
      const t = pts[min(steps, i + 1)]
        .clone()
        .sub(pts[max(0, i - 1)])
        .normalize()
      const a = n.clone().cross(t).normalize().multiplyScalar(thickness)
      const b = t.clone().cross(a)
      return { p, a, b }
    })
    patch(
      material,
      steps,
      facets,
      (_, v, i) => {
        const { p, a, b } = frame[i]
        return p
          .clone()
          .addScaledVector(a, cos(v * tau))
          .addScaledVector(b, sin(v * tau))
          .toArray()
      },
      true,
    )
  }

  function finish() {
    const car = new THREE.Group()
    car.name = 'Model Y'
    for (const [material, { xyz, triangles }] of batches) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
      geometry.setIndex(triangles)
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      const mesh = new THREE.Mesh(geometry, material)
      mesh.name = material.name
      mesh.castShadow = true
      mesh.receiveShadow = true
      car.add(mesh)
    }
    return car
  }
  return { patch, bead, finish }
}

function finishes(color) {
  const metal = (name, color, metalness, roughness) =>
    new THREE.MeshStandardMaterial({ name, color, metalness, roughness })
  const lamp = (name, color, emissiveIntensity) =>
    new THREE.MeshStandardMaterial({
      name,
      color,
      emissive: color,
      emissiveIntensity,
      metalness: 0.2,
      roughness: 0.17,
    })
  return {
    paint: new THREE.MeshPhysicalMaterial({
      name: 'Multicoat paint',
      color,
      metalness: 0.5,
      roughness: 0.28,
      clearcoat: 0.96,
      clearcoatRoughness: 0.14,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      name: 'Solar glass',
      color: 0x10222e,
      metalness: 0.42,
      roughness: 0.115,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.07,
    }),
    piano: metal('Gloss black', 0x090d12, 0.38, 0.18),
    trim: metal('Wheel arch and sill trim', 0x202328, 0.18, 0.56),
    seam: metal('Panel gaps', 0x0a0c10, 0.07, 0.6),
    rubber: metal('Tires', 0x17181a, 0.03, 0.77),
    spoke: metal('Satin graphite', 0x393e45, 0.73, 0.32),
    bright: metal('Machined alloy', 0xb4bcc2, 0.82, 0.27),
    lens: metal('Smoked headlamp lenses', 0x1c2c3c, 0.57, 0.12),
    led: lamp('Daytime running lights', 0xc8edff, 3.8),
    red: lamp('Tail lights', 0xff1025, 2.25),
    amber: lamp('Reflectors', 0xe05015, 0.5),
  }
}

function bodyShell({ patch, bead }, m) {
  const ss = Array.from({ length: 59 }, (_, i) => mix(rear, front, i / 58))
  for (const axle of axles) {
    ss.push(axle - 0.427, axle + 0.427)
    for (let i = 0; i <= 32; i++) ss.push(axle + 0.411 * cos((PI * i) / 32))
  }
  ss.sort((a, b) => a - b)
  patch(m.paint, 44, 55, (u, t) => top(2 * u - 1, mix(rear, front, t)), true)
  for (const sign of sides) {
    patch(
      m.paint,
      ss.length - 1,
      detailRows.length - 1,
      (_, __, i, j) => {
        const s = ss[i]
        const end = (shoulder(s) - archHeight(s)) / (shoulder(s) - rocker(s))
        return sidePoint(sign, s, min(detailRows[j], end))
      },
      sign < 0,
    )

    // Recessed wheel wells, framed with fine, contrasting arch cladding.
    const sill = (s, h, offset) => {
      const pt = sideAt(sign, s, h)
      pt[0] += sign * offset
      return pt
    }
    for (const axle of axles) {
      const arc = (u, r) => {
        if (u < 0) return [axle - r + u * 0.016, radius + u * (radius - rocker(axle - r))]
        if (u > 1) return [axle + r + (u - 1) * 0.016, radius - (u - 1) * (radius - rocker(axle + r))]
        return [axle - cos(PI * u) * r, radius + sin(PI * u) * r]
      }
      const strip = [-1, 0, ...Array.from({ length: 34 }, (_, i) => (i + 1) / 34), 2]
      patch(
        m.trim,
        strip.length - 1,
        3,
        (_, v, i) => {
          const [s, y] = arc(strip[i], mix(0.402, 0.444, v))
          return sill(s, y, 0.004 + 0.009 * sin(PI * v))
        },
        sign > 0,
      )
      patch(
        m.seam,
        strip.length - 1,
        1,
        (_, v, i) => {
          const [s, y] = arc(strip[i], 0.403)
          const p = sill(s, y, 0.004)
          p[0] = mix(p[0], 0.586 * sign, v)
          return p
        },
        sign < 0,
      )
      patch(
        m.seam,
        32,
        1,
        (u, v) => {
          const [s, h] = arc(u, 0.41)
          return [0.587 * sign, mix(h, rocker(s), v), s]
        },
        sign < 0,
      )
    }
    for (const [a, b] of [
      [rear, axles[0] - 0.427],
      [axles[0] + 0.427, axles[1] - 0.427],
      [axles[1] + 0.427, front],
    ]) {
      patch(
        m.trim,
        16,
        3,
        (u, v) => {
          const s = mix(a, b, u)
          return sill(s, rocker(s) + 0.073 * (1 - v), 0.004 + 0.009 * sin(PI * v))
        },
        sign < 0,
      )
    }
    patch(m.paint, 44, detailRows.length - 1, (u, _, __, j) => face(sign, 2 * u - 1, detailRows[j]), sign > 0)

    // A sharp inset line separates the hood from the high front fender.
    bead(
      m.seam,
      25,
      0.0032,
      (t) => {
        const s = mix(0.875, front, t)
        const p = top(sign * mix(0.872, 0.717, smooth(t)), s)
        p[1] += 0.0015
        return p
      },
      [0, 1, 0],
    )
    bead(m.seam, 9, 0.003, (t) => top(sign * mix(0.89, 1, t), -1.895), [0, 1, 0])
  }
  patch(m.seam, 1, 1, (u, v) => [mix(-0.829, 0.829, u), 0.178, mix(-2.17, 2.1, v)])
  patch(m.trim, 1, 1, (u, v) => [mix(-0.815, 0.815, u), 0.235, mix(-2.263, 2.255, v)])
}

// Upper shell: the roof and glass run from the rear spoiler down to the cowl.
// The windscreen is swept back at its corners, not just bent across the car.
const roofY = profile([
  [-2.03, 1.105],
  [-1.92, 1.17],
  [-1.54, 1.385],
  [-1.3, 1.477],
  [-1.02, 1.56],
  [-0.72, 1.611],
  [-0.38, 1.627],
  [-0.105, 1.611],
  [0.157, 1.533],
  [0.39, 1.407],
  [0.677, 1.219],
  [0.874, 1.072],
  [1.07, 0.959],
])
const roofW = profile([
  [-2.03, 0.773],
  [-1.75, 0.733],
  [-1.38, 0.672],
  [-0.88, 0.662],
  [-0.35, 0.669],
  [0.1, 0.68],
  [0.51, 0.73],
  [0.88, 0.795],
  [1.07, 0.819],
])
const sweep = (s) => 0.092 * smooth((-s - 1.25) / 0.78) - 0.194 * smooth((s + 0.09) / 1.16)
function roof(u, s, lift = 0) {
  const z = s + sweep(s) * u * u
  const camber = 0.018 + 0.043 * smooth((roofY(s) - 1.09) / 0.4)
  const x = u * roofW(s)
  const y = roofY(s) - camber * (0.63 * u * u + 0.37 * u ** 8)
  // Blend the last few centimetres into a precise rubber-sealed edge,
  // instead of letting the windscreen intersect the hood at a jagged angle.
  const end = max(smooth((s - 0.79) / 0.28), smooth((-s - 1.82) / 0.21))
  const base = top(x / width(z), z)[1] + 0.008
  return [x, mix(max(y, base), base, end ** 3) + lift, z]
}
function cabin(sign, s, v, offset = 0) {
  const [x, y, z] = roof(1, s)
  const [xb, yb] = top(0.909, z)
  return [sign * (mix(x, xb, v) + 0.011 * sin(v * PI) + offset), mix(y, yb - 0.005, v), z]
}

function glassHouse({ patch, bead }, m) {
  patch(m.glass, 24, 40, (u, t) => roof(1.89 * u - 0.945, mix(-2.03, 1.07, t)), true)
  for (const s of [-2.03, -1.285, 0.215, 1.07]) {
    const edge = abs(s) > 1.9 || s > 1
    bead(m.piano, 32, edge ? 0.011 : 0.004, (t) => roof(1.89 * t - 0.945, s, 0.001), [0, 1, 0])
  }
  for (const sign of sides) {
    const normal = [sign, 0, 0]
    const station = (t) => mix(-2.03, 1.07, t)
    patch(m.paint, 5, 40, (u, v) => roof(sign * mix(0.946, 1, u), station(v)), sign > 0)
    bead(m.piano, 40, 0.008, (t) => roof(sign * 0.944, station(t), 0.001), [0, 1, 0])
    patch(m.paint, 48, 5, (u, v) => cabin(sign, station(u), v), sign < 0)

    const window = (s, v, offset = 0.007) => {
      const tail = smooth((-s - 1.06) / 0.57)
      const tip = smooth((s - 0.55) / 0.38)
      const upper = 0.088 + 0.216 * tail + 0.373 * tip
      const lower = 0.99 - 0.685 * tail - 0.524 * tip
      return cabin(sign, s, mix(upper, lower, v), offset)
    }
    const glassS = (u) => mix(-1.63, 0.93, u)
    patch(m.glass, 48, 5, (u, v) => window(glassS(u), v), sign < 0)
    for (const edge of [0, 1]) {
      bead(m.piano, 48, 0.012, (t) => window(glassS(t), edge, 0.009), normal, 5)
    }
    for (const [center, size, lean] of [
      [-1.17, 0.035, -0.13],
      [-0.264, 0.09, 0.032],
      [0.757, 0.05, 0.021],
    ]) {
      patch(m.piano, 2, 6, (u, v) => window(center + lean * v + size * (u - 0.5), v, 0.013), sign < 0)
    }
    // Door shut lines continue up the shoulder to the glass.
    for (const [base, bottom, limit] of [
      [-0.996, -1.046, 0.765],
      [-0.235, -0.221, 0.91],
      [0.77, 0.91, 0.91],
    ]) {
      const edge = (v) => base + (bottom - base) * smooth(v) + 0.023 * sin(PI * v)
      bead(
        m.seam,
        20,
        0.0034,
        (t) => {
          const v = t * limit
          const pt = sidePoint(sign, edge(v), v)
          pt[0] += sign * 0.0015
          return pt
        },
        normal,
      )
      bead(m.seam, 8, 0.0033, (t) => top(sign * mix(0.911, 1, t), base), [0, 1, 0])
    }
    for (const s of [-0.85, -0.048]) {
      patch(
        m.piano,
        8,
        2,
        (u, v) => {
          const station = s + 0.164 * u
          const h = 0.022 * (0.76 + 0.24 * sin(PI * u))
          const p = sidePoint(sign, station, 0.134 + v * h)
          p[0] += 0.003 * sign
          return p
        },
        sign < 0,
      )
    }
  }
}

function fascia({ patch, bead }, m) {
  for (const sign of sides) {
    const nose = sign > 0
    // A continuous lightguide inside a black lens. At each end it grows
    // into the much deeper corner optics and turns onto the quarter panel.
    const bar = (u, v, offset) => {
      const corner = smooth((abs(u) - 0.66) / 0.34)
      const center = nose ? 0.066 - 0.007 * corner : 0.094 + 0.018 * corner
      const height = nose ? 0.048 + 0.048 * corner : 0.055 + 0.063 * corner
      return face(sign, u, center + v * height, offset)
    }
    patch(m.piano, 64, 4, (u, v) => bar(u * 2 - 1, v - 0.5, 0.004), nose)
    patch(nose ? m.led : m.red, 64, 2, (u, v) => bar(u * 2 - 1, (v - 0.5) * 0.47, 0.008), nose)
    for (const side of sides) {
      const quarter = (u, v, offset) => {
        const s = mix(nose ? front : rear, nose ? 1.869 : -1.792, u)
        const center = nose ? 0.059 : 0.112
        const depth = nose ? 0.096 : 0.118
        const p = sidePoint(side, s, center + 0.026 * u + (v - 0.5) * depth * (1 - 0.87 * smooth(u)))
        p[0] += side * offset
        return p
      }
      patch(m.piano, 12, 4, (u, v) => quarter(u, v, 0.004), side === sign)
      patch(nose ? m.led : m.red, 12, 2, (u, v) => quarter(u, 0.3 + 0.4 * v, 0.008), side === sign)
    }
    bead(m.seam, 44, 0.0032, (t) => face(sign, 2 * t - 1, 0, 0.002), [0, 1, 0])

    // Wraparound dark chin; the upper edge rises toward the centre.
    patch(
      m.trim,
      40,
      5,
      (u, v) => {
        const w = 2 * u - 1
        const start = (nose ? 0.738 : 0.729) + (nose ? 0.155 : 0.194) * smooth((abs(w) - 0.48) / 0.42)
        return face(sign, w, mix(start, 1, v), 0.008)
      },
      nose,
    )
    if (nose) {
      patch(m.seam, 30, 5, (u, v) => face(1, (2 * u - 1) * (0.522 + 0.109 * v), 0.758 + 0.15 * v, 0.016), true)
      for (const v of [0.797, 0.847, 0.898]) {
        bead(
          m.spoke,
          24,
          0.0053,
          (t) => face(1, (2 * t - 1) * (0.523 + (v - 0.758) * 0.67), v, 0.022),
          [0, 0, 1],
        )
      }
    }
  }

  for (const sign of sides) {
    // Recessed matrix beams and vertical air curtains at each end.
    const optic = (u, v, offset) => {
      const w = 0.666 + 0.308 * u - 0.016 * v
      const h = 0.337 - 0.043 * u + v * (0.05 + 0.077 * sin(u * PI) + 0.086 * u)
      return face(1, w * sign, h, offset)
    }
    patch(m.piano, 16, 4, (u, v) => optic(u, v, 0.006), sign > 0)
    patch(m.lens, 14, 3, (u, v) => optic(0.11 + 0.8 * u, 0.145 + 0.62 * v, 0.011), sign > 0)
    patch(m.led, 11, 1, (u, v) => optic(0.238 + 0.44 * u, 0.35 + 0.185 * v, 0.017), sign > 0)
    patch(
      m.piano,
      4,
      8,
      (u, v) => face(1, sign * (0.887 + 0.051 * u - 0.035 * v), 0.392 + 0.355 * v, 0.005),
      sign > 0,
    )
    patch(
      m.amber,
      5,
      2,
      (u, v) => {
        const p = sidePoint(sign, 1.956 + 0.081 * u, 0.285 + 0.036 * v)
        p[0] += 0.004 * sign
        return p
      },
      sign < 0,
    )
    patch(
      m.red,
      7,
      2,
      (u, v) => face(-1, sign * (0.707 + 0.205 * u), 0.675 - 0.056 * u + 0.022 * v, 0.01),
      sign < 0,
    )
    bead(m.seam, 14, 0.004, (t) => face(-1, sign * (0.82 - 0.112 * t), 0.17 + 0.517 * t, 0.003), [0, 0, -1])
  }

  // Small die-cut T on the hood, following its local camber.
  const badge = (x, z) => {
    const p = top(0.072 * x, 1.983 + z * 0.095)
    p[1] += 0.006
    return p
  }
  patch(
    m.piano,
    14,
    1,
    (u, v) => {
      const x = 2 * u - 1
      return badge(x, 0.086 * x * x + 0.061 * v)
    },
    true,
  )
  patch(
    m.piano,
    16,
    2,
    (u, v) => {
      const x = (2 * u - 1) * (0.996 - 0.12 * v)
      return badge(x, 0.116 + 0.092 * x * x + 0.142 * v)
    },
    true,
  )
  patch(m.piano, 2, 3, (u, v) => badge((2 * u - 1) * mix(0.18, 0.018, v), 0.215 + 0.737 * v), true)

  // Individual satin metal letters below the rear light.
  const letters = [
    [
      [-0.96, 0, -0.68, 0],
      [-0.82, 0.038, -0.82, 0.83],
    ],
    [
      [-0.56, 0, -0.3, 0],
      [-0.56, 0.395, -0.33, 0.395],
      [-0.56, 0.8, -0.3, 0.8],
    ],
    [
      [0.115, 0, -0.115, 0],
      [-0.115, 0, -0.115, 0.4],
      [-0.115, 0.4, 0.115, 0.4],
      [0.115, 0.4, 0.115, 0.8],
      [0.115, 0.8, -0.115, 0.8],
    ],
    [
      [0.302, 0, 0.302, 0.8],
      [0.302, 0.8, 0.54, 0.8],
    ],
    [
      [0.664, 0.825, 0.812, 0],
      [0.812, 0, 0.96, 0.825],
      [0.74, 0.45, 0.9, 0.45],
    ],
  ]
  for (const strokes of letters) {
    for (const [x0, y0, x1, y1] of strokes) {
      bead(
        m.spoke,
        4,
        0.0037,
        (t) => face(-1, -0.345 * mix(x0, x1, t), 0.22 + 0.058 * mix(y0, y1, t), 0.005),
        [0, 0, -1],
      )
    }
  }
  // Inset rear plate surround and subtle lip spoiler.
  patch(m.piano, 15, 6, (u, v) => face(-1, (u - 0.5) * 0.572, 0.4 + 0.163 * v, 0.004))
  patch(m.spoke, 12, 5, (u, v) => face(-1, (u - 0.5) * 0.52, 0.42 + 0.124 * v, 0.009))
  patch(
    m.piano,
    30,
    4,
    (u, v) => {
      const p = top((2 * u - 1) * 0.92, rear + 0.064 * v)
      p[1] += 0.021 * (1 - 0.9 * v)
      p[2] -= 0.03 * (1 - v)
      return p
    },
    true,
  )
}

function wheel({ patch, bead }, m, sign, axle) {
  const cx = 0.813
  function polar(angle, r, x) {
    return [sign * (cx + x), radius + cos(angle) * r, axle + sin(angle) * r]
  }
  function turn(material, contour, steps = 48) {
    patch(
      material,
      steps,
      contour.length - 1,
      (u, _, __, j) => {
        const [x, r] = contour[j]
        return polar(tau * u, r, x)
      },
      sign < 0,
    )
  }
  turn(
    m.rubber,
    [
      [-0.122, 0.24],
      [-0.133, 0.293],
      [-0.124, 0.337],
      [-0.107, 0.36],
      [-0.081, radius],
      [-0.047, radius],
      [-0.042, 0.363],
      [-0.037, radius],
      [0.037, radius],
      [0.042, 0.363],
      [0.047, radius],
      [0.083, radius],
      [0.108, 0.361],
      [0.123, 0.343],
      [0.131, 0.314],
      [0.132, 0.277],
      [0.124, 0.251],
      [0.115, 0.236],
    ],
    56,
  )
  turn(m.trim, [
    [0.13, 0.31],
    [0.133, 0.307],
    [0.133, 0.302],
    [0.13, 0.3],
  ])
  turn(m.bright, [
    [0.118, 0.259],
    [0.129, 0.254],
    [0.13, 0.249],
    [0.119, 0.245],
  ])
  turn(m.piano, [
    [0.121, 0.248],
    [0.114, 0.234],
    [-0.077, 0.234],
    [-0.08, 0.001],
  ])
  turn(m.spoke, [
    [0.047, 0.19],
    [0.059, 0.183],
    [0.06, 0.071],
    [0.061, 0.004],
  ])
  turn(m.bright, [
    [0.058, 0.18],
    [0.062, 0.174],
    [0.063, 0.163],
  ])
  turn(
    m.piano,
    [
      [0.103, 0.066],
      [0.14, 0.061],
      [0.145, 0.043],
      [0.144, 0.0001],
    ],
    24,
  )

  // The turbine facets rake across the wheel in pairs. Two chamfers
  // on each blade give a changing edge highlight as the camera passes.
  for (let i = 0; i < 10; i++) {
    const angle = (i * tau) / 10
    const tip = (u, v) => {
      const x = 0.128 + 0.006 * sin(PI * u) - 0.007 * v
      const a = angle + 0.22 * v + (0.329 + 0.116 * v) * (u - 0.5)
      return polar(a, 0.048 + 0.196 * v, x)
    }
    patch(m.spoke, 3, 3, tip, sign > 0)
    patch(
      m.bright,
      1,
      3,
      (u, v) => {
        const p = tip(0.91 + 0.09 * u, v)
        p[0] += 0.002 * sign
        return p
      },
      sign > 0,
    )
    patch(
      m.piano,
      1,
      3,
      (u, v) => {
        const p = tip(0, v)
        p[0] -= sign * 0.029 * (1 - u)
        return p
      },
      sign > 0,
    )
    if (i % 2 === 0) {
      const r = 0.047
      const y = radius + cos(angle) * r,
        z = axle + sin(angle) * r
      patch(
        m.bright,
        6,
        1,
        (u, v) => [sign * (cx + 0.147), y + cos(tau * u) * 0.007 * (1 - v), z + sin(tau * u) * 0.007 * (1 - v)],
        sign < 0,
      )
    }
  }
  bead(m.spoke, 22, 0.002, (t) => polar(tau * t, 0.032, 0.145), [sign, 0, 0])
}

function mirrors({ patch, bead }, m) {
  for (const sign of sides) {
    bead(
      m.piano,
      7,
      0.034,
      (t) => [sign * (0.822 + 0.164 * t), 1.044 + 0.086 * t * t, 0.662 - 0.04 * t],
      [0, 1, 0],
      8,
    )
    // Shared seam between the painted cap and the thin lower rim.
    const shell = (u, v) => {
      const w = sin(PI * u)
      return [
        sign * (0.896 + 0.221 * u),
        1.129 + 0.018 * u + 0.057 * cos(v) * sqrt(w),
        0.583 - 0.082 * u + 0.093 * sin(v) * sqrt(w),
      ]
    }
    patch(m.paint, 12, 8, (u, v) => shell(u, (v * 0.68 - 0.19) * PI), sign > 0)
    patch(m.piano, 12, 10, (u, v) => shell(u, (0.49 + 1.32 * v) * PI), sign > 0)
    patch(
      m.lens,
      12,
      3,
      (u, v) => {
        const p = shell(0.073 + 0.865 * u, PI * (1.264 + 0.445 * v))
        p[2] -= 0.004
        return p
      },
      sign > 0,
    )
  }
}

export function createCar(color = 0xdfe4e9, { rolling = false } = {}) {
  const shop = paintShop()
  const materials = finishes(color)
  bodyShell(shop, materials)
  glassHouse(shop, materials)
  fascia(shop, materials)
  mirrors(shop, materials)
  if (!rolling) {
    for (const sign of sides) {
      for (const axle of axles) wheel(shop, materials, sign, axle)
    }
    return shop.finish()
  }
  // Share the geometry of the left/right wheel pair across both axles.
  const car = shop.finish()
  const pair = paintShop()
  for (const sign of sides) wheel(pair, materials, sign, 0)
  const wheels = pair.finish()
  wheels.name = 'Axle'
  for (const mesh of wheels.children) mesh.geometry.translate(0, -radius, 0)
  for (const z of axles) {
    const axle = wheels.clone()
    axle.position.set(0, radius, z)
    car.add(axle)
  }
  return car
}

export function rollCar(car, distance) {
  car.position.z = distance
  for (const part of car.children) {
    if (part.name === 'Axle') part.rotation.x = distance / radius
  }
}
