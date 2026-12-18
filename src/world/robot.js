import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Metres. Every moving link is modelled along its local +Y and hinges around X.
// Keeping the linkage in one plane lets us solve the wrist path exactly.
const SHOULDER_Y = 0.86
const SHOULDER_Z = 0.105
const UPPER = 1.9
const FORE = 1.885
const TOOL = 0.69
const PI = Math.PI
const red = 0xd72524,
  shadowRed = 0x8e161b,
  edgeRed = 0xff4840
const iron = 0x434d55,
  nickel = 0xabb4b9,
  dark = 0x181e24,
  boot = 0x0c1116
const yellow = 0xffb52b,
  white = 0xf3f4ee
const finish = {
  enamel: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.31, roughness: 0.245 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.32 }),
  rubber: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.14, roughness: 0.49 }),
  diode: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
}

// Bake small parts (studs, vents, markings, etc.) into one mesh per finish per
// moving link. All robots share these geometries; only the flex hoses deform.
const castings = new Map()
function link(parent, name, build) {
  if (!castings.has(name)) {
    const batches = new Map()
    function add(g, surface, tint, x, y, z, angle = 0) {
      if (g.index) g = g.toNonIndexed()
      g.deleteAttribute('uv')
      if (angle) g.rotateX(angle)
      g.translate(x, y, z)
      const n = g.attributes.position.count
      const colors = new Float32Array(n * 3)
      const color = new THREE.Color(tint)
      for (let i = 0; i < n; i++) color.toArray(colors, i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      if (!batches.has(surface)) batches.set(surface, [])
      batches.get(surface).push(g)
    }
    function block(surface, color, x, y, z, w, h, d, bevel = 0, angle = 0) {
      const g = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d)
      add(g, surface, color, x, y, z, angle)
    }
    function drum(surface, color, x, y, z, diameter, height, transverse = false, sides = 24, top = diameter) {
      const g = new THREE.CylinderGeometry(top / 2, diameter / 2, height, sides)
      if (transverse) g.rotateZ(-PI / 2)
      add(g, surface, color, x, y, z)
    }
    // Rounded, waisted casting drawn in elevation as [along link, depth].
    function profile(surface, color, path, center, thickness, radius) {
      const contour = new THREE.Shape(path.map(([y, z]) => new THREE.Vector2(-z, y)))
      const body = new THREE.ExtrudeGeometry(contour, {
        depth: thickness - 2 * radius,
        bevelSegments: 2,
        bevelThickness: radius,
        bevelSize: radius,
        bevelEnabled: !!radius,
        steps: 1,
      })
      body.rotateY(PI / 2)
      add(body, surface, color, center - thickness / 2 + radius, 0, 0)
    }
    // Bolted reducer gear on the outside of a revolute joint.
    function hub(x, y, z, r) {
      const side = Math.sign(x)
      const disk = (surface, color, dx, radius, depth, n) =>
        drum(surface, color, x + side * dx * r, y, z, 2 * r * radius, depth * r, true, n)
      disk('rubber', boot, 0.025, 1.02, 0.12, 32)
      disk('metal', iron, 0.115, 0.96, 0.16, 32)
      disk('metal', nickel, 0.198, 0.85, 0.022, 32)
      disk('metal', dark, 0.224, 0.79, 0.055, 32)
      disk('enamel', red, 0.27, 0.606, 0.092)
      disk('enamel', shadowRed, 0.325, 0.41, 0.025)
      disk('metal', iron, 0.35, 0.225, 0.045, 12)
      for (let k = 0; k < 10; k++) {
        const a = (k * PI) / 5
        drum(
          'metal',
          nickel,
          x + side * 0.27 * r,
          y + 0.704 * r * Math.cos(a),
          z + 0.704 * r * Math.sin(a),
          r * 0.105,
          r * 0.046,
          true,
          6,
        )
      }
    }
    build({ block, drum, profile, hub })
    const template = new THREE.Group()
    template.name = name
    for (const [key, parts] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), finish[key])
      mesh.castShadow = mesh.receiveShadow = key !== 'diode'
      mesh.name = name + ' / ' + key
      template.add(mesh)
    }
    castings.set(name, template)
  }
  const obj = castings.get(name).clone()
  parent.add(obj)
  return obj
}

function anchor({ block, drum }) {
  block('metal', dark, 0, 0.049, 0, 1.06, 0.098, 1.02, 0.03)
  block('enamel', shadowRed, 0, 0.11, 0, 0.943, 0.06, 0.893, 0.024)
  drum('enamel', red, 0, 0.197, 0, 0.9, 0.127, false, 32, 0.792)
  for (const dx of [-1, 1]) {
    for (const dz of [-1, 1]) {
      drum('metal', iron, dx * 0.4, 0.146, dz * 0.374, 0.094, 0.013, false, 12)
      drum('metal', nickel, dx * 0.4, 0.171, dz * 0.374, 0.073, 0.042, false, 6)
    }
  }
  drum('metal', iron, 0, 0.28, 0, 0.795, 0.05, false, 36)
  drum('rubber', boot, 0, 0.318, 0, 0.773, 0.038, false, 36)
  drum('metal', nickel, 0, 0.334, 0, 0.769, 0.014, false, 36)
}

function turret({ block, drum, profile, hub }) {
  drum('enamel', red, 0, 0.394, 0, 0.8, 0.113, false, 36, 0.76)
  drum('enamel', red, 0, 0.504, 0, 0.744, 0.11, false, 32, 0.655)
  block('enamel', red, 0, 0.607, -0.053, 0.468, 0.369, 0.515, 0.064)
  for (const side of [-1, 1]) {
    const fork = [
      [0.45, -0.23],
      [0.45, 0.22],
      [0.75, 0.337],
      [0.906, 0.343],
      [1.068, 0.215],
      [1.072, -0.014],
      [0.858, -0.149],
      [0.608, -0.255],
    ]
    profile('enamel', red, fork, side * 0.238, 0.137, 0.024)
    drum('enamel', red, side * 0.244, SHOULDER_Y, SHOULDER_Z, 0.528, 0.154, true, 32)
    hub(side * 0.317, SHOULDER_Y, SHOULDER_Z, 0.238)
  }
  // Rear I/O distribution block, hose sockets and warning stripe.
  block('metal', iron, 0, 0.584, -0.354, 0.44, 0.274, 0.158, 0.024)
  block('rubber', dark, 0, 0.595, -0.435, 0.399, 0.207, 0.034, 0.01)
  for (let k = -1; k <= 1; k++) {
    const x = k * 0.098
    drum('metal', nickel, x, 0.728, -0.369, 0.086, 0.05, false, 8)
    drum('rubber', boot, x, 0.775, -0.369, 0.069, 0.064, false, 12)
  }
  for (const x of [-0.117, 0.117]) {
    block('metal', iron, x, 0.588, 0.244, 0.066, 0.102, 0.05, 0.008)
    block('enamel', yellow, x, 0.589, 0.271, 0.043, 0.06, 0.004)
  }
  block('diode', 0x59f3da, 0, 0.612, 0.226, 0.085, 0.012, 0.019)
}

function boom({ block, drum, profile, hub }) {
  const elbow = UPPER
  const outline = [
    [-0.065, -0.245],
    [-0.15, -0.14],
    [-0.146, 0.135],
    [-0.054, 0.227],
    [0.207, 0.251],
    [0.579, 0.157],
    [1.186, 0.135],
    [1.636, 0.201],
    [1.922, 0.207],
    [2.051, 0.104],
    [2.053, -0.104],
    [1.888, -0.208],
    [1.543, -0.161],
    [0.813, -0.162],
    [0.405, -0.224],
  ]
  profile('enamel', red, outline, 0, 0.335, 0.032)
  drum('enamel', red, 0, 0, 0, 0.562, 0.338, true, 32)
  drum('enamel', red, 0, elbow, 0, 0.491, 0.398, true, 32)
  for (const side of [-1, 1]) {
    const stiffener = [
      [0.321, -0.141],
      [0.537, 0.109],
      [1.461, 0.103],
      [1.669, -0.117],
      [0.723, -0.113],
    ]
    profile('enamel', shadowRed, stiffener, side * 0.17, 0.018, 0.008)
    profile(
      'enamel',
      red,
      [
        [0.456, -0.105],
        [0.557, 0.068],
        [1.425, 0.066],
        [1.569, -0.085],
      ],
      side * 0.183,
      0.02,
      0.009,
    )
    block('enamel', edgeRed, side * 0.194, 0.998, 0.058, 0.003, 0.764, 0.008)
    hub(side * 0.211, elbow, 0, 0.232)
    // Yellow triangular hazard & inspection markings on the lower casting.
    profile(
      'rubber',
      dark,
      [
        [0.235, -0.108],
        [0.235, 0.084],
        [0.409, -0.012],
      ],
      side * 0.17,
      0.012,
      0,
    )
    profile(
      'enamel',
      yellow,
      [
        [0.252, -0.079],
        [0.252, 0.057],
        [0.376, -0.011],
      ],
      side * 0.179,
      0.007,
      0,
    )
    block('rubber', boot, side * 0.184, 0.319, -0.011, 0.006, 0.048, 0.013)
    block('rubber', boot, side * 0.184, 0.276, -0.011, 0.006, 0.014, 0.013)
    block('rubber', dark, side * 0.197, 1.251, -0.018, 0.009, 0.257, 0.105)
    for (let i = 0; i < 4; i++) {
      block(
        'enamel',
        i === 0 ? white : nickel,
        side * 0.203,
        1.335 - 0.035 * i,
        -0.016,
        0.004,
        i === 0 ? 0.02 : 0.009,
        0.071,
      )
    }
    // Balance strut, with polished piston and a gland around the shaft.
    drum('metal', nickel, side * 0.219, 0.824, -0.205, 0.058, 0.901, false, 12)
    drum('enamel', shadowRed, side * 0.219, 0.706, -0.205, 0.113, 0.528, false, 16)
    drum('metal', iron, side * 0.219, 0.945, -0.205, 0.131, 0.079, false, 16)
    for (const y of [0.419, 1.256]) {
      block('enamel', red, side * 0.185, y, -0.179, 0.174, 0.101, 0.131, 0.019)
      drum('metal', iron, side * 0.276, y, -0.19, 0.072, 0.022, true, 10)
    }
  }
  // Clamp on the rear face of the lower arm.
  block('rubber', dark, 0, 1.354, -0.246, 0.315, 0.14, 0.152, 0.021)
  block('metal', iron, 0, 1.354, -0.329, 0.338, 0.06, 0.043)
}

// Small geometric lettering on each side of the casting, independent of fonts.
function stencil(profile, side) {
  const strokes = [
    [
      [0, 1],
      [0.08, 0.84],
      [0.92, 0.84],
      [1, 1],
    ],
    [
      [0.18, 0.74],
      [0.4, 0.74],
      [0.47, 0],
      [0.53, 0],
      [0.6, 0.74],
      [0.82, 0.74],
    ],
    ...[0, 0.42, 0.84].map((y) => [
      [1.25, y + 0.16],
      [1.35, y],
      [2.15, y],
      [2.25, y + 0.16],
    ]),
    [
      [2.51, 1],
      [3.48, 1],
      [3.38, 0.84],
      [2.69, 0.84],
      [2.69, 0.58],
      [3.48, 0.58],
      [3.48, 0],
      [2.51, 0],
      [2.61, 0.16],
      [3.3, 0.16],
      [3.3, 0.42],
      [2.51, 0.42],
    ],
    [
      [3.79, 1],
      [3.97, 1],
      [3.97, 0.16],
      [4.71, 0.16],
      [4.61, 0],
      [3.79, 0],
    ],
    [
      [4.95, 1],
      [5.05, 0.84],
      [5.85, 0.84],
      [5.95, 1],
    ],
    [
      [4.95, 0],
      [5.13, 0],
      [5.13, 0.42],
      [5.77, 0.42],
      [5.77, 0],
      [5.95, 0],
      [5.95, 0.58],
      [4.95, 0.58],
    ],
  ]
  for (const points of strokes) {
    profile(
      'enamel',
      white,
      points.map(([u, v]) => [0.71 - side * (u - 2.98) * 0.122, (0.5 - v) * 0.095]),
      side * 0.167,
      0.004,
      0,
    )
  }
}

function reach({ block, drum, profile, hub }) {
  const form = [
    [-0.211, -0.164],
    [-0.246, 0.111],
    [-0.177, 0.208],
    [0.359, 0.197],
    [1.084, 0.151],
    [1.238, 0.087],
    [1.241, -0.098],
    [1.055, -0.155],
    [0.541, -0.191],
    [0.16, -0.214],
  ]
  profile('enamel', red, form, 0, 0.33, 0.027)
  // Behind the elbow, the drive motor and an exposed cooling grille.
  block('enamel', shadowRed, 0, -0.339, -0.024, 0.324, 0.309, 0.357, 0.038)
  block('metal', dark, 0, -0.502, -0.024, 0.299, 0.075, 0.329, 0.026)
  for (let i = -3; i <= 3; i++) {
    block('metal', iron, 0, -0.541, i * 0.037 - 0.024, 0.254, 0.016, 0.011)
  }
  for (const side of [-1, 1]) {
    block('metal', dark, side * 0.164, -0.368, -0.02, 0.019, 0.204, 0.211)
    for (let i = -2; i <= 2; i++) {
      block('metal', iron, side * 0.18, i * 0.032 - 0.372, -0.02, 0.016, 0.018, 0.189)
    }
    stencil(profile, side)
    for (const z of [-0.11, 0.11]) {
      for (const y of [0.307, 1.106]) {
        drum('metal', nickel, side * 0.167, y, z, 0.027, 0.011, true, 6)
      }
    }
  }
  drum('enamel', red, 0, 1.238, 0, 0.372, 0.267, false, 24, 0.307)
  drum('metal', iron, 0, 1.326, 0, 0.348, 0.067)
  drum('metal', nickel, 0, 1.373, 0, 0.308, 0.032)
  drum('rubber', boot, 0, 1.411, 0, 0.311, 0.05)
  drum('enamel', red, 0, 1.579, 0, 0.324, 0.293, false, 24, 0.251)
  drum('enamel', shadowRed, 0, 1.715, 0, 0.28, 0.053)
  block('enamel', red, 0, 1.774, 0, 0.231, 0.216, 0.22, 0.036)
  drum('enamel', red, 0, FORE, 0, 0.302, 0.295, true, 24)
  for (const side of [-1, 1]) hub(side * 0.149, FORE, 0, 0.14)
  block('rubber', boot, 0, 0.495, -0.255, 0.287, 0.112, 0.111, 0.016)
  block('metal', iron, 0, 0.495, -0.316, 0.302, 0.074, 0.027)
  block('rubber', dark, 0, 1.21, -0.211, 0.275, 0.219, 0.111, 0.023)
  block('metal', iron, 0, 1.21, -0.266, 0.278, 0.062, 0.028)
  block('diode', 0xa2eaff, 0, 1.325, -0.225, 0.142, 0.012, 0.025)
}

function pitch({ drum }) {
  drum('enamel', red, 0, 0.151, 0, 0.232, 0.182, false, 20, 0.201)
  drum('metal', dark, 0, 0.239, 0, 0.223, 0.036)
  drum('metal', nickel, 0, 0.268, 0, 0.205, 0.036)
  drum('rubber', boot, 0, 0.293, 0, 0.185, 0.027)
}

function probe({ block, drum }) {
  drum('metal', nickel, 0, 0.314, 0, 0.221, 0.03)
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4
    drum('metal', iron, 0.09 * Math.cos(a), 0.334, 0.09 * Math.sin(a), 0.022, 0.018, false, 6)
  }
  drum('metal', dark, 0, 0.371, 0, 0.15, 0.091)
  block('metal', iron, 0, 0.471, 0, 0.301, 0.154, 0.156, 0.021)
  block('rubber', boot, 0, 0.484, 0, 0.317, 0.051, 0.171, 0.009)
  for (const side of [-1, 1]) {
    block('enamel', yellow, side * 0.157, 0.449, 0, 0.011, 0.041, 0.082)
    drum('metal', dark, side * 0.111, 0.562, 0, 0.072, 0.064, false, 12)
    drum('diode', 0x76ddff, side * 0.111, 0.599, 0, 0.047, 0.011, false, 12)
  }
  drum('metal', nickel, 0, 0.57, 0, 0.127, 0.069)
  drum('rubber', dark, 0, 0.618, 0, 0.134, 0.044)
  drum('diode', 0x8ce5ff, 0, 0.648, 0, 0.118, 0.016)
  drum('metal', iron, 0, 0.669, 0, 0.122, 0.029, false, 20, 0.094)
  drum('diode', 0xdcfaff, 0, TOOL - 0.005, 0, 0.071, 0.01, false, 16)
}

// Three continuous braided hoses on a single dynamic mesh. A planar moving
// frame avoids the twisting and garbage of reconstructing TubeGeometry.
function flexHoses(parent) {
  const steps = 52,
    sides = 8
  const controls = Array.from({ length: 12 }, () => new THREE.Vector3())
  const path = new THREE.CatmullRomCurve3(controls)
  const geometry = new THREE.BufferGeometry()
  const vertexCount = 3 * (steps + 1) * sides
  const vertices = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3)
  const normals = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3)
  vertices.setUsage(THREE.DynamicDrawUsage)
  normals.setUsage(THREE.DynamicDrawUsage)
  const colors = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3)
  const cables = [
    { x: -0.091, r: 0.032, tint: new THREE.Color(0x151a1e) },
    { x: 0, r: 0.042, tint: new THREE.Color(0x20262c) },
    { x: 0.091, r: 0.03, tint: new THREE.Color(0x0d1114) },
  ]
  const triangles = []
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i <= steps; i++) {
      for (let s = 0; s < sides; s++) {
        const a = (k * (steps + 1) + i) * sides + s
        const b = a + (s === sides - 1 ? 1 - sides : 1)
        const tint = cables[k].tint
        colors.setXYZ(a, tint.r, tint.g, tint.b)
        if (i < steps) triangles.push(a, b, a + sides, b, b + sides, a + sides)
      }
    }
  }
  geometry.setIndex(triangles)
  geometry.setAttribute('position', vertices)
  geometry.setAttribute('normal', normals)
  geometry.setAttribute('color', colors)
  // Conservative local bound covering the entire cable cycle.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.94, 0), 2.45)
  const hoses = new THREE.Mesh(geometry, finish.rubber)
  hoses.name = 'Three-channel dress pack'
  hoses.castShadow = hoses.receiveShadow = true
  parent.add(hoses)
  const radial = Array.from({ length: sides }, (_, s) => [
    Math.cos((s * 2 * PI) / sides),
    Math.sin((s * 2 * PI) / sides),
  ])
  const points = Array.from({ length: steps + 1 }, () => new THREE.Vector3())
  return (a, b) => {
    const ca = Math.cos(a),
      sa = Math.sin(a),
      cb = Math.cos(b),
      sb = Math.sin(b)
    const ey = SHOULDER_Y + UPPER * ca,
      ez = SHOULDER_Z + UPPER * sa
    controls[0].set(0, 0.768, -0.369)
    controls[1].set(0, 1.071, -0.392)
    controls[2].set(0, SHOULDER_Y + 0.66 * ca + 0.367 * sa, SHOULDER_Z + 0.66 * sa - 0.367 * ca)
    controls[3].set(0, SHOULDER_Y + 1.35 * ca + 0.274 * sa, SHOULDER_Z + 1.35 * sa - 0.274 * ca)
    controls[4].set(0, ey - 0.159 * ca + 0.38 * sa, ez - 0.159 * sa - 0.38 * ca)
    controls[5].set(0, ey + 0.267, ez - 0.337)
    controls[6].set(0, ey + 0.435, ez + 0.036)
    controls[7].set(0, ey + 0.25 * cb + 0.38 * sb, ez + 0.25 * sb - 0.38 * cb)
    controls[8].set(0, ey + 0.49 * cb + 0.267 * sb, ez + 0.49 * sb - 0.267 * cb)
    controls[9].set(0, ey + 0.9 * cb + 0.283 * sb, ez + 0.9 * sb - 0.283 * cb)
    controls[10].set(0, ey + 1.21 * cb + 0.219 * sb, ez + 1.21 * sb - 0.219 * cb)
    controls[11].set(0, ey + 1.28 * cb + 0.155 * sb, ez + 1.28 * sb - 0.155 * cb)
    for (let i = 0; i <= steps; i++) path.getPoint(i / steps, points[i])
    for (let i = 0; i <= steps; i++) {
      const prev = points[Math.max(0, i - 1)],
        next = points[Math.min(steps, i + 1)]
      const dy = next.y - prev.y,
        dz = next.z - prev.z
      const tangentLength = Math.hypot(dy, dz) || 1
      for (let s = 0; s < sides; s++) {
        const [nx, sin] = radial[s],
          ny = (sin * dz) / tangentLength,
          nz = (-sin * dy) / tangentLength
        for (let k = 0; k < 3; k++) {
          const { x, r } = cables[k],
            index = (k * (steps + 1) + i) * sides + s
          vertices.setXYZ(index, x + nx * r, points[i].y + ny * r, points[i].z + nz * r)
          normals.setXYZ(index, nx, ny, nz)
        }
      }
    }
    vertices.needsUpdate = normals.needsUpdate = true
  }
}

export function createRobot(index = 0) {
  const group = new THREE.Group()
  group.name = 'Optical inspection robot ' + index
  link(group, 'Anchor', anchor)
  const swivel = link(group, 'Swivel', turret)
  const shoulder = link(swivel, 'Shoulder', boom)
  shoulder.position.set(0, SHOULDER_Y, SHOULDER_Z)
  const elbow = link(shoulder, 'Elbow', reach)
  elbow.position.y = UPPER
  const wrist = link(elbow, 'Wrist', pitch)
  wrist.position.y = FORE
  const sensor = link(wrist, 'Optical scanner', probe)
  const tip = new THREE.Object3D()
  tip.name = 'Probe tip'
  tip.position.y = TOOL
  sensor.add(tip)
  const dress = flexHoses(swivel)

  function update(t) {
    const phase = t * ((2 * PI) / 11.8) + index * 2.39996
    const x = 0.39 * Math.sin(phase)
    const y = 1.69 + 0.247 * Math.cos(2 * phase + 0.45)
    const z = 1.858 + 0.192 * Math.sin(2 * phase - 0.44)
    const angle = 2.47 + 0.207 * Math.cos(phase + 0.15)
    // Inverse kinematics: subtract the angled tool, solve the two-link arm,
    // and compensate wrist pitch to keep the lens normal to the scan sweep.
    const height = y - SHOULDER_Y - TOOL * Math.cos(angle)
    const reach = Math.hypot(x, z) - SHOULDER_Z - TOOL * Math.sin(angle)
    const cosElbow = (height * height + reach * reach - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE)
    const bend = Math.acos(THREE.MathUtils.clamp(cosElbow, -1, 1))
    const tilt = Math.atan2(reach, height) - Math.atan2(FORE * Math.sin(bend), UPPER + FORE * cosElbow)
    swivel.rotation.y = Math.atan2(x, z)
    shoulder.rotation.x = tilt
    elbow.rotation.x = bend
    wrist.rotation.x = angle - bend - tilt
    sensor.rotation.y = 0.485 * Math.sin(phase + 0.35)
    dress(tilt, bend + tilt)
  }
  update(0)
  return { group, update, tip }
}
