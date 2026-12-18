import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createCar, rollCar } from '../src/world/car.js'
import { createCrew } from '../src/world/crew.js'
import { createRobot } from '../src/world/robot.js'
import { VIEWS } from '../src/world/scene.js'
import { cases, CREW } from '../src/scenarios.js'

const near = (a, b, tolerance = 1e-5) => assert.ok(Math.abs(a - b) < tolerance, a + ' differs from ' + b)
const bounds = (model) => new Box3().setFromObject(model, true)

test('every inspection and crew member has its own valid camera shot', () => {
  const keys = new Set([...Object.keys(CREW), ...cases.flatMap((c) => c.items.map((item) => item[0]))])
  for (const key of keys) {
    const [eye, target, fov] = VIEWS[key]
    assert.ok(eye.every(Number.isFinite) && target.every(Number.isFinite))
    assert.ok(fov > 0 && fov < 100)
    assert.ok(new Vector3(...eye).distanceTo(new Vector3(...target)) > 0.5)
  }
})

test('moving the car turns both axles without moving the next car or changing ride height', () => {
  const car = createCar(undefined, { rolling: true })
  const other = car.clone()
  const initial = bounds(car)
  const axles = car.children.filter((part) => part.name === 'Axle')
  assert.equal(axles.length, 2)
  near(initial.min.y, 0)
  near(initial.max.z - initial.min.z, 4.78, 0.1)
  for (const distance of [1.4, 5.6, 5.6, 0]) {
    rollCar(car, distance)
    const box = bounds(car)
    near(box.min.z, initial.min.z + distance)
    near(box.max.z, initial.max.z + distance)
    near(box.min.y, initial.min.y, 0.002)
    near(box.max.y, initial.max.y)
    for (const axle of axles) near(axle.rotation.x * 0.368, distance)
  }
  near(other.position.z, 0)
  for (const part of other.children) near(part.rotation.x, 0)
  const parked = bounds(createCar())
  near(parked.max.distanceTo(initial.max), 0)
  near(parked.min.distanceTo(initial.min), 0)
})

test('probe movement is deterministic and reaches over the correct side of the carrier', () => {
  const arm = createRobot(0)
  const probe = (t) => {
    arm.update(t)
    return arm.tip.getWorldPosition(new Vector3())
  }
  const start = probe(0)
  for (let i = 1; i <= 48; i++) {
    const p = probe((11.8 * i) / 48)
    assert.ok(Math.abs(p.x) < 0.4 && p.y > 1.4 && p.y < 2 && p.z > 1.6 && p.z < 2.1)
  }
  assert.ok(start.distanceTo(probe(3)) > 0.1)
  near(start.distanceTo(probe(0)), 0)
})

test('animated crew stay grounded and resume the same pose at the same time', () => {
  for (const id of Object.keys(CREW)) {
    const { group, head, update } = createCrew(id)
    const first = head.getWorldPosition(new Vector3())
    for (const t of [2, 4, 8, 13]) {
      update(t)
      const box = bounds(group)
      near(box.min.y, 0, 0.012)
      assert.ok(box.max.y > 1.6 && box.max.y < 2)
    }
    update(0)
    near(head.getWorldPosition(new Vector3()).distanceTo(first), 0)
  }
})
