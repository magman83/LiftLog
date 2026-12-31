// The 3D view of an exercise. Built into anim3d.js with: sh tools/player/build.sh
// asset.ts, skin.ts and paint.ts are unchanged from https://github.com/cihataykas/talktofit-3d-exercises (MIT, licenses/),
// and equipment(), primitive(), stretch(), place(), floor() and the skin shader come from its player. The rest is Lift Log's own:
// one exercise at a time, its own muscle percentages as colour, turning in every direction, and the camera moves for the wrong forms.
import * as THREE from 'three'
import { Library, type Asset, type Framing, type Header, type Sex } from './asset'
import { paintMuscles, paintSpot } from './paint'
import { Skin, type Weights } from './skin'
import * as gym from './clips'
import { CLIPS2, MISTAKES2, TIPS2 } from './stretch'

const CLIPS = { ...gym.CLIPS, ...CLIPS2 }, TIPS = { ...gym.TIPS, ...TIPS2 }, MISTAKES = { ...gym.MISTAKES, ...MISTAKES2 }
const FOV = 6, RED = 0xe22a16, STEEL = [0xd4dcde, 0xbac1c2]
const BEHIND = new Set(['la', 'ub', 'rd', 'lb', 'ca'])
interface View { at: THREE.Vector3; yaw: number; pit: number; tall: number; wide: number }
const ease = (t: number) => t * t * (3 - 2 * t)
const libs = new Map<string, Library>()
const textures = new Map<string, Promise<ImageBitmap | HTMLImageElement>>()

export const has = (k: string) => k in CLIPS
export const keys = () => Object.keys(CLIPS)
/** For the tools that draw pictures. */
export const clips = CLIPS, mistakes = MISTAKES

const picture = (url: string) => { let p = textures.get(url); if (!p) { p = new THREE.ImageLoader().loadAsync(url); p.catch(() => textures.delete(url)); textures.set(url, p) } return p }

export async function mount(box: HTMLElement, key: string, split: Record<string, number>, { base = '', still = false, body = 'm' } = {}) {
  const [id, muscles, turn] = CLIPS[key], sex: Sex = body === 'f' ? 'female' : 'male', root = base + 'ex3d'
  const lib = libs.get(root) ?? new Library(root); libs.set(root, lib)
  const clip = await lib.clip(id, sex), h = clip.header, { pieces = [], rigid = [] } = h
  const [bones, moving, fixed, image, ...machine] = await Promise.all([
    lib.rig(h.rig), h.prop ? lib.equipment(h.prop) : null, h.stationary ? lib.equipment(h.stationary) : null, picture(lib.skin(sex)),
    ...[...pieces.map(([n]) => n), ...rigid].map(n => lib.equipment(n)),
  ])
  if (!box.isConnected) return null
  const skin = new Skin(clip, bones), scene = new THREE.Scene(), group = new THREE.Group(), cam = new THREE.PerspectiveCamera(FOV, 1, .1, 200)
  const cv = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: still })
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); box.prepend(cv)
  scene.add(group, new THREE.HemisphereLight(0xffffff, 0xaab4c0, 1.35))
  const lamps = ([[2.3, -2.5, 5, 3.5], [.8, 2.5, 2, -3]] as const).map(([s, ...at]) => { const l = new THREE.DirectionalLight(0xffffff, s); scene.add(l, l.target); return { l, at: new THREE.Vector3(...at) } })

  // The body
  const geo = new THREE.BufferGeometry(), count = skin.weld.length
  for (const [n, size] of [['position', 3], ['normal', 3], ['paint', 1]] as const) geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(count * size), size))
  geo.setAttribute('uv', new THREE.BufferAttribute(bones.array('uv', Uint16Array), 2, true)); geo.setIndex(new THREE.BufferAttribute(skin.indices, 1))
  const map = new THREE.Texture(image as HTMLImageElement); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.needsUpdate = true
  const figure = new THREE.Mesh(geo, skinMaterial(map)); figure.frustumCulled = false; group.add(figure)

  // The equipment
  if (fixed) group.add(equipment(fixed))
  const props: [number | null, THREE.Object3D][] = []
  if (moving) { const m = equipment(moving); (skin.propJoints.length ? skin.propJoints : [null]).forEach((j, i) => props.push([j, i ? m.clone() : m])); group.add(...props.map(p => p[1])) }
  const parts: THREE.Mesh[] = []
  for (const p of h.parts ?? []) { const m = primitive(p); group.add(m); if (p.length === 4) parts.push(m); else stretch(m, p, 4) }
  const turning: THREE.Mesh[] = []
  machine.forEach((a, i) => { const m = equipment(a); if (i < pieces.length) place(m, pieces[i].slice(1) as number[], 0); else turning.push(m); group.add(m) })
  if (h.shadows) group.add(floor(h.shadows))

  // Colour: the hardest working muscle is full red, the others follow the percentages of the exercise
  const top = Math.max(...Object.values(split)) || 1
  const weights = paintMuscles(skin, muscles.map(([k, share]) => { const v = k === '*' ? share : split[k] ? split[k] / top * share : 0; /* * is a stretch: as strong as the clip says */ return v ? .8 * Math.min(1, .12 + .88 * v) : 0 }))
  const paint = geo.getAttribute('paint') as THREE.BufferAttribute, colour = (w: Float32Array) => { skin.weld.forEach((v, i) => paint.setX(i, w[v])); paint.needsUpdate = true }; colour(weights)

  // The camera: the view that comes with the exercise, from behind when the back of the body does the work
  const f: Framing = h.camera, main = Object.keys(split).sort((a, b) => split[b] - split[a])[0], deg = 180 / Math.PI
  const target = new THREE.Vector3(...f.center), len = Math.hypot(...f.from), pit0 = Math.asin(f.from[1] / len) * deg
  let yaw0 = Math.atan2(f.from[0], f.from[2]) * deg
  if (typeof turn === 'number') yaw0 = turn; else if (!(key in CLIPS2) && BEHIND.has(main) && Math.abs(yaw0) < 90) yaw0 = Math.sign(yaw0 || 1) * (180 - Math.abs(yaw0))
  let yaw = yaw0, pit = pit0, tall = f.height, wide = f.width, shift = .06
  let form: Weights = { good: 1 }, change: { from: Weights; to: string; t: number } | null = null, move: { from: View; to: View; t: number } | null = null
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
  let play = true, slow = false, clock = 0, shown = -1, last = 0, raf = 0, dead = false, dirty = true, W = 0, H = 0

  const look = (v: View) => { target.copy(v.at); yaw = v.yaw; pit = v.pit; tall = v.tall; wide = v.wide; dirty = true }
  const pose = (n: number) => {
    skin.pose(n, form); shown = n; dirty = true
    const p = geo.getAttribute('position').array as Float32Array, q = geo.getAttribute('normal').array as Float32Array
    for (let i = 0; i < count; i++) { const k = 3 * skin.weld[i]; for (let c = 0; c < 3; c++) { p[3 * i + c] = skin.points[k + c]; q[3 * i + c] = skin.normals[k + c] } }
    geo.getAttribute('position').needsUpdate = geo.getAttribute('normal').needsUpdate = true
    for (const [j, o] of props) if (j === null) o.position.copy(skin.bar); else skin.hold(j, o.position, o.quaternion)
    parts.forEach((o, i) => stretch(o, skin.ends, 6 * i)); turning.forEach((o, i) => place(o, skin.places, 7 * i))
  }
  const draw = () => {
    dirty = false; const w = box.clientWidth, hh = box.clientHeight; if (!w || !hh) return
    if (w !== W || hh !== H) { r.setSize(w, hh, false); W = w; H = hh; cam.aspect = w / hh; cam.setViewOffset(w, hh, 0, still ? 0 : hh * shift, w, hh); cam.updateProjectionMatrix() }
    const a = yaw / deg, e = pit / deg, D = (still ? 1 : 1.1) * Math.max(tall, wide / cam.aspect) / (2 * Math.tan(FOV / 2 / deg)), dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    cam.position.copy(target).addScaledVector(dir, D); cam.lookAt(target)
    // The light comes along, so the side you look at is never dark
    for (const { l, at } of lamps) { l.position.copy(at).applyAxisAngle(up, a); l.target.position.set(0, 0, 0) }
    r.render(scene, cam)
  }
  const loop = (n: number) => {
    if (dead) return; if (!cv.isConnected) return api.dispose(); raf = requestAnimationFrame(loop)
    const dt = Math.min(1 / 12, (n - last) / 1000 || 0); last = n
    let stale = false
    if (change) { const c = change, k = ease(c.t = Math.min(1, c.t + dt / .5)); form = Object.fromEntries(Object.entries(c.from).map(([m, w]) => [m, w * (1 - k)])); form[c.to] = (form[c.to] ?? 0) + k; if (c.t === 1) { form = { [c.to]: 1 }; change = null } stale = true }
    if (move) { const { from: a, to: b } = move, k = ease(move.t = Math.min(1, move.t + dt / .5)), mix = (p: number, q: number) => p + (q - p) * k; look({ at: a.at.clone().lerp(b.at, k), yaw: mix(a.yaw, b.yaw), pit: mix(a.pit, b.pit), tall: mix(a.tall, b.tall), wide: mix(a.wide, b.wide) }); if (move && move.t === 1) move = null }
    if (play && !document.hidden) { clock = (clock + dt * h.fps * (slow ? .4 : 1) * (1 + (skin.rushes ? form.tempo ?? 0 : 0))) % skin.frames; stale ||= Math.floor(clock) !== shown }
    if (stale) pose(Math.floor(clock))
    if (dirty) draw()
  }
  // A swipe up or down scrolls the page. A drag that starts sideways turns the body, and from then on in every direction.
  // Holding the finger still for a moment first gives every direction from the start. A mouse always turns.
  let px = 0, py = 0, on: number | null = null, grip = false, held = 0
  Object.assign(cv.style, { touchAction: 'pan-y', cursor: 'grab', userSelect: 'none', webkitUserSelect: 'none', webkitTouchCallout: 'none' })
  const end = () => { on = null; grip = false; clearTimeout(held) }
  cv.addEventListener('pointerdown', e => {
    if (on !== null) return; on = e.pointerId; px = e.clientX; py = e.clientY; grip = e.pointerType !== 'touch'
    if (grip) cv.setPointerCapture(on); else held = window.setTimeout(() => { grip = true }, 170)
  })
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== on) return; const dx = e.clientX - px, dy = e.clientY - py
    if (!grip) { if (Math.hypot(dx, dy) < 7) return; if (Math.abs(dx) < Math.abs(dy)) return end(); clearTimeout(held); grip = true }
    yaw -= dx * .55; pit = Math.max(-85, Math.min(85, pit + dy * .45)); px = e.clientX; py = e.clientY; dirty = true; if (move) for (const m of [move.from, move.to]) { m.yaw = yaw; m.pit = pit }
  })
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => { if ((e as PointerEvent).pointerId === on) end() })
  cv.addEventListener('touchmove', e => { if (grip && e.cancelable) e.preventDefault() }, { passive: false })
  cv.addEventListener('contextmenu', e => e.preventDefault())
  const ro = new ResizeObserver(() => { dirty = true }); ro.observe(box)
  const api = {
    tip: TIPS[key] ?? '', mistakes: MISTAKES[id].map(m => m[2]), skin, cam: () => [yaw, pit],
    /** One picture: t from 0 to 1 through the movement, zoomed in on the body when size is given. */
    still(t: number, y = yaw0, zoom?: { at: [number, number, number]; size: number }) { play = false; yaw = y; if (zoom) { target.set(...zoom.at); tall = wide = zoom.size } pose(Math.min(skin.frames - 1, Math.round(t * skin.frames))); draw() },
    /** The wrong form with this number, or the correct one. A wrong form is seen from its best side, with its place marked; the correct form is then seen from there too. */
    form(n: number | null) {
      const m = n === null ? null : MISTAKES[id][n], to = m ? m[0] : 'good', g = m ? h.guides?.[m[0]] : null
      if (calm) { form = { [to]: 1 }; change = null; pose(shown) } else change = { from: { ...form }, to, t: 0 }
      colour((g?.radius && paintSpot(skin, m![1], g.radius)) || (m ? weights.map(() => 0) : weights)); dirty = true
      const now = { at: target.clone(), yaw, pit, tall, wide }, next = { ...home, at: home.at.clone(), yaw, pit }
      if (g) { const s = Math.hypot(...g.from), y = Math.atan2(g.from[0], g.from[2]) * deg; next.yaw = yaw + ((y - yaw) % 360 + 540) % 360 - 180; next.pit = Math.asin(g.from[1] / s) * deg; next.at.lerp(new THREE.Vector3(...g.center), .4); next.tall = Math.max(.85 * next.tall, 2 * Math.max(top3 - next.at.y, next.at.y - low3) + .12); next.wide *= .85 }
      if (calm) { move = null; look(next) } else move = { from: now, to: next, t: 0 }
    },
    toggle: () => play = !play, slow: () => slow = !slow,
    dispose() {
      if (dead) return; dead = true; cancelAnimationFrame(raf); ro.disconnect(); map.dispose()
      group.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose() } } }); r.dispose(); r.forceContextLoss()
    },
  }
  let low3 = 0, top3 = 0
  if (!still) { // Look mostly at the body: next to a tall machine it would be small
    const lo = [9, 9, 9], hi = [-9, -9, -9]
    for (let i = 0; i < 8; i++) { skin.pose(Math.floor(i * skin.frames / 8), { good: 1 }); for (let j = 0; j < skin.points.length; j++) { const v = skin.points[j], c = j % 3; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v } }
    low3 = lo[1]; top3 = hi[1]; const mid = new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), bh = hi[1] - lo[1] + .12, bw = Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) + .1
    target.lerp(mid, .6); tall = Math.min(tall, Math.max(.4 * tall + .6 * bh, bh + 2 * Math.abs(mid.y - target.y))); wide = Math.min(wide, Math.max(.4 * wide + .6 * bw, bw + 2 * Math.hypot(mid.x - target.x, mid.z - target.z)))
  }
  const home: View = { at: target.clone(), yaw, pit, tall, wide }
  if (calm) play = false
  clock = calm ? Math.floor(skin.frames / 2) : 0; pose(clock); draw(); if (!still) raf = requestAnimationFrame(loop)
  return api
}

function skinMaterial(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, color: 0xd3dce6, roughness: .6, side: THREE.DoubleSide }), tint = { value: new THREE.Color(RED) }
  m.onBeforeCompile = s => {
    s.uniforms.paint_tint = tint
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float paint;\nvarying float vPaint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint;')
    // The colour is mixed with the picture of the skin, so the muscle fibres stay visible
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPaint;\nuniform vec3 paint_tint;').replace('#include <map_fragment>', `#include <map_fragment>
      float mark = smoothstep(0.0, 1.0, clamp(vPaint, 0.0, 1.0));
      vec3 red = paint_tint * (0.55 + 0.9 * dot(diffuseColor.rgb, vec3(0.333)));
      diffuseColor.rgb = mix(diffuseColor.rgb, red, 0.94 * mark);`)
  }
  return m
}

function equipment(asset: Asset<Header>) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(asset.floats('positions'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(asset.floats('normals'), 3)); g.setIndex(new THREE.BufferAttribute(asset.array('indices', Uint16Array), 1))
  let start = 0
  return new THREE.Mesh(g, asset.header.colors.map((color, i) => { g.addGroup(start, asset.header.counts[i], i); start += asset.header.counts[i]; return new THREE.MeshStandardMaterial({ color, roughness: .6, side: THREE.DoubleSide }) }))
}
/** Benches, bands and machines are made of cylinders, boxes and balls. */
function primitive([shape, width, depth, color]: number[]) {
  const g = shape === 0 ? new THREE.CylinderGeometry(.5, .5, 1, 24) : shape === 1 ? new THREE.BoxGeometry() : new THREE.SphereGeometry(.5, 24, 16)
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: STEEL.includes(color) ? .35 : .72 })); m.scale.set(width, 1, depth); return m
}
const up = new THREE.Vector3(0, 1, 0), head = new THREE.Vector3(), tail = new THREE.Vector3()
function stretch(m: THREE.Mesh, e: ArrayLike<number>, at: number) {
  tail.set(e[at], e[at + 1], e[at + 2]); head.set(e[at + 3], e[at + 4], e[at + 5]); const len = tail.distanceTo(head)
  if (!(m.visible = len > .0001)) return; m.position.lerpVectors(tail, head, .5); m.scale.y = len; m.quaternion.setFromUnitVectors(up, head.sub(tail).divideScalar(len))
}
function place(m: THREE.Mesh, at: ArrayLike<number>, i: number) { m.position.set(at[i], at[i + 1], at[i + 2]); m.quaternion.set(at[i + 3], at[i + 4], at[i + 5], at[i + 6]).normalize() }
function floor(spots: [number, number, number, number][]) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!
  for (const [a, z, rad, o] of spots) { const [cx, cy, R] = [(a + 1.25) * 204.8, (z + 1.25) * 204.8, rad * 204.8], g = x.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(0,0,0,${o})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512) }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m
}
