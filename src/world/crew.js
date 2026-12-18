import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Metres, +Z forward. Each articulated part has a small number of finishes,
// with the fabric panels, trim and fittings coloured in the vertex data.
const { sin, cos, PI } = Math
const sides = [-1, 1]
const vector = ([x, y, z]) => new THREE.Vector3(x, y, z)
const standard = (roughness, metalness = 0) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness })
const finish = {
  fabric: standard(0.87),
  soft: standard(0.58),
  polymer: standard(0.33, 0.16),
  metal: standard(0.29, 0.76),
  lens: standard(0.12, 0.68),
  lit: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
}

const black = 0x111820,
  rubber = 0x192127,
  cloth = 0x353d46,
  pants = 0x252d36
const piping = 0x4a555f,
  seam = 0x1c252c,
  steel = 0xb2bbc0,
  ice = 0xe3e9ec
const red = 0xd62934,
  leather = 0x20272c,
  hair = 0x211a1a

// Horizontal cross sections: [height, half width, half depth, z, x].
// A partial arc makes the eye shield and the swept helmet brim.
function rings(rows, count = 16, arc = PI, curve = 1) {
  const vertices = [],
    indices = []
  const closed = arc === PI,
    n = closed ? count : count + 1
  const shape = (x) => Math.sign(x) * Math.abs(x) ** curve
  for (const [y, rx, rz, cz = 0, cx = 0] of rows) {
    const start = vertices.length / 3
    for (let i = 0; i < n; i++) {
      const a = ((2 * i) / count - 1) * arc
      vertices.push(cx + rx * shape(sin(a)), y, cz + rz * shape(cos(a)))
      if (!start || i === count) continue
      const l = start + i,
        r = start + ((i + 1) % n)
      indices.push(l - n, r - n, l, r - n, r, l)
    }
  }
  if (closed) {
    const end = vertices.length / 3 - n
    for (let i = 1; i < n - 1; i++) indices.push(0, i + 1, i, end, end + i, end + i + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Keep all the construction coordinates in the same basis, then offset the
// merged geometries to rotate around a natural joint.
function rig(parent, name, origin, pivot, draw) {
  const node = new THREE.Group()
  node.name = name
  node.position.copy(vector(pivot).sub(vector(origin)))
  parent.add(node)
  const batches = new Map()
  function add(material, color, g, at, rotation) {
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    if (rotation) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)))
    if (at) g.translate(...at)
    const tint = new THREE.Color(color)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material).push(g)
  }
  function block(material, color, at, dims, radius = 0, rotation) {
    // Leave a strip of flat surface even on very thin trim pieces.
    const r = Math.min(radius, 0.47 * Math.min(...dims))
    const g = r ? new RoundedBoxGeometry(...dims, 1, r) : new THREE.BoxGeometry(...dims)
    add(material, color, g, at, rotation)
  }
  function oval(material, color, at, radii, rotation, segments = 12) {
    const g = new THREE.SphereGeometry(1, segments, Math.ceil(segments * 0.67))
    add(material, color, g.scale(...radii), at, rotation)
  }
  function line(material, color, points, r, steps = points.length * 2) {
    const path = new THREE.CatmullRomCurve3(points.map(vector))
    add(material, color, new THREE.TubeGeometry(path, steps, r, 6, false))
  }
  // Surface of revolution with a variable radius along the limb.
  function limb(material, color, from, to, profile, depthRatio = 1, segments = 12) {
    const axis = vector(to).sub(vector(from))
    const length = axis.length()
    const g = rings(
      profile.map(([t, r]) => [t * length, r, r * depthRatio]),
      segments,
    )
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()))
    add(material, color, g, from)
  }
  draw({ add, block, oval, line, limb })
  for (const [material, geometries] of batches) {
    const merged = mergeGeometries(geometries)
    merged.translate(-pivot[0], -pivot[1], -pivot[2])
    const mesh = new THREE.Mesh(merged, finish[material])
    mesh.castShadow = mesh.receiveShadow = material !== 'lit'
    mesh.name = name + ' / ' + material
    node.add(mesh)
  }
  return node
}
// An embroidered emblem with a separate brow above the upright.
function emblem({ add }, color, at, width) {
  for (const points of [
    [
      [-0.5, 0.41],
      [-0.28, 0.47],
      [0, 0.49],
      [0.28, 0.47],
      [0.5, 0.41],
      [0.48, 0.355],
      [0.25, 0.408],
      [0, 0.421],
      [-0.25, 0.408],
      [-0.48, 0.355],
    ],
    [
      [-0.47, 0.32],
      [-0.11, 0.375],
      [0, 0.285],
      [0.11, 0.375],
      [0.47, 0.32],
      [0.385, 0.19],
      [0.32, 0.249],
      [0.095, 0.264],
      [0, -0.55],
      [-0.095, 0.264],
      [-0.32, 0.249],
      [-0.385, 0.19],
    ],
  ]) {
    const outline = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(width * x, width * y)))
    add('fabric', color, new THREE.ShapeGeometry(outline), at)
  }
}

function lowerBody({ add, block, line }, maya) {
  // Cargo trousers: offset the knees, ankles and toes for a planted stance.
  add(
    'fabric',
    pants,
    rings(
      [
        [0.825, 0.125, 0.08],
        [0.852, 0.161, 0.105, -0.012],
        [0.904, 0.177, 0.123, -0.014],
        [0.972, 0.165, 0.113],
        [1.007, 0.15, 0.105],
      ],
      18,
    ),
  )
  for (const side of sides) {
    const hip = 0.093 * side,
      knee = (maya ? 0.126 : 0.137) * side
    const x = (maya ? 0.147 : 0.178) * side
    const z = side * (maya ? -0.061 : 0.052)
    add(
      'fabric',
      pants,
      rings(
        [
          [0.128, 0.063, 0.061, z, x],
          [0.154, 0.074, 0.076, z, x],
          [0.177, 0.068, 0.07, z - 0.003, x],
          [0.194, 0.074, 0.072, z, x],
          [0.221, 0.067, 0.066, z, x],
          [0.314, 0.072, 0.078, z * 0.82 - 0.014, x * 0.92],
          [0.402, 0.068, 0.071, z * 0.7, knee * 1.04],
          [0.432, 0.071, 0.079, z * 0.63 + 0.002, knee * 1.02],
          [0.459, 0.07, 0.077, z * 0.57 + 0.006, knee],
          [0.473, 0.072, 0.08, z * 0.58 + 0.01, knee],
          [0.521, 0.074, 0.079, z * 0.51 + 0.014, knee],
          [0.562, 0.079, 0.084, z * 0.47 + 0.005, knee * 0.98],
          [0.584, 0.075, 0.082, z * 0.43 + 0.005, knee * 0.95],
          [0.635, 0.082, 0.092, z * 0.4, knee * 0.94],
          [0.762, 0.091, 0.1, z * 0.22, hip * 1.13],
          [0.871, 0.094, 0.103, -0.009, hip],
          [0.925, 0.081, 0.103, -0.01, hip * 0.98],
        ],
        14,
      ),
    )
    block('fabric', cloth, [0.189 * side, 0.706, z * 0.38 - 0.008], [0.045, 0.154, 0.119], 0.016)
    block('fabric', seam, [0.207 * side, 0.752, z * 0.38 - 0.008], [0.017, 0.055, 0.126], 0.006)
    block('fabric', piping, [0.217 * side, 0.749, z * 0.38 - 0.011], [0.003, 0.008, 0.072])
    block('fabric', leather, [knee, 0.49, z * 0.56 + 0.077], [0.113, 0.125, 0.034], 0.016, [
      -0.05,
      0,
      side * 0.043,
    ])
    for (const y of [0.467, 0.49, 0.513])
      block('fabric', pants, [knee, y, z * 0.56 + 0.094], [0.08, 0.006, 0.004], 0.002)
    // Two reflective ankle trims and a rubber safety toe over a welted sole.
    add(
      'fabric',
      piping,
      rings(
        [
          [0.228, 0.069, 0.068, z, x],
          [0.256, 0.071, 0.073, z * 0.94 - 0.006, x * 0.985],
        ],
        14,
      ),
    )
    add(
      'fabric',
      steel,
      rings(
        [
          [0.238, 0.073, 0.073, z * 0.98 - 0.002, x * 0.993],
          [0.245, 0.074, 0.074, z * 0.96 - 0.004, x * 0.99],
        ],
        14,
      ),
    )
    const toe = side * 0.147
    const boot = (color, h, depth, w, d, t, r) =>
      block('soft', color, [x + depth * sin(toe), h, z + depth * cos(toe)], [w, t, d], r, [0, toe, 0])
    boot(0x101418, 0.026, 0.052, 0.135, 0.291, 0.052, 0.023)
    boot(0x3e4549, 0.049, 0.052, 0.131, 0.287, 0.014, 0.006)
    boot(leather, 0.085, 0.057, 0.127, 0.268, 0.074, 0.033)
    boot(black, 0.084, 0.132, 0.131, 0.125, 0.068, 0.026)
    boot(leather, 0.133, 0.01, 0.119, 0.143, 0.112, 0.028)
    block('soft', black, [x + 0.084 * sin(toe), 0.144, z + 0.084 * cos(toe)], [0.091, 0.115, 0.044], 0.012, [
      -0.44,
      toe,
      0.065 * side,
    ])
    for (let j = 0; j < 4; j++) boot(piping, 0.175 - 0.014 * j, 0.093 + 0.006 * j, 0.076, 0.013, 0.008, 0.003)
    line(
      'fabric',
      seam,
      [
        [0.13 * side, 0.969, 0.078],
        [0.158 * side, 0.899, 0.059],
        [0.185 * side, 0.827, 0.009],
      ],
      0.004,
    )
  }
}

function torso(parts, maya, skin) {
  const { add, block, line } = parts
  const w = maya ? 0.937 : 1
  const shell = (color, rows, arc = PI) =>
    add(
      'fabric',
      color,
      rings(
        rows.map(([y, x, d, z]) => [y, w * x, d, z]),
        24,
        arc,
        0.86,
      ),
    )
  shell(cloth, [
    [0.974, 0.148, 0.097],
    [1.016, 0.159, 0.105],
    [1.034, 0.17, 0.115],
    [1.069, 0.164, 0.107],
    [1.086, 0.167, 0.113, -0.001],
    [1.117, 0.158, 0.111],
    [1.183, 0.161, 0.117, 0.002],
    [1.275, 0.185, 0.126, 0.004],
    [1.354, 0.193, 0.12],
    [1.389, 0.202, 0.108, -0.01],
    [1.414, 0.19, 0.099, -0.013],
    [1.433, 0.13, 0.085, -0.015],
    [1.45, 0.078, 0.065, -0.011],
  ])
  shell(seam, [
    [1.38, 0.206, 0.117, -0.007],
    [1.395, 0.205, 0.113, -0.009],
    [1.419, 0.191, 0.101, -0.013],
    [1.442, 0.131, 0.085, -0.014],
    [1.452, 0.083, 0.067, -0.008],
  ])
  shell(red, [
    [1.38, 0.207, 0.118, -0.007],
    [1.387, 0.207, 0.117, -0.008],
  ])
  // Neck and a high, piped collar.
  add(
    'soft',
    skin,
    rings([
      [1.41, 0.065, 0.062, -0.013],
      [1.476, 0.055, 0.054, -0.008],
      [1.552, 0.053, 0.058, 0.005],
    ]),
  )
  add(
    'fabric',
    black,
    rings([
      [1.42, 0.1, 0.087, -0.009],
      [1.453, 0.085, 0.078, -0.01],
      [1.484, 0.076, 0.068, -0.01],
    ]),
  )
  add(
    'fabric',
    red,
    rings([
      [1.477, 0.08, 0.072, -0.01],
      [1.485, 0.078, 0.069, -0.01],
    ]),
  )
  line(
    'fabric',
    black,
    [
      [0, 1.478, 0.059],
      [0, 1.392, 0.109],
      [0, 1.281, 0.13],
      [0, 1.132, 0.113],
      [0, 1.021, 0.109],
    ],
    0.006,
  )
  block('metal', steel, [0, 1.373, 0.117], [0.009, 0.033, 0.009], 0.003)
  for (const side of sides) {
    const px = side * 0.12 * w
    line(
      'fabric',
      seam,
      [
        [px, 1.03, 0.084],
        [px * 0.91, 1.168, 0.09],
        [px * 1.12, 1.307, 0.095],
        [px * 1.1, 1.387, 0.09],
      ],
      0.003,
    )
    block('fabric', seam, [px * 0.76, 1.114, 0.096], [0.103, 0.018, 0.014], 0.004, [
      0,
      side * 0.42,
      side * 0.35,
    ])
    block('fabric', piping, [px * 0.79, 1.15, -0.093], [0.012, 0.276, 0.013], 0.003, [0, 0, -side * 0.063])
  }
  emblem(parts, ice, [0.084, 1.329, 0.123], 0.049)
  // Radio, clip and an ID badge, with a recognisable photo/stripe layout.
  block('polymer', black, [-0.091, 1.312, 0.116], [0.074, 0.097, 0.017], 0.007, [0, -0.19, 0])
  block('fabric', ice, [-0.092, 1.31, 0.126], [0.062, 0.078, 0.004], 0.001, [0, -0.19, 0])
  block('metal', steel, [-0.091, 1.359, 0.126], [0.021, 0.024, 0.008], 0.003)
  block('fabric', piping, [-0.11, 1.321, 0.127], [0.019, 0.026, 0.005])
  for (let i = 0; i < 3; i++) block('fabric', black, [-0.082, 1.33 - 0.008 * i, 0.132], [0.023, 0.003, 0.003])
  block('fabric', red, [-0.092, 1.284, 0.13], [0.062, 0.014, 0.004], 0, [0, -0.19, 0])
  shell(black, [
    [0.966, 0.172, 0.121],
    [0.981, 0.176, 0.12],
    [1.022, 0.172, 0.114],
  ])
  block('metal', piping, [0, 0.997, 0.123], [0.094, 0.05, 0.021], 0.009)
  block('polymer', black, [0, 0.997, 0.132], [0.069, 0.031, 0.008], 0.003)
  block('polymer', black, [-0.182, 1.018, -0.034], [0.068, 0.142, 0.092], 0.014)
  block('polymer', rubber, [-0.207, 1.023, -0.034], [0.027, 0.108, 0.072], 0.008)
  for (let i = 0; i < 6; i++)
    block('polymer', piping, [-0.222, 1.003 + 0.009 * i, -0.034], [0.004, 0.003, 0.049])
  block('polymer', red, [-0.2, 1.093, -0.015], [0.017, 0.018, 0.021], 0.004)
  line(
    'soft',
    black,
    [
      [-0.187, 1.06, -0.067],
      [-0.184, 1.133, -0.067],
      [-0.171, 1.201, -0.06],
    ],
    0.006,
  )
}
function face(parts, maya, skin) {
  const { add, block, oval, line } = parts
  const temple = maya ? 0.077 : 0.081
  const shadow = maya ? 0x9b5748 : 0x804330
  const helmet = maya ? 0xf2f5f7 : 0xdde2e6
  add(
    'soft',
    skin,
    rings(
      [
        [1.486, 0.022, 0.04, 0.046],
        [1.498, maya ? 0.043 : 0.051, 0.069, 0.021],
        [1.523, maya ? 0.056 : 0.064, 0.08, 0.012],
        [1.56, 0.072, 0.092, 0.002],
        [1.582, temple, 0.097, -0.004],
        [1.632, temple, 0.094, -0.004],
        [1.677, 0.067, 0.079, -0.01],
        [1.695, 0.041, 0.061, -0.011],
      ],
      24,
      PI,
      0.91,
    ),
  )
  add(
    'soft',
    skin,
    rings(
      [
        [1.54, 0.008, 0.01, 0.092],
        [1.55, 0.015, 0.015, 0.095],
        [1.555, 0.011, 0.021, 0.095],
        [1.576, 0.009, 0.01, 0.092],
        [1.588, 0.006, 0.008, 0.087],
      ],
      12,
    ),
  )
  for (const side of sides) {
    oval('soft', shadow, [0.01 * side, 1.546, 0.102], [0.0036, 0.0022, 0.003])
    oval('soft', skin, [temple * side, 1.563, -0.004], [0.014, 0.027, 0.017])
  }
  const lip = maya ? 0x904d46 : 0x79463a
  oval('soft', lip, [0, 1.521, 0.093], [0.017, 0.004, 0.0032])
  line(
    'soft',
    0x502829,
    [
      [-0.02, 1.526, 0.09],
      [0, 1.524, 0.096],
      [0.019, 1.526, 0.09],
    ],
    0.00165,
  )
  if (!maya) {
    add(
      'soft',
      hair,
      rings(
        [
          [1.476, 0.024, 0.036, 0.047],
          [1.49, 0.051, 0.063, 0.031],
          [1.5, 0.057, 0.072, 0.023],
          [1.513, 0.063, 0.076, 0.019],
        ],
        20,
        PI,
        0.85,
      ),
    )
    oval('soft', hair, [0, 1.535, 0.095], [0.008, 0.004, 0.005])
    for (const s of sides) {
      oval('soft', hair, [s * 0.055, 1.516, 0.038], [0.013, 0.032, 0.034], [-0.09, s * 0.34, -s * 0.36])
      line(
        'soft',
        hair,
        [
          [s * 0.013, 1.499, 0.086],
          [s * 0.035, 1.514, 0.077],
          [s * 0.06, 1.539, 0.05],
          [s * 0.069, 1.572, 0.027],
        ],
        0.011,
      )
      line(
        'soft',
        hair,
        [
          [s * 0.003, 1.535, 0.095],
          [s * 0.017, 1.533, 0.093],
          [s * 0.028, 1.524, 0.085],
          [s * 0.03, 1.505, 0.08],
        ],
        0.0055,
      )
    }
  } else {
    oval('soft', hair, [0, 1.572, -0.108], [0.059, 0.056, 0.061])
    oval('soft', 0x312322, [0, 1.567, -0.144], [0.055, 0.049, 0.042])
    oval('fabric', black, [0, 1.561, -0.127], [0.053, 0.052, 0.015])
  }
  oval('soft', hair, [0, 1.607, -0.055], [0.073, 0.083, 0.058])
  // A curved, smoked one-piece safety lens with polished upper and lower rims.
  const shield = (mat, shade, rows, arc) => add(mat, shade, rings(rows, 26, arc, 0.8))
  shield(
    'polymer',
    black,
    [
      [1.567, 0.086, 0.108],
      [1.572, 0.089, 0.111],
      [1.605, 0.092, 0.112],
      [1.619, 0.09, 0.11],
    ],
    1.63,
  )
  shield(
    'lens',
    0x244555,
    [
      [1.571, 0.089, 0.112],
      [1.582, 0.092, 0.1145],
      [1.603, 0.093, 0.114],
      [1.611, 0.092, 0.113],
    ],
    1.58,
  )
  shield(
    'metal',
    steel,
    [
      [1.608, 0.094, 0.115],
      [1.611, 0.094, 0.115],
    ],
    1.48,
  )
  shield(
    'polymer',
    0x23282d,
    [
      [1.618, 0.091, 0.112],
      [1.635, 0.092, 0.113],
    ],
    1.45,
  )
  // Injection-molded hard hat with an overhung lip, spine, and vents.
  add(
    'polymer',
    helmet,
    rings(
      [
        [1.618, 0.099, 0.117, -0.009],
        [1.63, 0.104, 0.12, -0.01],
        [1.66, 0.101, 0.115, -0.009],
        [1.694, 0.09, 0.105, -0.009],
        [1.718, 0.071, 0.087, -0.009],
        [1.736, 0.042, 0.053, -0.009],
        [1.741, 0.014, 0.019, -0.009],
      ],
      24,
    ),
  )
  add(
    'polymer',
    black,
    rings(
      [
        [1.616, 0.104, 0.13, 0.001],
        [1.621, 0.109, 0.135, 0.003],
      ],
      24,
    ),
  )
  add(
    'polymer',
    helmet,
    rings(
      [
        [1.62, 0.11, 0.137, 0.004],
        [1.625, 0.111, 0.137, 0.004],
        [1.63, 0.106, 0.133, 0.003],
      ],
      24,
    ),
  )
  for (const s of sides) {
    line(
      'polymer',
      helmet,
      [
        [s * 0.023, 1.668, 0.099],
        [s * 0.022, 1.722, 0.066],
        [s * 0.021, 1.739, -0.004],
        [s * 0.024, 1.719, -0.075],
        [s * 0.032, 1.67, -0.111],
      ],
      0.0055,
    )
    for (let i = 0; i < 3; i++)
      block(
        'polymer',
        rubber,
        [s * (0.096 - i * 0.003), 1.669, -0.024 - i * 0.015],
        [0.006, 0.006, 0.011],
        0.002,
      )
    // The outer shell of the hearing protector sits on a padded cushion.
    oval('soft', black, [s * 0.088, 1.565, -0.012], [0.027, 0.05, 0.042])
    block('polymer', seam, [s * 0.103, 1.568, -0.012], [0.039, 0.081, 0.067], 0.015)
    block('polymer', red, [s * 0.119, 1.569, -0.012], [0.015, 0.065, 0.054], 0.007)
    block('polymer', rubber, [s * 0.126, 1.569, -0.012], [0.01, 0.051, 0.04], 0.005)
    line(
      'metal',
      steel,
      [
        [s * 0.093, 1.66, -0.018],
        [s * 0.114, 1.633, -0.022],
        [s * 0.132, 1.579, -0.018],
      ],
      0.005,
    )
    block('metal', steel, [s * 0.132, 1.571, -0.013], [0.008, 0.016, 0.016], 0.004)
  }
  emblem(parts, red, [0, 1.658, 0.11], 0.038)
  line(
    'soft',
    black,
    [
      [-0.118, 1.55, 0.012],
      [-0.104, 1.535, 0.065],
      [-0.072, 1.527, 0.096],
      [-0.042, 1.525, 0.112],
    ],
    0.0038,
  )
  oval('fabric', black, [-0.037, 1.525, 0.111], [0.016, 0.008, 0.009])
}
function sleeves(parts, maya, side) {
  const { block, limb, oval, line } = parts
  const hip = !maya && side > 0
  const shoulder = [side * (maya ? 0.184 : 0.204), 1.358, -0.011]
  const elbow = maya ? [0.236 * side, 1.077, 0.049] : hip ? [0.366, 1.115, -0.063] : [-0.271, 1.061, -0.03]
  const wrist = maya ? [0.165 * side, 1.118, 0.275] : hip ? [0.225, 0.981, 0.075] : [-0.258, 0.799, 0.041]
  limb(
    'fabric',
    cloth,
    shoulder,
    elbow,
    [
      [-0.193, 0.021],
      [-0.166, 0.043],
      [-0.07, 0.061],
      [0.007, 0.069],
      [0.219, 0.071],
      [0.39, 0.067],
      [0.44, 0.069],
      [0.48, 0.063],
      [0.67, 0.06],
      [0.76, 0.057],
      [0.79, 0.061],
      [0.84, 0.057],
      [0.9, 0.061],
      [1, 0.054],
      [1.11, 0.041],
      [1.15, 0.013],
    ],
    1.11,
  )
  limb(
    'fabric',
    black,
    shoulder,
    elbow,
    [
      [-0.165, 0.047],
      [-0.078, 0.063],
      [0.012, 0.071],
      [0.246, 0.073],
    ],
    1.11,
  )
  limb(
    'fabric',
    red,
    shoulder,
    elbow,
    [
      [0.242, 0.074],
      [0.274, 0.073],
    ],
    1.115,
  )
  limb(
    'fabric',
    piping,
    shoulder,
    elbow,
    [
      [0.686, 0.063],
      [0.739, 0.062],
    ],
    1.115,
  )
  limb(
    'fabric',
    cloth,
    elbow,
    wrist,
    [
      [-0.12, 0.015],
      [-0.08, 0.035],
      [0, 0.054],
      [0.113, 0.057],
      [0.18, 0.054],
      [0.216, 0.056],
      [0.37, 0.052],
      [0.75, 0.042],
      [0.783, 0.045],
      [0.826, 0.042],
      [0.95, 0.038],
      [0.99, 0.036],
    ],
    1.066,
  )
  limb(
    'fabric',
    leather,
    elbow,
    wrist,
    [
      [0.85, 0.044],
      [1.026, 0.039],
    ],
    1.1,
  )
  limb(
    'fabric',
    steel,
    elbow,
    wrist,
    [
      [0.8, 0.046],
      [0.834, 0.045],
    ],
    1.1,
  )
  if (maya) {
    oval('soft', rubber, [0.153 * side, 1.133, 0.302], [0.034, 0.036, 0.057], [0.2, 0, side * 0.36])
    for (let i = 0; i < 4; i++) {
      const y = 1.11 + i * 0.011,
        z = 0.299 + i * 0.012
      line(
        'soft',
        black,
        [
          [0.159 * side, y, z],
          [0.132 * side, y, z + 0.004],
          [0.106 * side, y + 0.008, z + 0.011],
        ],
        0.007,
      )
    }
    line(
      'soft',
      black,
      [
        [0.157 * side, 1.146, 0.286],
        [0.137 * side, 1.16, 0.291],
        [0.118 * side, 1.168, 0.307],
      ],
      0.01,
    )
  } else if (hip) {
    oval('soft', rubber, [0.194, 0.939, 0.084], [0.039, 0.067, 0.028], [0.1, 0, -0.58])
    for (let i = 0; i < 4; i++) {
      const x = 0.149 + i * 0.014
      line(
        'soft',
        black,
        [
          [x + 0.018, 0.924, 0.078],
          [x, 0.891, 0.079],
          [x - 0.012, 0.874, 0.059],
        ],
        0.0085,
      )
    }
    line(
      'soft',
      black,
      [
        [0.195, 0.955, 0.075],
        [0.2, 0.941, 0.043],
        [0.199, 0.91, 0.029],
      ],
      0.012,
    )
  } else {
    block('soft', rubber, [-0.256, 0.754, 0.049], [0.056, 0.102, 0.086], 0.027, [0.12, 0, 0.024])
    for (let i = 0; i < 4; i++) {
      const z = 0.02 + i * 0.018,
        taper = 0.003 * (i - 2) ** 2
      const end = [-0.238, 0.673 + taper, z + 0.013]
      line('soft', rubber, [[-0.268, 0.733, z], [-0.263, 0.687 + taper, z + 0.009], end], 0.011)
      oval('soft', rubber, end, [0.011, 0.011, 0.011], null, 8)
    }
    line(
      'soft',
      black,
      [
        [-0.254, 0.775, 0.074],
        [-0.237, 0.745, 0.099],
        [-0.234, 0.719, 0.102],
      ],
      0.012,
    )
  }
}
// Tablet coordinates are local to its face. It tips upward into Maya's hands.
function tablet({ block }) {
  const theta = 0.835
  const pad = (material, color, x, y, z, width, height, depth, radius) => {
    const center = [x, 1.158 + y * cos(theta) - z * sin(theta), 0.328 + y * sin(theta) + z * cos(theta)]
    block(material, color, center, [width, height, depth], radius, [theta, 0, 0])
  }
  pad('soft', black, 0, 0, 0, 0.295, 0.189, 0.021, 0.009)
  pad('metal', piping, 0, 0, 0.01, 0.262, 0.171, 0.006, 0.003)
  pad('polymer', rubber, -0.116, 0.071, 0.014, 0.029, 0.017, 0.004, 0.002)
  pad('lens', black, -0.121, 0.071, 0.017, 0.011, 0.011, 0.004, 0.002)
  pad('metal', steel, 0, 0, 0.014, 0.046, 0.005, 0.002)
  pad('metal', steel, 0, -0.014, 0.014, 0.006, 0.023, 0.002)
  pad('lit', 0x153349, 0, 0, -0.011, 0.261, 0.154, 0.002)
  pad('lit', 0xb2e8fa, 0.067, 0.058, -0.0125, 0.09, 0.006, 0.002)
  pad('lit', 0xe44039, -0.103, 0.058, -0.0125, 0.032, 0.007, 0.002)
  for (let i = 0; i < 7; i++) {
    const h = 0.036 + 0.017 * sin(1.19 * i)
    pad('lit', 0x5bc1d7, -0.116 + i * 0.014, h / 2 - 0.051, -0.0125, 0.01, h, 0.002)
    pad('lit', i === 4 ? 0xffbe58 : 0x8eb9cb, 0.054, 0.027 - i * 0.013, -0.0125, 0.092, 0.004, 0.002)
  }
}

export function createCrew(id) {
  const maya = id === 'maya'
  const skin = maya ? 0xe1ad90 : 0xbd825f
  const group = new THREE.Group()
  group.name = maya ? 'Maya Chen' : 'Luis Ortega'
  group.scale.setScalar(maya ? 0.99 : 1.016)
  const floor = [0, 0, 0],
    hip = [0, 0.981, 0],
    neck = [0, 1.576, 0.006]

  rig(group, 'Work trousers', floor, floor, (parts) => lowerBody(parts, maya))
  const upper = rig(group, 'Jacket', floor, hip, (parts) => {
    torso(parts, maya, skin)
    for (const s of sides) sleeves(parts, maya, s)
    if (maya) tablet(parts)
  })
  const head = rig(upper, 'Headset', hip, neck, (parts) => face(parts, maya, skin))

  // All motion is a pure function of simulation time, including the pauses.
  function update(t) {
    const phase = maya ? t : t + 1.87
    const breath = sin(1.48 * phase)
    const glance = (1 + Math.tanh(3.6 * (sin(0.61 * phase - 1.4) - 0.42))) / 2
    upper.position.y = hip[1] + 0.003 * breath
    upper.rotation.set(
      0.014 + 0.009 * breath,
      0.039 * sin(0.62 * phase),
      (maya ? 0.016 : -0.031) + 0.008 * sin(0.97 * phase),
    )
    head.rotation.set(
      0.039 + 0.017 * sin(1.82 * phase) + (maya ? 0.368 : 0.076) * glance,
      (maya ? 0.089 : -0.105) * sin(0.88 * phase) - (maya ? 0.044 : 0.35) * glance,
      0.019 * sin(1.08 * phase) - 0.017 * glance,
      'YXZ',
    )
  }
  update(0)
  return { group, update, head }
}
