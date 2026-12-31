const CELL = 2
const RESIDUE = 0.35
/** Columns per clod, and how fast a clod that was knocked up falls back, px/s². */
const CLOD = 4
const CLOD_FALL = 1700
const REPOSE = 0.95
/** Slopes may stay this much too steep, px per column: without it a heap creeps for minutes. */
const SLACK = 0.06
const EDGE_REPOSE = 2.1
const EDGE_ZONE = 26
const EDGE_HOLD = 7
/** Snow gathers on the brink until there is enough for a visible clump. */
const CLUMP = 34
/** Depth of the deepest drifts a snowfall can build: on an edge, on the floor. */
const DEEP_EDGE = 46
const DEEP_FLOOR = 90
const clamp = (v        , lo        , hi        )         => Math.min(Math.max(v, lo), hi)
/** Snow lying on one horizontal edge: a height per column, measured up from the edge. */
class Surface {
  x = 0
  y = 0
  width = 0
  radius = 0
  walled
  h = new Float32Array(2)
  /** The element is not shown: its snow waits, nothing lands on it. */
  hidden = false
          slope = new Float32Array(2)
          repose = new Float32Array(2)
          brim = new Float32Array(2)
          loose = new Float32Array(2)
          bend = new Float32Array(2)
          hanging = [0, 0]
          hop = new Float32Array(2)
          hopSpeed = new Float32Array(2)
  /** Some clods are in the air. */
  hopping = false
  /** Snow is sliding or has just been touched; otherwise there is nothing to settle. */
  shifting = true
          flip = false
  constructor(place           , walled = false) {
    this.walled = walled
    this.place(place)
  }
  get n()         {
    return this.h.length
  }
  place({ x, y, width, radius }           )       {
    this.x = x
    this.y = y
    if (Math.abs(width - this.width) < 0.5 && radius === this.radius) return
    this.shifting = true
    const n = Math.max(2, Math.round(width / CELL) + 1)
    if (n !== this.h.length) {
      const old = this.h
      const next = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        const p = (i / (n - 1)) * (old.length - 1)
        const a = Math.floor(p)
        const b = Math.min(a + 1, old.length - 1)
        next[i] = old[a] + (old[b] - old[a]) * (p - a)
      }
      this.h = next
      this.loose = new Float32Array(n)
      this.slope = new Float32Array(n)
      this.repose = new Float32Array(n)
      this.bend = new Float32Array(n)
      this.brim = new Float32Array(n)
      this.hop = new Float32Array(Math.ceil(n / CLOD) + 1)
      this.hopSpeed = new Float32Array(this.hop.length)
      this.hopping = false
    }
    this.width = width
    this.radius = radius
    for (let i = 0; i < n; i++) {
      const edge = Math.min(i, n - 1 - i) * CELL
      const inside = Math.max(0, radius - edge)
      this.slope[i] = radius - Math.sqrt(Math.max(0, radius * radius - inside * inside))
      const wind = 0.5 + 0.3 * Math.sin(i / 38 + y * 0.01) + 0.2 * Math.sin(i / 15.7 + 1.3)
      this.brim[i] = this.deep * (0.3 + 0.7 * wind) * (this.walled ? 1 : Math.min(1, 0.15 + edge / 110))
      this.repose[i] = (!this.walled && edge < EDGE_ZONE ? EDGE_REPOSE : REPOSE) * CELL
    }
  }
  get deep()         {
    return this.walled ? DEEP_FLOOR : DEEP_EDGE
  }
  /** How readily falling snow still stays at `x`: 1 on a bare spot, 0 where the drift is full. */
  roomAt(x        )         {
    const i = this.index(x)
    return clamp(2.5 - (2.5 * this.h[i]) / this.brim[i], 0, 1)
  }
  covers(x        )          {
    return !this.hidden && x >= this.x && x <= this.x + this.width
  }
  index(x        )         {
    return clamp(Math.round((x - this.x) / CELL), 0, this.n - 1)
  }
  columnX(i        )         {
    return this.x + i * CELL
  }
  groundAt(i        )         {
    return this.y + this.slope[i]
  }
  topAt(i        )         {
    return this.y + this.slope[i] - this.h[i] - (this.hopping ? this.hopAt(i) : 0)
  }
  /** Thin snow has little to throw up. */
          hopAt(i        )         {
    const k = Math.floor(i / CLOD)
    const across = i / CLOD - k
    const part = across * across * (3 - 2 * across)
    return (this.hop[k] * (1 - part) + this.hop[k + 1] * part) * Math.min(1, (this.h[i] + 2) / 6)
  }
  /** A knock from below: clods around `x` jump, each by its own height, and drop back without a bounce. */
  knock(x        , speed        , reach        , random              )       {
    for (let k = 0; k < this.hop.length; k++) {
      const off = (this.x + k * CLOD * CELL - x) / reach
      const kick = speed * Math.exp(-off * off) * (0.3 + 0.7 * random())
      if (kick > 20) this.hopSpeed[k] = Math.max(this.hopSpeed[k], kick)
    }
    this.hopping = true
  }
  drop(dt        )       {
    if (!this.hopping) return
    this.hopping = false
    const { hop, hopSpeed } = this
    for (let k = 0; k < hop.length; k++) {
      if (hop[k] <= 0 && hopSpeed[k] <= 0) continue
      hopSpeed[k] -= CLOD_FALL * dt
      hop[k] = Math.max(0, hop[k] + hopSpeed[k] * dt)
      if (hop[k] > 0) this.hopping = true
      else hopSpeed[k] = 0
    }
  }
  heightAt(x        )         {
    return this.h[this.index(x)]
  }
  topY(x        )         {
    return this.topAt(this.index(x))
  }
  groundY(x        )         {
    return this.groundAt(this.index(x))
  }
  mass()         {
    let sum = 0
    for (const v of this.h) sum += v
    return sum * CELL + this.hanging[0] + this.hanging[1]
  }
  /** Lowers a column by up to `amount` and returns the removed area. */
  dig(i        , amount        )         {
    const cut = clamp(amount, 0, Math.max(0, this.h[i] - RESIDUE))
    this.h[i] -= cut
    if (cut > 0.01) this.stir(i, 1)
    return cut * CELL
  }
  /** Drops `mass` around `x` as a rounded heap; the part beyond the edges is returned. */
  add(x        , mass        , spread        , loosen = true)         {
    if (mass <= 0) return 0
    const reach = Math.max(1, Math.ceil(spread / CELL))
    const mid = Math.round((x - this.x) / CELL)
    let total = 0
    for (let k = -reach; k <= reach; k++) total += Math.cos((k / (reach + 1)) * (Math.PI / 2)) ** 2
    let missed = 0
    for (let k = -reach; k <= reach; k++) {
      const part = (mass * Math.cos((k / (reach + 1)) * (Math.PI / 2)) ** 2) / total
      let i = mid + k
      if (this.walled) i = clamp(i, 0, this.n - 1)
      if (i < 0 || i >= this.n) {
        missed += part
        continue
      }
      this.h[i] += part / CELL
      if (loosen) this.stir(i, clamp(part / CELL, 0.2, 1))
    }
    return missed
  }
  /** Marks snow as disturbed: it settles smoother and slides at gentler slopes for a moment. */
  stir(i        , amount        )       {
    if (this.loose[i] < amount) this.loose[i] = amount
    this.shifting = true
  }
  relax(dt        )          {
    if (!this.shifting) return []
    let busy = false
    const { h, slope, repose, loose, n } = this
    const calm = Math.exp(-dt * 2.2)
    this.flip = !this.flip
    for (let pass = 0; pass < 3; pass++) {
      const forward = this.flip === (pass === 0)
      for (let s = 0; s < n - 1; s++) {
        const i = forward ? s : n - 2 - s
        const shaken = Math.max(loose[i], loose[i + 1])
        const limit = repose[i] / (1 + Math.max(0, shaken - 1) * 2.5)
        const dz = h[i] - slope[i] - (h[i + 1] - slope[i + 1])
        const from = dz > 0 ? i : i + 1
        const to = dz > 0 ? i + 1 : i
        const over = Math.abs(dz) - limit
        if (over <= SLACK) continue
        const flow = Math.min(over * 0.46, h[from])
        if (flow > 0.01) busy = true
        h[from] -= flow
        h[to] += flow
        if (over > 0.3) this.stir(to, Math.min(1, shaken))
      }
      this.round()
    }
    for (let i = 0; i < n; i++) {
      loose[i] = loose[i] < 0.01 ? 0 : loose[i] * calm
      if (loose[i]) busy = true
    }
    this.shifting = busy
    if (this.walled) return []
    const spills          = []
    for (const [i, side] of [[0, -1], [n - 1, 1]]         ) {
      const extra = h[i] - EDGE_HOLD
      const k = side < 0 ? 0 : 1
      if (extra > 0) {
        h[i] = EDGE_HOLD
        this.hanging[k] += extra * CELL
      }
      if (this.hanging[k] < CLUMP) continue
      spills.push({ x: this.columnX(i), y: this.groundAt(i), mass: this.hanging[k], side })
      this.hanging[k] = 0
    }
    return spills
  }
  /** Rounds off kinks in disturbed snow. It follows the change of curvature, so an even slope stays as it is. */
          round()       {
    const { h, loose, bend, n } = this
    for (let i = 1; i < n - 2; i++) bend[i] = 0.1 * Math.min(1, loose[i], loose[i + 1]) * (h[i + 2] - 3 * h[i + 1] + 3 * h[i] - h[i - 1])
    for (let i = 1; i < n - 2; i++) {
      const flow = clamp(bend[i], -h[i + 1] * 0.3, h[i] * 0.3)
      h[i] -= flow
      h[i + 1] += flow
    }
  }
}


const OUTLINE = 48
const LOOSE = 0.45
/** Rolled snow packs down: a big ball holds more snow per pixel than a small one. */
const density = (r        )         => {
  const t = clamp((r - 12) / 34, 0, 1)
  return LOOSE + 1.75 * t * t * (3 - 2 * t)
}
const massOfRadius = (r        )         => Math.PI * r * r * density(r)
const radiusOfMass = (mass        )         => {
  let lo = 0
  let hi = Math.sqrt(mass / Math.PI / LOOSE) + 1
  for (let k = 0; k < 24; k++) {
    const mid = (lo + hi) / 2
    if (massOfRadius(mid) < mass) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
const createBall = (id        , x        , y        , mass        , random              )       => {
  const outline = new Float32Array(OUTLINE)
  const waves = [2, 3, 5, 7].map((k) => ({ k, a: (0.012 + random() * 0.016) * (k > 4 ? 0.7 : 1), p: random() * 6.283 }))
  for (let i = 0; i < OUTLINE; i++) {
    const t = (i / OUTLINE) * Math.PI * 2
    outline[i] = 1 + waves.reduce((sum, w) => sum + w.a * Math.sin(w.k * t + w.p), 0)
  }
  return {
    id, mode: 'roll', x, y, vx: 0, vy: 0, r: radiusOfMass(mass), mass, angle: random() * 6.283,
    rise: 0, squash: 0, squashSpeed: 0, surface: null, base: null, dressed: -1, outline,
    gazeX: 0.8, gazeY: 0.15, turning: false,
    still: 0, markX: x, markY: y,
  }
}
const setMass = (ball      , mass        )       => {
  ball.mass = mass
  ball.r = radiusOfMass(mass)
}
const springSquash = (ball      , dt        )       => {
  ball.squashSpeed += (-420 * ball.squash - 17 * ball.squashSpeed) * dt
  ball.squash = clamp(ball.squash + ball.squashSpeed * dt, -0.16, 0.26)
}


const STEP = 1 / 120
const GRAVITY = 2600
/** A ball at rest starts to roll only on a slope steeper than this sine. */
const HOLDS = 0.3
/** What slows a rolling ball: per second, px/s², and the pull of a slope in px/s². Taken from the reference video. */
const DRAG = 1.25
const GRIP = 42
const SLOPE = 650
/** Weather changes the snow under resting balls, so physics wakes for a moment every so many seconds. */
const NAP = 4
/** A ball wedged between others never lands; after this many seconds on one spot it counts as resting. */
const STUCK = 0.5
/** A snowman: the least its head is turned aside, how long it minds a touch or a letter, how often it finds something new, s. */
const PROFILE = 0.55
const ATTENTION = 2.5
const CURIOSITY = 5
const BRUSH = 16
/** A giant ball: from this radius it gathers extra snow, up to this share of the smaller side of the window. */
const GIANT_FROM = 30
const GIANT_APPETITE = 4
const GIANT_SHARE = 0.42
/** What is left of a broken ball at most; the rest of a giant turns to powder. */
const HEAP = 16000
/** On a phone the usual limit shrinks to this share of the window width. */
const NARROW = 0.11
const BLADE = 10
const BIRTH_MASS = 64
/** A hand pushes this much snow at most; the rest sprays up or stays behind it. */
const HANDFUL = 560
const BIRTH_RADIUS = 13
const GATHER_RADIUS = 10
const GATHER_REACH = 46
/** A press always yields at least this much snow, even on a bare edge. */
const GATHER_LEAST = 60
const HAND = 12
const HAND_SPEED = 1500
/** A new ball is not made this close to a resting one, or this close to a rolling one. */
const RESTING_REACH = 70
const ROLLING_REACH = 420
/** A heavy snowfall against a calm one. */
const HEAVY = 7
/** Flakes farther than this pass behind page elements and reach the floor. */
const BEHIND = 0.55
const MAX_CRUMBS = 240
const MAX_DUST = 260
const THIN_LAYER = 2.6
/** hold: only a pressed pointer rolls and lifts balls. touch: the pointer sweeps snow and pushes the ball it runs into. */
const DEFAULTS               = {
  control: 'hold',
  seed: 7,
  maxRadius: 58,
  giants: false,
  snowfall: false,
  breakSpeed: 1250,
  flakes: 90,
  regrow: 0.55,
  drifts: true,
}
const mulberry = (seed        ) => {
  let a = seed >>> 0
  return ()         => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const smooth = (lo        , hi        , v        )         => {
  const t = clamp((v - lo) / (hi - lo), 0, 1)
  return t * t * (3 - 2 * t)
}
class World {
           options
           random
  width
  height
  surfaces            = []
  floor                 = null
  balls         = []
  crumbs          = []
  dust         = []
  flakes          = []
  time = 0
  /** Follows `options.snowfall` from 0 to 1. */
  storm = 0
  pointer          = { x: -1e4, y: -1e4, vx: 0, vy: 0, seen: false, idle: 1, held: null, dx: 0, dy: 0 }
  /** Snow that came from the sky and snow that left the screen: the rest must balance. */
  fallen = 0
  lost = 0
          flung = 0
          stroke = 0
          due = 0
          debt = 0
          thaw = 0
  /** When snow was last moved by anything but the weather. */
          disturbedAt = -10
          typed = { x: 0, y: 0, at: -10 }
          watched = new WeakMap                                      ()
          strokeDir = 0
          nextId = 1
          led              = null
  /** When the led ball was last pushed or made by the pointer. */
          ledAt = -10
  constructor(width        , height        , options                        = {}) {
    this.options = { ...DEFAULTS, ...options }
    this.random = mulberry(this.options.seed)
    this.width = width
    this.height = height
    this.flakes = Array.from({ length: this.flakeCount }, () => this.flake(true))
  }
  resize(width        , height        )       {
    for (const f of this.flakes) {
      f.x *= width / this.width
      f.y *= height / this.height
    }
    this.width = width
    this.height = height
    for (const b of this.balls) {
      if (b.r <= Math.max(this.options.maxRadius, this.giantLimit)) continue
      const before = b.mass
      setMass(b, massOfRadius(this.giantLimit))
      this.lost += before - b.mass
    }
  }
  addSurface(place           , floor = false)          {
    const surface = new Surface(place, floor)
    this.surfaces.push(surface)
    if (floor) this.floor = surface
    if (this.options.drifts) this.drift(surface, floor ? 0.45 : 1)
    this.fallen += surface.mass()
    return surface
  }
  removeSurface(surface         )       {
    this.lost += surface.mass()
    this.surfaces = this.surfaces.filter((s) => s !== surface)
    if (this.floor === surface) this.floor = null
    this.unload(surface)
  }
  setHidden(surface         , hidden         )       {
    surface.hidden = hidden
    if (hidden) this.unload(surface)
  }
          unload(surface         )       {
    for (const b of this.balls) {
      if (b.surface !== surface) continue
      if (b.mode === 'held') b.surface = null
      else this.launch(b)
    }
  }
  /** Moves an edge together with everything that lies on it; tells whether anything changed. */
  moveSurface(surface         , place           )          {
    const resized = Math.abs(place.width - surface.width) >= 0.5 || place.radius !== surface.radius
    const before = resized ? surface.mass() : 0
    const unseen = surface.width === 0
    const dx = place.x - surface.x
    const dy = place.y - surface.y
    surface.place(place)
    if (unseen && resized && this.options.drifts) this.drift(surface, 1)
    if (resized) {
      const gained = surface.mass() - before
      if (gained > 0) this.fallen += gained
      else this.lost -= gained
    }
    if (!dx && !dy) return resized
    this.disturbedAt = this.time
    for (const b of this.balls) {
      if (this.rootOf(b).surface !== surface || b.mode === 'held') continue
      b.x += dx
      b.y += dy
    }
    return true
  }
          get giantLimit()         {
    return Math.min(this.width, this.height) * GIANT_SHARE
  }
  /** The nearest edge below a point. */
          under(x        , y        )                      {
    const below = this.surfaces.filter((s) => s.covers(x) && y <= s.groundY(x))
    return below.sort((a, b) => a.groundY(x) - b.groundY(x))[0]
  }
  mass()         {
    let sum = this.flung
    for (const s of this.surfaces) sum += s.mass()
    for (const b of this.balls) sum += b.mass
    for (const c of this.crumbs) sum += c.mass
    return sum
  }
  childOf(ball      )                   {
    return this.balls.find((b) => b.base === ball)
  }
  rootOf(ball      )       {
    let b = ball
    while (b.base) b = b.base
    return b
  }
  chainOf(ball      )         {
    const chain = [this.rootOf(ball)]
    for (let next = this.childOf(chain[0]); next; next = this.childOf(next)) chain.push(next)
    return chain
  }
  ballAt(x        , y        , slack = 5)              {
    let best              = null
    for (const b of this.balls) {
      if (b.rise >= 0.5 && Math.hypot(x - b.x, y - b.y) <= b.r + slack && (!best || b.r < best.r)) best = b
    }
    return best
  }
  /** `slack` widens the target for a finger. */
  snowAt(x        , y        , slack = 0)                      {
    return this.surfaces.find((s) => s.covers(x) && (s.walled || y < s.groundY(x) + 3 + slack) && y > s.topY(x) - (s.heightAt(x) > 1 ? 14 : 6) - slack)
  }
  pointerMove(x        , y        , seconds        )       {
    const p = this.pointer
    if (!p.seen || seconds > 0.25) {
      Object.assign(p, { x, y, vx: 0, vy: 0, seen: true, idle: 0 })
      return
    }
    const dt = Math.max(seconds, 0.001)
    const mix = 1 - Math.exp(-dt / 0.022)
    p.vx += (clamp((x - p.x) / dt, -5000, 5000) - p.vx) * mix
    p.vy += (clamp((y - p.y) / dt, -5000, 5000) - p.vy) * mix
    if (!p.held && this.options.control === 'hold') this.brush(x, y)
    else if (!p.held) for (const s of this.surfaces) this.sweep(s, p.x, p.y, x, y)
    p.x = x
    p.y = y
    p.idle = 0
  }
  pointerLeave()       {
    this.release()
    this.pointer.seen = false
    this.pointer.vx = this.pointer.vy = 0
  }
  /** Takes the ball under the pointer, or presses a new one out of the snow there. */
  grab(x        , y        , slack = 0)          {
    const ball = this.ballAt(x, y, 5 + slack) ?? this.gather(x, y, slack)
    if (!ball) return false
    this.release()
    const p = this.pointer
    Object.assign(p, { x, y, seen: true, held: ball, dx: ball.x - x, dy: ball.y - y })
    ball.mode = 'held'
    ball.base = null
    ball.squashSpeed += 2
    return true
  }
          gather(x        , y        , slack        )              {
    const s = this.snowAt(x, y, slack)
    if (!s) return null
    const want = massOfRadius(GATHER_RADIUS)
    let mass = 0
    for (let k = 0; k * CELL <= GATHER_REACH && mass < want; k++) {
      for (const at of k ? [x - k * CELL, x + k * CELL] : [x]) {
        if (s.covers(at)) mass += s.dig(s.index(at), Math.min(s.h[s.index(at)] * 0.8, (want - mass) / CELL))
      }
    }
    if (mass < GATHER_LEAST) {
      this.fallen += GATHER_LEAST - mass
      mass = GATHER_LEAST
    }
    return this.make(s, x, mass)
  }
          make(s         , x        , mass        )       {
    const ball = createBall(this.nextId++, x, 0, mass, this.random)
    ball.y = s.groundY(x) - ball.r
    ball.surface = s
    this.balls.push(ball)
    return ball
  }
  release()       {
    const ball = this.pointer.held
    if (!ball) return
    this.pointer.held = null
    if (ball.surface) {
      ball.vx = clamp(ball.vx, -900, 900)
      ball.mode = 'roll'
      ball.still = 0
      return
    }
    const speed = Math.hypot(ball.vx, ball.vy)
    ball.thrown = ball.vy < -650 ? -Math.max(ball.vy, -2300) : 0
    ball.far = 0
    if (speed > 2300) {
      ball.vx *= 2300 / speed
      ball.vy *= 2300 / speed
    }
    this.launch(ball)
  }
  /** A knock from below: clods jump and drop back, powder flies up, balls hop, flakes above are blown away. */
  shake(strength        , surface          , x         )       {
    this.disturbedAt = this.time
    for (const s of surface ? [surface] : this.surfaces) {
      if (s.hidden) continue
      const whole = x === undefined
      const [at, reach] = whole ? [s.x + s.width / 2, s.width * 2] : [x, 46]
      s.knock(at, 230 * strength, reach, this.random)
      for (let i = s.index(at - reach); i <= s.index(at + reach); i++) {
        const near = whole ? 0.5 : Math.cos(((s.columnX(i) - at) / reach) * (Math.PI / 2)) ** 2
        s.stir(i, 1 + 0.6 * strength * near)
        if (s.h[i] < 1.2 || this.random() > 0.24 * strength * near) continue
        const mass = s.dig(i, Math.min(s.h[i] * 0.45, 7)) + s.dig(Math.min(i + 1, s.n - 1), 4)
        this.crumb(s.columnX(i), s.topAt(i), mass, (this.random() - 0.5) * 150, -(120 + this.random() * 260 * strength))
      }
      for (const b of this.balls) {
        if (b.surface !== s || b.mode !== 'roll' || (!whole && Math.abs(b.x - at) > reach + b.r)) continue
        b.vy = -210 * strength
        b.mode = 'air'
        b.still = 0
      }
      if (whole) {
        for (let from = s.x + 30; from < s.x + s.width; from += 60) this.puff(from, s.topY(from), 0, 3, 150)
        continue
      }
      const top = s.topY(at)
      this.typed = { x: at, y: top + 24, at: this.time }
      this.puff(at, top, 0, Math.round(11 * strength), 190)
      for (const f of this.flakes) {
        const near = Math.exp(-((f.x - at) ** 2 + (f.y - top) ** 2) / 16000)
        f.vx += Math.sign(f.x - at) * 130 * strength * near
        f.vy -= 150 * strength * near
      }
    }
  }
  /** Snow on the edges or a ball changes on every frame. What the weather does is slow and does not count. */
  get reshaping()          {
    return !!this.pointer.held || this.time - this.disturbedAt < 1 || this.surfaces.some((s) => s.hopping) || this.balls.some((b) =>
      (b.still < STUCK && (b.mode === 'air' || b.vx !== 0 || b.vy !== 0)) || b.rise < 1 || Math.abs(b.squash) > 0.002 || (b.dressed >= 0 && (b.turning || b.dressed < 0.6)))
  }
  get lively()          {
    return this.crumbs.length > 0 || this.reshaping
  }
          get asleep()          {
    const touched = this.options.control === 'touch' && this.pointer.idle < 0.2
    const nap = this.balls.length > 0 && this.time % NAP < 0.5
    return !touched && !nap && !this.lively && !this.surfaces.some((s) => s.shifting)
  }
  /** Moves everything by one frame and returns the part of it that was too short for a step of the solid snow. */
  advance(seconds        )         {
    this.debt = Math.min(this.debt + seconds, 0.05)
    for (; this.debt >= STEP; this.debt -= STEP) if (!this.asleep) this.settleAll(STEP)
    this.air(seconds)
    return this.debt
  }
  /** Flakes, dust, weather: slow and smooth, one step a frame is enough. */
          air(dt        )       {
    this.time += dt
    const p = this.pointer
    p.idle += dt
    if (p.idle > 0.035) {
      const fade = Math.exp(-dt * 20)
      p.vx *= fade
      p.vy *= fade
    }
    this.storm += (Number(this.options.snowfall) - this.storm) * (1 - Math.exp(-dt / 1.4))
    this.thaw += dt
    if (this.thaw > 0.1) {
      for (const s of this.surfaces) this.snowOn(s, this.thaw)
      this.thaw = 0
    }
    this.moveDust(dt)
    this.moveFlakes(dt)
    for (const b of this.balls) if (b.dressed >= 0) this.look(b, dt)
  }
          settleAll(dt        )       {
    for (const s of this.surfaces) {
      s.drop(dt)
      for (const spill of s.relax(dt)) {
        this.crumb(spill.x + spill.side * 3, spill.y, spill.mass, spill.side * (14 + this.random() * 24), 10)
      }
    }
    this.lead()
    for (const b of [...this.balls]) this.moveBall(b, dt)
    this.collide()
    this.dress(dt)
    this.moveCrumbs(dt)
  }
          drift(s         , scale        )       {
    if (!s.walled && s.width < 320) {
      // A car roof holds an even slab, not a mountain.
      for (let i = 0; i < s.n; i++) {
        const t = Math.abs((i / (s.n - 1)) * 2 - 1)
        s.h[i] = Math.max(RESIDUE, Math.min(20, 5 + s.width * 0.11) * (1 - t ** 4) * (1 + 0.12 * Math.sin(i * 0.4 + s.x)))
      }
      return
    }
    const hills = 2 + Math.floor(s.width / 420)
    const shape = Array.from({ length: hills }, (_, k) => ({
      at: s.x + s.width * ((k + 0.2 + this.random() * 0.6) / hills),
      height: (12 + this.random() * 32) * scale,
      left: 34 + this.random() * 80,
      right: 34 + this.random() * 80,
    }))
    const phase = this.random() * 9
    for (let i = 0; i < s.n; i++) {
      const x = s.columnX(i)
      let h = THIN_LAYER + 1.2 * Math.sin(x / 57 + phase) + 0.8 * Math.sin(x / 23 + phase * 2)
      for (const hill of shape) h += hill.height * Math.exp(-(((x - hill.at) / (x < hill.at ? hill.left : hill.right)) ** 2))
      const edge = s.walled ? 1 : smooth(0, 34, Math.min(x - s.x, s.x + s.width - x))
      s.h[i] = Math.max(RESIDUE, h * edge)
    }
  }
          snowOn(s         , dt        )       {
    const { regrow } = this.options
    if (!regrow) return
    const { deep } = s
    let added = 0
    for (let i = 0; i < s.n; i++) {
      if (s.h[i] > deep) {
        if (s.h[i] > deep + 0.5) s.shifting = true
        const settled = (s.h[i] - deep) * 0.25 * dt
        s.h[i] -= settled
        this.lost += settled * CELL
      }
      if (s.h[i] >= THIN_LAYER) continue
      const grow = regrow * dt * (0.6 + 0.4 * Math.sin(i * 0.11 + s.y))
      s.h[i] += grow
      added += grow
    }
    this.fallen += added * CELL
  }
  /** A pointer that only passes by lifts a little powder and moves nothing. */
          brush(x        , y        )       {
    const p = this.pointer
    if (Math.hypot(p.vx, p.vy) > 220 && this.random() < 0.3 && this.snowAt(x, y)) this.puff(x, y, p.vx * 0.08, 1)
  }
          sweep(s         , x0        , y0        , x1        , y1        )       {
    const span = Math.abs(x1 - x0)
    if (span < 0.5) return
    const dir = x1 > x0 ? 1 : -1
    if (dir !== this.strokeDir) {
      this.strokeDir = dir
      this.stroke = 0
    }
    const speed = Math.abs(this.pointer.vx)
    const steps = Math.ceil(span / CELL)
    const loss = (1 - Math.exp(-CELL / 170)) * smooth(200, 1200, speed)
    const spray = 0.15 + 0.6 * smooth(250, 1300, speed)
    for (let k = 1; k <= steps; k++) {
      const x = x0 + ((x1 - x0) * k) / steps
      const y = y0 + ((y1 - y0) * k) / steps
      if (!s.covers(x)) continue
      const lift = s.groundY(x) - y
      if (lift < -20 || lift > s.heightAt(x) + 10) continue
      const cut = Math.max(RESIDUE, lift - BRUSH)
      const reach = Math.max(BRUSH, lift + BRUSH)
      const from = s.index(x - dir * 4)
      const to = s.index(x + dir * BLADE)
      let moved = 0
      for (let i = Math.min(from, to); i <= Math.max(from, to); i++) moved += s.dig(i, Math.min(s.h[i], reach) - cut)
      if (moved <= 0) continue
      this.disturbedAt = this.time
      this.stroke += span / steps
      const heap = x + dir * (BLADE + 9)
      const excess = clamp(this.heapAt(s, heap) + moved - HANDFUL, 0, moved)
      const thrown = (moved - excess) * loss + excess * spray
      this.fling(thrown, x + dir * BLADE, s.topY(x) - 4, dir * speed * 0.16)
      const left = excess * (1 - spray)
      this.lost += s.add(x - dir * 16, left, 14)
      const missed = s.add(heap, moved - thrown - left, 22)
      if (missed > 0) this.crumb(heap, s.groundY(heap), missed, dir * (30 + speed * 0.2), -20)
      if (speed > 60 && this.stroke > 26 && this.heapAt(s, heap) >= BIRTH_MASS) this.birth(s, heap, dir * Math.min(520, speed * 0.6))
    }
  }
          heapAt(s         , x        )         {
    let mass = 0
    for (let i = s.index(x - 14); i <= s.index(x + 14); i++) mass += (s.h[i] - RESIDUE) * CELL
    return mass
  }
          birth(s         , x        , vx        )       {
    const root = this.balls.filter((b) => b.mode === 'roll' && b.surface === s && !this.childOf(b))
    const mine = this.led && this.time - this.ledAt < 1.5 && root.includes(this.led) && Math.abs(this.led.x - x) < ROLLING_REACH
    if (mine || !s.covers(x) || root.some((b) => Math.abs(b.x - x) < (Math.abs(b.vx) > 20 ? ROLLING_REACH : RESTING_REACH + b.r))) return
    let mass = 0
    const enough = massOfRadius(BIRTH_RADIUS)
    for (let i = s.index(x - 14); i <= s.index(x + 14) && mass < enough; i++) mass += s.dig(i, Math.min(s.h[i], (enough - mass) / CELL))
    const ball = this.make(s, x, mass)
    ball.vx = vx
    this.led = ball
    this.ledAt = this.time
  }
          launch(ball      )       {
    ball.mode = 'air'
    ball.surface = null
    ball.base = null
    ball.still = 0
  }
          moveBall(b      , dt        )       {
    b.still += dt
    if (Math.hypot(b.x - b.markX, b.y - b.markY) > 0.5) Object.assign(b, { still: 0, markX: b.x, markY: b.y })
    springSquash(b, dt)
    if (b.rise < 1) b.rise = Math.min(1, b.rise + dt / 0.12)
    if (b.mode === 'roll') this.roll(b, dt)
    else if (b.mode === 'air') this.fly(b, dt)
    else if (b.mode === 'held') this.carry(b, dt)
    else if (b.base) {
      const sway = clamp(-b.base.vx * 0.012, -8, 8)
      b.x += (b.base.x + sway - b.x) * (1 - Math.exp(-dt * 26))
      b.y = b.base.y - (b.base.r + b.r) * (0.83 - b.base.squash * 0.5)
      b.vx = b.base.vx
      b.vy = b.base.vy
    }
  }
  /** The highest centre the ball can take on this bed, and how far aside it leans on it. */
          support(b      , s         )                              {
    const reach = b.r * 0.86
    let top = Infinity
    let ground = Infinity
    let lean = 0
    let bed = 0
    for (let i = s.index(b.x - reach); i <= s.index(b.x + reach); i++) {
      const dx = s.columnX(i) - b.x
      if (Math.abs(dx) > reach) continue
      const chord = Math.sqrt(b.r * b.r - dx * dx)
      const y = s.topAt(i) - chord
      if (y < top) {
        top = y
        lean = dx
        bed = s.h[i]
      }
      ground = Math.min(ground, s.groundAt(i) - chord)
    }
    if (top === Infinity) return { y: s.groundY(b.x) - b.r, lean: 0 }
    const sink = bed * (1 - smooth(b.r * 0.2, b.r * 0.48, bed)) + Math.min(1.5, bed * 0.2)
    return { y: Math.min(ground, top + sink), lean }
  }
  /** Lets the ball climb or sink to where the snow carries it; returns how far aside it leans. */
          settle(b      , s         , dt        )         {
    const { y: rest, lean } = this.support(b, s)
    if (rest < b.y) {
      b.y += (rest - b.y) * (1 - Math.exp(-19 * dt))
      b.vy = 0
    } else {
      b.vy += GRAVITY * dt
      b.y = Math.min(rest, b.y + b.vy * dt)
      if (b.y === rest) b.vy = 0
    }
    return lean
  }
  /** Free movement of the pointer leads one ball only: the nearest, until the pointer rests. */
          lead()       {
    if (this.options.control !== 'touch') return
    const p = this.pointer
    const free = (b      ) => b.mode === 'roll' && !this.childOf(b) && this.balls.includes(b)
    const away = (b      ) => Math.hypot(b.x - p.x, b.y - p.y) - b.r
    if (this.led && free(this.led) && p.idle < 0.3 && away(this.led) < 160) return
    this.led = this.balls.filter(free).reduce             ((best, b) => (!best || away(b) < away(best) ? b : best), null)
  }
          push(b      )       {
    const p = this.pointer
    const side = Math.sign(b.x - p.x) || 1
    if (!p.seen || p.held || p.vx * side < 40 || p.y < b.y - b.r * 0.2) return
    const dy = p.y - b.y
    const gap = b.r + HAND
    if (Math.abs(dy) >= gap || Math.abs(b.x - p.x) >= Math.sqrt(gap * gap - dy * dy)) return
    this.ledAt = this.time
    if (Math.abs(b.vx) < Math.abs(p.vx) || b.vx * side < 0) b.vx = clamp(p.vx, -900, 900)
  }
          roll(b      , dt        )       {
    const s = b.surface
    if (!s) return this.launch(b)
    const stacked = this.childOf(b)
    const touch = this.options.control === 'touch'
    if (touch && b === this.led) this.push(b)
    const lean = this.settle(b, s, dt)
    const resting = b.vx === 0 && Math.abs(lean) < b.r * HOLDS
    if (!resting && Math.abs(lean) > CELL) b.vx -= (lean / b.r) * SLOPE * dt
    const speed = Math.abs(b.vx)
    const grip = (stacked ? 420 : GRIP) * dt
    b.vx = speed <= grip ? 0 : b.vx * Math.exp(-DRAG * (touch ? 2 : 1) * dt) - Math.sign(b.vx) * grip
    b.x += b.vx * dt
    b.angle += (b.vx * dt) / b.r
    this.pickUp(b, s, Math.abs(b.vx) * dt)
    if (s.walled) {
      if (b.x < s.x + b.r || b.x > s.x + s.width - b.r) {
        b.x = clamp(b.x, s.x + b.r, s.x + s.width - b.r)
        b.vx *= -0.35
      }
    } else if (b.x < s.x + 1 || b.x > s.x + s.width - 1) {
      this.launch(b)
    }
  }
          pickUp(b      , s         , travel        )       {
    if (travel < 0.002) return
    const bite = 1 - Math.exp(-travel / (b.r * 0.3))
    let taken = 0
    for (let i = s.index(b.x - b.r); i <= s.index(b.x + b.r); i++) {
      const dx = s.columnX(i) - b.x
      if (Math.abs(dx) >= b.r) continue
      const over = b.y + Math.sqrt(b.r * b.r - dx * dx) - s.topAt(i)
      if (over > 0) taken += s.dig(i, over * bite)
    }
    if (taken <= 0) return
    b.vx *= b.mass / (b.mass + taken * 0.55)
    const giant = this.options.giants && b.r > GIANT_FROM
    if (giant && b.r < this.giantLimit) {
      const extra = taken * (b.r / GIANT_FROM) * GIANT_APPETITE
      this.fallen += extra
      setMass(b, b.mass + taken + extra)
      return
    }
    const keep = taken * Math.max(0, 1 - (b.r / Math.min(this.options.maxRadius, this.width * NARROW)) ** 3)
    const dir = Math.sign(b.vx) || 1
    const shed = (taken - keep) * 0.4
    setMass(b, b.mass + keep)
    this.fling(shed, b.x - dir * b.r * 0.8, b.y + b.r * 0.4, b.vx * 0.15)
    const ahead = b.x + dir * b.r * 0.95
    const missed = s.add(ahead, taken - keep - shed, 12)
    if (missed > 0) this.crumb(ahead, s.groundY(ahead), missed, b.vx * 0.3, -20)
  }
          fly(b      , dt        )       {
    const before = b.y
    const rising = b.vy < 0
    b.vy += GRAVITY * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.angle += (b.vx * dt) / b.r
    // A strong throw goes into the picture, towards the houses: at the top of its flight it reaches the wall.
    if (b.thrown) {
      b.far = clamp(1 - Math.abs(b.vy) / b.thrown, 0, 1)
      if (rising && b.vy >= 0 && this.hooks.wall?.(b.x, b.y, b.r)) return this.shatter(b, null, 420)
    }
    if (this.floor && (b.x < b.r || b.x > this.width - b.r)) {
      if (Math.abs(b.vx) > this.options.breakSpeed) return this.shatter(b, null, Math.abs(b.vx))
      b.x = clamp(b.x, b.r, this.width - b.r)
      b.vx *= -0.35
    }
    for (const s of this.surfaces) {
      if (s.covers(b.x)) {
        const rest = this.support(b, s).y
        if (b.vy >= 0 && before <= rest + 8 && b.y >= rest) return this.land(b, s, rest)
      } else if (s.radius > 0) {
        const cx = b.x < s.x ? s.x + s.radius : s.x + s.width - s.radius
        const cy = s.y + s.radius
        const nx = b.x - cx
        const ny = b.y - cy
        const d = Math.hypot(nx, ny)
        const gap = b.r + s.radius
        if (d < gap && d > 0 && ny < 0) {
          b.x = cx + (nx / d) * gap
          b.y = cy + (ny / d) * gap
          const into = (b.vx * nx + b.vy * ny) / d
          if (into < 0) {
            b.vx -= (into * nx) / d
            b.vy -= (into * ny) / d
          }
        }
      }
    }
    if (b.y - b.r > this.height + 60) {
      this.lost += b.mass
      this.drop(b)
    }
  }
          land(b      , s         , rest        )       {
    const speed = b.vy
    if (speed > this.options.breakSpeed) return this.shatter(b, s, speed)
    b.y = rest
    b.surface = s
    b.squashSpeed += Math.min(4.5, speed * 0.006)
    b.thrown = b.far = 0
    if (speed > 200) this.hooks.land?.(speed)
    if (speed > 260) {
      this.splash(s, b.x, b.r, speed)
      b.vy = -speed * 0.17
      b.vx *= 0.8
    } else {
      b.vy = 0
      b.mode = 'roll'
    }
  }
          splash(s         , x        , r        , speed        )       {
    for (const side of [-1, 1]) {
      const at = x + side * r * 0.7
      if (!s.covers(at)) continue
      const mass = s.dig(s.index(at), 6) + s.dig(s.index(at + side * CELL), 6)
      this.fling(mass, at, s.topY(at) - 2, side * speed * 0.16)
      this.puff(at, s.topY(at), side * speed * 0.12, 4)
    }
  }
          shatter(b      , s                , speed        )       {
    this.disturbedAt = this.time
    this.hooks.shatter?.(b.x, b.y, b.r, speed)
    const pieces = clamp(Math.round(b.r * 0.7), 7, 60)
    const mass = Math.min(b.mass, HEAP)
    this.lost += b.mass - mass
    const airborne = s ? 0.45 : 1
    const share = (mass * airborne) / pieces
    for (let k = 0; k < pieces; k++) {
      const a = Math.PI * (0.08 + 0.84 * ((k + this.random()) / pieces))
      const v = speed * (0.12 + this.random() * 0.34)
      this.crumb(b.x + Math.cos(a) * b.r * 0.6, b.y - Math.sin(a) * b.r * 0.2, share, Math.cos(a) * v + b.vx * 0.25, -Math.sin(a) * v)
    }
    for (let k = 0; k < clamp(b.r / 12, 4, 16); k++) this.puff(b.x + (this.random() - 0.5) * b.r * 2, b.y + (this.random() - 0.5) * b.r, (this.random() - 0.5) * 260, 8)
    if (s) this.lost += s.add(b.x, mass * (1 - airborne), b.r * 1.5)
    this.drop(b)
  }
          drop(b      )       {
    for (const c of this.balls) if (c.base === b) this.launch(c)
    if (this.pointer.held === b) this.pointer.held = null
    this.balls = this.balls.filter((o) => o !== b)
  }
  /**
   * On snow a held ball rolls under the hand and grows, wherever the pointer is sideways or below.
   * Pulling it up by more than `lift` tears it off; bringing it back down puts it on the snow again.
   */
          carry(b      , dt        )       {
    const p = this.pointer
    const x = p.x + p.dx
    const y = p.y + p.dy
    const s = b.surface?.covers(b.x) ? b.surface : this.under(b.x, b.y)
    const lift = b.surface ? b.r * 0.5 + 16 : 0
    if (s && y > this.support(b, s).y - lift && (b.surface === s || b.y >= this.support(b, s).y - 6)) {
      b.surface = s
      b.vx += ((x - b.x) * 620 - b.vx * 44) * dt
      b.vx = clamp(b.vx, -HAND_SPEED, HAND_SPEED)
      b.x += b.vx * dt
      b.angle += (b.vx * dt) / b.r
      this.settle(b, s, dt)
      this.pickUp(b, s, Math.abs(b.vx) * dt)
      if (s.walled) b.x = clamp(b.x, s.x + b.r, s.x + s.width - b.r)
      return
    }
    b.surface = null
    b.vx += ((x - b.x) * 620 - b.vx * 40) * dt
    b.vy += ((y - b.y) * 620 - b.vy * 40) * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.angle += b.vx * dt * 0.0022
  }
          collide()       {
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const [up, low] = this.balls[i].y < this.balls[j].y ? [this.balls[i], this.balls[j]] : [this.balls[j], this.balls[i]]
        const nx = up.x - low.x
        const ny = up.y - low.y
        const d = Math.hypot(nx, ny) || 1
        const gap = up.r + low.r
        if (d >= gap || [up, low].some((b) => b.mode === 'held' && !b.surface) || this.rootOf(up) === this.rootOf(low)) continue
        const closing = Math.hypot(up.vx - low.vx, up.vy - low.vy)
        const settles = up.mode === 'air' && low.mode !== 'air' && up.vy >= 0 && -ny > d * 0.62 && closing < 1100
        if (settles && up.r <= low.r * 1.15 && !this.childOf(low) && this.chainOf(low).length + this.chainOf(up).length <= 3) {
          up.mode = 'stacked'
          up.thrown = up.far = 0
          this.hooks.stack?.(up.x, this.chainOf(up).length)
          up.base = low
          up.surface = null
          up.squashSpeed += 3
          low.squashSpeed += 2.4
          this.puff(low.x, low.y - low.r, 0, 6)
          continue
        }
        if (up.mode === 'held' || low.mode === 'held') {
          const other = up.mode === 'held' ? low : up
          this.nudge(other, (Math.sign(other.x - (other === up ? low : up).x) || 1) * (gap - d))
          continue
        }
        const share = low.mass / (up.mass + low.mass)
        const push = gap - d
        const flat = up.surface !== null && up.surface === low.surface
        const [ux, uy] = flat ? [Math.sign(nx) || 1, 0] : [nx / d, ny / d]
        const into = (up.vx - low.vx) * ux + (up.vy - low.vy) * uy
        this.shove(up, ux * push * share, uy * push * share, into < 0 ? -1.25 * into * share : 0, ux, uy)
        this.shove(low, -ux * push * (1 - share), 0, into < 0 ? -1.25 * into * (1 - share) : 0, -ux, 0)
      }
    }
  }
  /** A ball in the hand moves others aside only while it leans on them. */
          nudge(b      , dx        )       {
    if (b.mode === 'stacked' || this.childOf(b)) return
    b.x += dx
    b.angle += dx / b.r
    b.vx = 0
  }
          shove(b      , dx        , dy        , impulse        , nx        , ny        )       {
    if (b.mode === 'stacked' || this.childOf(b)) return
    b.x += dx
    b.y += dy
    b.vx += impulse * nx
    b.vy += impulse * ny
  }
  /** Turns the head smoothly and never straight at the viewer: the carrot has to stay in sight. */
          look(head      , dt        )       {
    const { x, y } = this.interest(head)
    const far = Math.hypot(x - head.x, y - head.y) || 1
    const strength = Math.min(1, far / 90)
    const side = Math.sign(x - head.x) || Math.sign(head.gazeX) || 1
    const right = side * Math.max(PROFILE, Math.abs(((x - head.x) / far) * strength))
    const down = ((y - head.y) / far) * strength
    head.turning = Math.hypot(right - head.gazeX, down - head.gazeY) > 0.08
    const turn = 1 - Math.exp(-dt * 6)
    head.gazeX += (right - head.gazeX) * turn
    head.gazeY += (down - head.gazeY) * turn
  }
  /** What a snowman looks at: the pointer or the last touch, a ball on the move, the letter being typed, another snowman, a flake. */
          interest(head      )                           {
    const p = this.pointer
    if (p.idle < ATTENTION && p.x > -1e3) return p
    const near = (a      , b      ) => Math.hypot(a.x - head.x, a.y - head.y) - Math.hypot(b.x - head.x, b.y - head.y)
    const moving = this.balls.filter((b) => b.still < STUCK && Math.hypot(b.vx, b.vy) > 60 && this.rootOf(b) !== this.rootOf(head))
    if (moving.length) return moving.sort(near)[0]
    if (this.time - this.typed.at < ATTENTION) return this.typed
    const turn = Math.floor(this.time / CURIOSITY + head.id * 0.37)
    const others = this.balls.filter((b) => b.dressed >= 0 && b !== head)
    if (others.length && turn % 3 === 0) return others.sort(near)[0]
    const watched = this.watched.get(head)
    if (watched && watched.turn === turn && watched.flake.y < head.y + 90) return watched.flake
    const flakes = this.flakes.filter((f) => f.depth > 0.4 && f.y < head.y + 20 && Math.hypot(f.x - head.x, f.y - head.y) < 320)
    if (!flakes.length) return { x: head.x + Math.sign(head.gazeX) * 100, y: head.y + 15 }
    const flake = flakes[Math.floor(this.random() * flakes.length)]
    this.watched.set(head, { flake, turn })
    return flake
  }
          dress(dt        )       {
    for (const b of this.balls) {
      const head = b.mode === 'stacked' && !this.childOf(b) && this.chainOf(b).length === 3
      if (!head) b.dressed = -1
      else if (b.dressed < 0) {
        b.dressed = 0
        this.hooks.snowman?.(b)
        for (let k = 0; k < 4; k++) this.puff(b.x, b.y, (this.random() - 0.5) * 300, 7)
      } else b.dressed += dt
    }
  }
          fling(mass        , x        , y        , vx        )       {
    this.flung += mass
    while (this.flung > 40) {
      const r = 2 + this.random() * 3.8
      const part = Math.min(this.flung, massOfRadius(r) * 1.7)
      this.flung -= part
      this.crumb(x + (this.random() - 0.5) * 14, y - this.random() * 12, part, vx * (0.3 + this.random() * 1.3), -(40 + this.random() * 230))
      if (this.random() < 0.6) this.puff(x, y, vx, 2)
    }
  }
          crumb(x        , y        , mass        , vx        , vy        )       {
    if (mass <= 0) return
    if (this.crumbs.length >= MAX_CRUMBS) {
      const s = this.under(x, y)
      this.lost += s ? s.add(x, mass, 8) : mass
      return
    }
    this.crumbs.push({ x, y, vx, vy, mass, r: clamp(Math.sqrt(mass / Math.PI / 1.7), 0.9, 8) })
  }
          puff(x        , y        , vx        , count        , lift = 90)       {
    for (let k = 0; k < count && this.dust.length < MAX_DUST; k++) {
      const span = 0.7 + this.random() * 1.1
      this.dust.push({
        x: x + (this.random() - 0.5) * 16, y: y - this.random() * 10,
        vx: vx * (0.3 + this.random()) + (this.random() - 0.5) * 60, vy: -this.random() * lift,
        life: span, span, size: 0.5 + this.random() * 1.1,
      })
    }
  }
          moveCrumbs(dt        )       {
    const flying          = []
    for (const c of this.crumbs) {
      const before = c.y
      c.vy += 1500 * dt
      c.x += c.vx * dt
      c.y += c.vy * dt
      if (this.floor) c.x = clamp(c.x, 0, this.width)
      const bed = c.vy > 0 ? this.surfaces.find((s) => s.covers(c.x) && before <= s.groundY(c.x) + 3 && c.y >= s.topY(c.x) - c.r * 0.4) : undefined
      if (bed) {
        this.lost += bed.add(c.x, c.mass, Math.max(5, c.r * 2.2))
        continue
      }
      if (c.y > this.height + 40) this.lost += c.mass
      else flying.push(c)
    }
    this.crumbs = flying
  }
          moveDust(dt        )       {
    const drag = Math.exp(-2.6 * dt)
    for (const d of this.dust) {
      d.vx = d.vx * drag + this.breeze(d.x, d.y) * 0.5 * dt
      d.vy = d.vy * drag + 9 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.life -= dt
    }
    this.dust = this.dust.filter((d) => d.life > 0)
  }
          breeze(x        , y        )         {
    const t = this.time
    return 16 * Math.sin(t * 0.23 + y * 0.004) + 11 * Math.sin(t * 0.61 + x * 0.006 + y * 0.003)
  }
          get flakeCount()         {
    return Math.round(((this.options.flakes * this.width * this.height) / 1e6) * (this.options.snowfall ? HEAVY : 1))
  }
          flake(anywhere         )        {
    const depth = this.random()
    return {
      x: this.random() * this.width, y: anywhere ? this.random() * this.height : -8 - this.random() * 40,
      vx: 0, vy: 0, depth, phase: this.random() * 6.283,
    }
  }
          moveFlakes(dt        )       {
    const p = this.pointer
    const stirred = p.seen && Math.hypot(p.vx, p.vy) > 80
    const { storm, flakeCount } = this
    this.due = Math.min(this.due + (flakeCount / 5) * dt, Math.max(0, flakeCount - this.flakes.length))
    for (; this.due >= 1; this.due--) this.flakes.push(this.flake(false))
    const leave = Math.max(0, 1 - flakeCount / this.flakes.length) * (1 - Math.exp(-dt / 0.8))
    for (let k = this.flakes.length - 1; k >= 0; k--) {
      const f = this.flakes[k]
      if (leave && this.random() < leave && this.flakes.length > flakeCount) {
        this.flakes.splice(k, 1)
        continue
      }
      const pull = 1 - Math.exp(-dt * 1.8)
      f.vx += (this.breeze(f.x, f.y) * (0.4 + f.depth) * (1 + 2.4 * storm) + 7 * Math.sin(this.time * 1.3 + f.phase) - f.vx) * pull
      f.vy += ((16 + 34 * f.depth) * (1 + 2.6 * storm) - f.vy) * pull
      if (stirred) {
        const near = Math.exp(-((f.x - p.x) ** 2 + (f.y - p.y) ** 2) / 5200) * (0.4 + f.depth) * dt
        f.vx += clamp(p.vx, -1600, 1600) * 3.2 * near
        f.vy += clamp(p.vy, -1600, 1600) * 3.2 * near
      }
      const before = f.y
      f.x += f.vx * dt
      f.y += f.vy * dt
      if (f.x < -12) f.x = this.width + 10
      else if (f.x > this.width + 12) f.x = -10
      const bed = this.surfaces.find((s) => (s.walled || f.depth > BEHIND) && s.covers(f.x) && before <= s.groundY(f.x) + 2 && f.y >= s.topY(f.x))
      if (bed) {
        const mass = (2 + 5 * f.depth) * (1 + 2.5 * storm) * bed.roomAt(f.x)
        this.fallen += mass
        this.lost += bed.add(f.x, mass, 6, storm > 0.02)
      }
      if (!bed && f.y <= this.height + 10) continue
      this.flakes[k] = this.flake(false)
    }
  }
}


const LOOKS                      = {
  dark: { snow: '#c9d6f3', shade: '#4a5ea6', shadeAlpha: 0.13, rim: 'rgba(240,245,255,0.95)', outline: '', shadow: 'rgba(24,24,70,0.06)', grain: 0.16, glints: 0.5 },
  light: { snow: '#ffffff', shade: '#7f9cc6', shadeAlpha: 0.085, rim: 'rgba(255,255,255,1)', outline: 'rgba(104,130,170,0.42)', shadow: 'rgba(58,78,118,0.04)', grain: 0.06, glints: 0.35 },
}
const DEPTHS = Array.from({ length: 18 }, (_, k) => 1.2 + 0.62 * k + 0.115 * k * k)
const TAU = Math.PI * 2
/** Flakes of one depth go into one stroke: a thousand separate shapes cost several times more. */
const LAYERS = 6
const hash = (n        )         => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}
/** One for all: a page that is rebuilt on every turn of the phone would pile them up. */
let grain
const grainTile = ()                    => {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 192
  const ctx = tile.getContext('2d')
  const image = ctx.createImageData(192, 192)
  for (let i = 0; i < 192 * 192; i++) {
    const v = hash(i + 0.5)
    const dark = v < 0.5
    image.data.set(dark ? [70, 92, 130] : [255, 255, 255], i * 4)
    image.data[i * 4 + 3] = Math.abs(v - 0.5) * 2 > 0.72 ? 255 * (Math.abs(v - 0.5) * 2) : 0
  }
  ctx.putImageData(image, 0, 0)
  return tile
}
/** Everything in the air: repainted on every frame, so it is kept cheap. Specks do not need all the pixels of a retina screen. */
class Sky {
  theme        = 'dark'
  /** Boxes the snowflakes must not cross, so text under them stays readable. */
  shelters            = []
                   canvas
                   ctx
          scale = 1
  constructor(canvas                   ) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
  }
  resize(width        , height        , dpr        )       {
    this.scale = Math.min(dpr, 1.5)
    this.canvas.width = Math.round(width * this.scale)
    this.canvas.height = Math.round(height * this.scale)
    this.canvas.style.width = `${width}px`
    this.canvas.style.height = `${height}px`
  }
  draw(world       , lead = 0)       {
    const { ctx, scale } = this
    const look = LOOKS[this.theme]
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, world.width, world.height)
    const near = 1 + 0.6 * world.storm
    ctx.strokeStyle = this.theme === 'dark' ? '#fff' : '#8fa9cc'
    ctx.lineCap = 'round'
    for (let layer = 0; layer < LAYERS; layer++) {
      const depth = (layer + 0.5) / LAYERS
      const r = (0.6 + 1.3 * depth * depth) * near
      ctx.globalAlpha = 0.28 + 0.6 * depth
      ctx.lineWidth = r * 1.7
      ctx.beginPath()
      for (const f of world.flakes) {
        if (Math.floor(f.depth * LAYERS) !== layer) continue
        if (this.shelters.some((box) => f.x > box.left && f.x < box.right && f.y > box.top && f.y < box.bottom)) continue
        const turn = f.phase + world.time * (0.4 + f.depth)
        ctx.moveTo(f.x, f.y)
        ctx.lineTo(f.x + Math.cos(turn) * r * 0.6, f.y + Math.sin(turn) * r * 0.6)
      }
      ctx.stroke()
    }
    if (this.litAt) this.lampFlakes(world, near)
    ctx.fillStyle = this.theme === 'dark' ? look.snow : look.outline || look.snow
    for (const d of world.dust) {
      ctx.globalAlpha = 0.75 * Math.min(1, (d.life / d.span) * 1.6)
      ctx.beginPath()
      ctx.arc(d.x, d.y, d.size, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    this.crumbs(world, look, lead)
  }
  /** Snow is seen best where a street lamp shines through it. */
  lampFlakes(world, near) {
    const { ctx } = this
    ctx.fillStyle = '#ffe9b8'
    for (const f of world.flakes) {
      const light = this.litAt(f.x, f.y)
      if (light < 0.05) continue
      ctx.globalAlpha = Math.min(1, light)
      ctx.beginPath()
      ctx.arc(f.x, f.y, (0.9 + 1.5 * f.depth) * near, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
          crumbs(world       , look      , lead        )       {
    const { ctx } = this
    for (const c of world.crumbs) {
      const x = c.x + c.vx * lead
      const y = c.y + c.vy * lead
      ctx.fillStyle = look.snow
      ctx.beginPath()
      ctx.ellipse(x, y, c.r * 1.08, c.r * 0.94, c.x * 0.05, 0, TAU)
      ctx.fill()
      if (look.outline) {
        ctx.strokeStyle = look.outline
        ctx.lineWidth = 0.8
        ctx.stroke()
      }
      if (c.r > 1.8) {
        ctx.globalAlpha = look.shadeAlpha * 1.8
        ctx.fillStyle = look.shade
        ctx.beginPath()
        ctx.ellipse(x + c.r * 0.22, y + c.r * 0.3, c.r * 0.72, c.r * 0.6, 0, 0, TAU)
        ctx.fill()
        ctx.globalAlpha = 1
      }
    }
  }
}
/** Snow on the edges and balls: repainted only when they change. */
class Ground {
  theme        = 'dark'
                   canvas
                   ctx
                   grain
          dpr = 1
  /** The floor goes on this far below the window: a phone shows the page under its browser bar. */
          below = 0
  constructor(canvas                   ) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.grain = this.ctx.createPattern(grain ??= grainTile(), 'repeat')
  }
  resize(width        , height        , dpr        , below        , lift = 0)       {
    this.below = below + lift
    this.dpr = Math.min(dpr, 2)
    this.canvas.width = Math.round(width * this.dpr)
    this.canvas.height = Math.round((height + this.below) * this.dpr)
    this.canvas.style.width = `${width}px`
    this.canvas.style.height = `${height + this.below}px`
  }
  draw(world       , lead = 0)       {
    const { ctx, dpr } = this
    const look = LOOKS[this.theme]
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, world.width, world.height + this.below)
    for (const s of world.surfaces) {
      if (s.hidden) continue
      for (const b of world.balls) if (b.surface === s) this.stack(world, b, look, lead)
      this.bed(world, s, look)
    }
    for (const b of world.balls) {
      if (!b.base && !b.surface) this.stack(world, b, look, lead)
    }
    if (this.light) {
      ctx.globalCompositeOperation = 'source-atop'
      this.light(ctx)
      ctx.globalCompositeOperation = 'source-over'
    }
  }
          bedPath(s         )         {
    const path = new Path2D()
    const { n, h } = s
    const bulge = (i        )         => {
      const edge = Math.min(i, n - 1 - i) * CELL
      if (s.walled || edge > 22) return 0
      const near = 1 - edge / 22
      return Math.min(6, h[Math.min(n - 1, Math.max(0, i < n / 2 ? i + 8 : i - 8))] * 0.2) * near * near * (i < n / 2 ? -1 : 1)
    }
    // Past the window's edge, or the shading shows a pale strip along it.
    const beyond = (i) => (s.walled && (i === 0 || i === n - 1) ? (i ? 40 : -40) : bulge(i))
    path.moveTo(s.columnX(0) + beyond(0), s.groundAt(0) + 0.5)
    for (let i = 0; i < n; i++) path.lineTo(s.columnX(i) + beyond(i), s.topAt(i))
    let sag = 0
    const reach = 10
    for (let i = n - 1; i >= 0; i--) {
      const around = (h[i] + h[Math.max(0, i - reach)] + h[Math.min(n - 1, i + reach)]) / 3
      sag += (Math.min(10, around * 0.2) - sag) * 0.14
      const taper = s.walled ? 0 : Math.min(1, (Math.min(i, n - 1 - i) * CELL) / 30)
      path.lineTo(s.columnX(i) + (s.walled ? beyond(i) : bulge(i) * 0.6), s.groundAt(i) + 0.5 + sag * taper + (s.walled ? this.below : 0))
    }
    path.closePath()
    return path
  }
          bed(world       , s         , look      )       {
    const { ctx } = this
    const path = this.bedPath(s)
    if (!s.walled) {
      ctx.fillStyle = look.shadow
      for (const dy of [1, 2, 3, 4.2, 5.6, 7.2, 9, 11]) {
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, dy * this.dpr)
        ctx.fill(path)
      }
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    }
    ctx.fillStyle = look.snow
    ctx.fill(path)
    ctx.save()
    ctx.clip(path)
    ctx.fillStyle = look.shade
    ctx.globalAlpha = look.shadeAlpha * 0.42
    for (const d of DEPTHS) {
      ctx.save()
      ctx.translate(d * 0.42, d)
      ctx.fill(path)
      ctx.restore()
    }
    ctx.globalAlpha = 1
    for (const b of world.balls) if (b.surface === s) this.contact(b, look)
    ctx.globalAlpha = look.grain
    ctx.fillStyle = this.grain
    ctx.fillRect(s.x - 10, s.y - 200, s.width + 20, 240 + this.below)
    ctx.globalAlpha = 1
    ctx.restore()
    if (look.outline) {
      ctx.strokeStyle = look.outline
      ctx.lineWidth = 1
      ctx.stroke(path)
    }
    this.rim(s, look)
    this.glints(world, s, look)
  }
          rim(s         , look      )       {
    const { ctx } = this
    ctx.strokeStyle = look.rim
    ctx.lineWidth = 1.1
    ctx.beginPath()
    for (let i = 4; i < s.n - 4; i++) ctx.lineTo(s.columnX(i), s.topAt(i) + 0.6)
    ctx.stroke()
  }
          contact(b      , look      )       {
    const { ctx } = this
    const y = b.y + b.r * 0.92
    const glow = ctx.createRadialGradient(b.x + b.r * 0.2, y, 0, b.x + b.r * 0.2, y, b.r * 1.25)
    glow.addColorStop(0, look.shade)
    glow.addColorStop(1, 'rgba(110,140,190,0)')
    ctx.globalAlpha = 0.42 * b.rise
    ctx.fillStyle = glow
    ctx.fillRect(b.x - b.r * 1.4, y - b.r * 1.4, b.r * 3.2, b.r * 2.8)
    ctx.globalAlpha = 1
  }
  /** Sparkles sit still in the snow and flare when the light, which is the pointer, hits them right. */
          glints(world       , s         , look      )       {
    const { ctx } = this
    const p = world.pointer
    ctx.fillStyle = '#fff'
    for (let i = 6; i < s.n - 6; i += 5) {
      const seed = hash(i + (s.walled ? 0.37 : 0))
      const depth = 2 + hash(i * 3.7) * 22
      if (s.h[i] < depth + 2) continue
      const x = s.columnX(i)
      const y = s.topAt(i) + depth
      const light = p.seen ? Math.exp(-((x - p.x) ** 2 + (y - p.y) ** 2) / 26000) : 0
      const turn = Math.sin(world.time * (0.7 + seed * 1.6) + seed * 40 + (p.seen ? (p.x - x) * 0.018 : 0))
      const power = Math.max(0, turn - 0.72) * 3.4 * (0.35 + light) * look.glints
      if (power > 0.05) this.spark(x, y, 1.1 + 2.6 * power * hash(i * 1.3), Math.min(1, power))
    }
  }
          spark(x        , y        , size        , alpha        )       {
    const { ctx } = this
    ctx.globalAlpha = alpha
    ctx.beginPath()
    const waist = size * 0.16
    for (let k = 0; k < 8; k++) {
      const r = k % 2 ? waist : size
      ctx.lineTo(x + Math.cos((k * Math.PI) / 4) * r, y + Math.sin((k * Math.PI) / 4) * r)
    }
    ctx.fill()
    ctx.globalAlpha = 1
  }
          stack(world       , root      , look      , lead        )       {
    const chain = world.chainOf(root)
    const head = chain[2]
    const dressed = head && head.dressed >= 0 ? pop(head.dressed) : 0
    if (dressed) this.arms(chain[1], dressed)
    chain.forEach((b, k) => this.ball(world, b, look, lead, k > 0 ? chain[k - 1] : null))
    if (dressed) this.clothes(world, chain, dressed)
  }
          ball(world       , b      , look      , lead        , below             )       {
    const { ctx } = this
    const x = b.x + (b.mode === 'stacked' ? 0 : b.vx * lead)
    const y = b.y + (b.mode === 'air' ? b.vy * lead : 0)
    const rise = 1 - (1 - b.rise) ** 2
    ctx.save()
    if (b.rise < 1 && b.surface) {
      ctx.beginPath()
      ctx.rect(x - b.r * 2, y - b.r * 3, b.r * 4, b.surface.groundY(x) - y + b.r * 3)
      ctx.clip()
    }
    ctx.translate(x, y + b.r + (1 - rise) * b.r * 1.7)
    const size = 1 - 0.42 * (b.far || 0)
    ctx.scale((1 + b.squash * 0.6) * size, (1 - b.squash) * size)
    ctx.translate(0, -b.r)
    const path = new Path2D()
    const n = b.outline.length
    const at = (i        )                   => {
      const k = ((i % n) + n) % n
      const a = (k / n) * TAU + b.angle
      return [Math.cos(a) * b.r * b.outline[k], Math.sin(a) * b.r * b.outline[k]]
    }
    for (let i = 0; i < n; i++) {
      const [ax, ay] = at(i)
      const [bx, by] = at(i + 1)
      if (i === 0) path.moveTo((ax + bx) / 2, (ay + by) / 2)
      else path.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2)
    }
    path.closePath()
    ctx.fillStyle = look.snow
    ctx.fill(path)
    ctx.save()
    ctx.clip(path)
    this.blotches(b, look)
    this.volume(b, look, below)
    ctx.restore()
    if (look.outline) {
      ctx.strokeStyle = look.outline
      ctx.lineWidth = 1
      ctx.stroke(path)
    }
    if (b.r > 9) this.ballGlints(world, b, look)
    ctx.restore()
  }
          blotches(b      , look      )       {
    const { ctx } = this
    ctx.save()
    ctx.rotate(b.angle)
    for (let k = 0; k < 7; k++) {
      const a = hash(b.id * 9 + k) * TAU
      const d = Math.sqrt(hash(b.id * 5 + k * 2.3)) * b.r * 0.85
      const size = b.r * (0.28 + 0.34 * hash(b.id + k * 7.7))
      const x = Math.cos(a) * d
      const y = Math.sin(a) * d
      const spot = ctx.createRadialGradient(x, y, 0, x, y, size)
      const tint = k % 3 === 2 ? '#ffffff' : look.shade
      spot.addColorStop(0, tint)
      spot.addColorStop(1, `${tint}00`)
      ctx.globalAlpha = (k % 3 === 2 ? 0.5 : 0.26) * (0.5 + 0.5 * hash(k + b.id * 3))
      ctx.fillStyle = spot
      ctx.fillRect(x - size, y - size, size * 2, size * 2)
    }
    ctx.globalAlpha = look.grain * 1.2
    ctx.fillStyle = this.grain
    ctx.fillRect(-b.r * 1.2, -b.r * 1.2, b.r * 2.4, b.r * 2.4)
    ctx.restore()
    ctx.globalAlpha = 1
  }
          volume(b      , look      , below             )       {
    const { ctx } = this
    const r = b.r * 1.08
    const body = ctx.createRadialGradient(-r * 0.38, -r * 0.46, r * 0.12, -r * 0.12, -r * 0.14, r * 1.18)
    body.addColorStop(0, 'rgba(255,255,255,0.9)')
    body.addColorStop(0.42, 'rgba(255,255,255,0)')
    ctx.fillStyle = body
    ctx.fillRect(-r, -r, r * 2, r * 2)
    const night = ctx.createRadialGradient(-r * 0.4, -r * 0.48, r * 0.5, -r * 0.2, -r * 0.24, r * 1.32)
    night.addColorStop(0, 'rgba(110,140,190,0)')
    night.addColorStop(1, look.shade)
    ctx.globalAlpha = clamp(look.shadeAlpha * 7.2, 0, 0.95)
    ctx.fillStyle = night
    ctx.fillRect(-r, -r, r * 2, r * 2)
    const bounce = ctx.createLinearGradient(0, r * 0.62, 0, r)
    bounce.addColorStop(0, 'rgba(255,255,255,0)')
    bounce.addColorStop(1, 'rgba(255,255,255,0.4)')
    ctx.globalAlpha = below ? 0 : 1
    ctx.fillStyle = bounce
    ctx.fillRect(-r, r * 0.6, r * 2, r * 0.5)
    ctx.globalAlpha = 1
  }
          ballGlints(world       , b      , look      )       {
    this.ctx.fillStyle = '#fff'
    for (let k = 0; k < Math.min(16, b.r / 2.4); k++) {
      const a = hash(b.id * 3.1 + k) * TAU + b.angle
      const d = Math.sqrt(hash(b.id + k * 4.4)) * b.r * 0.85
      const power = Math.max(0, Math.sin(world.time * 1.4 + k * 2.4 + a * 3) - 0.7) * 2.8 * look.glints
      if (power > 0.06) this.spark(Math.cos(a) * d, Math.sin(a) * d, 1 + 2.2 * power, Math.min(1, power))
    }
  }
          arms(middle      , grown        )       {
    const { ctx } = this
    ctx.strokeStyle = this.theme === 'dark' ? '#8a6242' : '#6b4a30'
    ctx.lineCap = 'round'
    for (const side of [-1, 1]) {
      const reach = middle.r * grown
      const x = middle.x + side * middle.r * 0.8
      const y = middle.y - middle.r * 0.2
      ctx.lineWidth = Math.max(1.4, middle.r * 0.09)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + side * reach * 0.6, y - reach * 0.1, x + side * reach * 1.15, y - reach * 0.75)
      ctx.moveTo(x + side * reach * 0.82, y - reach * 0.38)
      ctx.lineTo(x + side * reach * 1.25, y - reach * 0.42)
      ctx.stroke()
    }
  }
          clothes(world       , [, middle, head]        , grown        )       {
    const { ctx } = this
    const look = [head.gazeX, head.gazeY]
    const r = head.r
    const dot = (x        , y        , size        ) => {
      ctx.beginPath()
      ctx.arc(x, y, size * grown, 0, TAU)
      ctx.fill()
    }
    const neck = head.y + r * 0.78
    ctx.strokeStyle = '#d4473c'
    ctx.lineCap = 'round'
    ctx.lineWidth = r * 0.34 * grown
    ctx.beginPath()
    ctx.moveTo(head.x - r * 0.72, neck - r * 0.06)
    ctx.quadraticCurveTo(head.x, neck + r * 0.34, head.x + r * 0.72, neck - r * 0.06)
    ctx.stroke()
    ctx.lineWidth = r * 0.27 * grown
    const swing = clamp(-head.vx * 0.02, -6, 6) + Math.sin(world.time * 1.7) * 1.2
    ctx.beginPath()
    ctx.moveTo(head.x + r * 0.42, neck + r * 0.14)
    ctx.quadraticCurveTo(head.x + r * 0.55 + swing * 0.4, neck + r * 0.5, head.x + r * 0.5 + swing, neck + r * 0.95)
    ctx.stroke()
    ctx.fillStyle = '#23262d'
    const ex = head.x + look[0] * r * 0.2
    const ey = head.y - r * 0.16 + look[1] * r * 0.12
    const blink = world.time % 4.3 < 0.12 ? 0.25 : 1
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(ex + side * r * 0.3, ey)
      ctx.scale(1, blink)
      dot(0, 0, r * 0.115)
      ctx.restore()
    }
    for (let k = -2; k <= 2; k++) dot(ex + k * r * 0.16, ey + r * (0.6 - 0.05 * k * k), r * 0.05)
    for (const k of [-0.35, 0.05, 0.45]) dot(middle.x + middle.r * 0.04, middle.y + middle.r * k, middle.r * 0.075)
    const nx = ex + look[0] * r * 0.62 * grown
    const ny = ey + r * 0.26 + look[1] * r * 0.3 * grown
    ctx.fillStyle = '#f08a34'
    ctx.beginPath()
    const a = Math.atan2(ny - (ey + r * 0.24), nx - ex) + Math.PI / 2
    ctx.moveTo(ex + Math.cos(a) * r * 0.12, ey + r * 0.24 + Math.sin(a) * r * 0.12)
    ctx.lineTo(nx, ny)
    ctx.lineTo(ex - Math.cos(a) * r * 0.12, ey + r * 0.24 - Math.sin(a) * r * 0.12)
    ctx.arc(ex, ey + r * 0.24, r * 0.12 * grown, a + Math.PI, a, true)
    ctx.fill()
  }
}
/** Ease-out with a small overshoot. */
const pop = (t        )         => {
  const k = clamp(t / 0.45, 0, 1) - 1
  return Math.max(0, 1 + 2.7 * k * k * k + 1.7 * k * k)
}


const CURSOR_CSS = '.snow-grab, .snow-grab * { cursor: grab !important } .snow-grabbing, .snow-grabbing * { cursor: grabbing !important }'
const radiusOf = (element             )         => {
  const radius = getComputedStyle(element).borderTopLeftRadius
  return (parseFloat(radius) || 0) * (radius.endsWith('%') ? element.offsetWidth / 100 : 1)
}
/** In ms: a 120 Hz screen gets every second frame, resting snow sparkles every `SPARKLE`. */
const SHORTEST = 12
const SPARKLE = 90
/** Without motion there are no frames; this is how often the page is checked for elements that have moved. */
const GLANCE = 250
/** How far past the snow or a ball a finger may land, px. */
const FINGER = 16
/** Height of the bar a phone lays over the bottom of the page, with a margin, px. */
const BROWSER_BAR = 170
const createSnow = ({ on, floor = true, theme = 'dark', zIndex = 40, lift = () => 0, density = 2, hooks = {}, litAt, ...options }             )       => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const layer = () => {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = `position:fixed;left:0;top:0;pointer-events:none;z-index:${zIndex}`
    document.body.append(canvas)
    return canvas
  }
  const layers = [layer(), layer()]
  const css = document.createElement('style')
  css.textContent = CURSOR_CSS
  document.head.append(css)
  const root = document.documentElement
  const below = matchMedia('(pointer: coarse)').matches ? BROWSER_BAR : 0
  const view = () => ({ width: root.clientWidth, height: window.innerHeight })
  const world = new World(view().width, view().height, still ? { ...options, flakes: 0, regrow: 0 } : options)
  const snowpack = new Ground(layers[0])
  const sky = new Sky(layers[1])
  sky.theme = snowpack.theme = theme
  sky.litAt = litAt
  snowpack.light = hooks.light
  world.hooks = hooks
  const radii = new Map(on.map((element) => [element, radiusOf(element)]))
  const placeOf = (element             ) => {
    const box = element.getBoundingClientRect()
    return { box, x: box.left, y: box.top, width: box.width, radius: Math.min(radii.get(element) , box.height / 2) }
  }
  const surfaces = new Map                      (on.map((element) => [element, world.addSurface(placeOf(element))]))
  const ground = () => ({ x: 0, y: view().height - lift(), width: view().width, radius: 0 })
  if (floor) world.addSurface(ground(), true)
  const events = new AbortController()
  const { signal } = events
  let frame = 0
  let last = 0
  let moved = 0
  let painted = 0
  let paused = false
  /** The pointer that holds a ball; the others are ignored until it lets go. */
  let hand                = null
  /** Puts the snow where the elements are now; tells whether anything has moved. */
  const follow = ()          => {
    let changed = false
    sky.shelters = []
    for (const [element, surface] of surfaces) {
      if (!element.isConnected) {
        world.removeSurface(surface)
        surfaces.delete(element)
        changed = true
        continue
      }
      const place = placeOf(element)
      const hidden = !place.width
      if (hidden !== surface.hidden) {
        world.setHidden(surface, hidden)
        changed = true
      }
      if (hidden) continue
      if (world.moveSurface(surface, place)) changed = true
      sky.shelters.push(place.box)
    }
    if (world.floor && world.moveSurface(world.floor, ground())) changed = true
    return changed
  }
  const paint = (lead = 0) => {
    snowpack.draw(world, lead)
    sky.draw(world, lead)
    painted = world.time
  }
  const fit = () => {
    const { width, height } = view()
    for (const element of surfaces.keys()) radii.set(element, radiusOf(element))
    world.resize(width, height)
    sky.resize(width, height, Math.min(devicePixelRatio, density))
    snowpack.resize(width, height, Math.min(devicePixelRatio, density), below, lift())
    follow()
    paint()
  }
  const advance = (seconds        ) => {
    follow()
    const lead = world.advance(seconds)
    if (world.reshaping || world.time - painted > SPARKLE / 1000) paint(lead)
    else sky.draw(world, lead)
  }
  const tick = (now        ) => {
    frame = requestAnimationFrame(tick)
    if (last && now - last < SHORTEST) return
    const seconds = last ? Math.min((now - last) / 1000, 0.05) : 0
    last = now
    advance(seconds)
  }
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = last = 0
  }
  const start = () => {
    if (frame || still || paused || signal.aborted || document.hidden) return
    frame = requestAnimationFrame(tick)
  }
  const hint = (x        , y        ) => {
    root.classList.toggle('snow-grabbing', !!world.pointer.held)
    root.classList.toggle('snow-grab', !world.pointer.held && !!(world.ballAt(x, y) || world.snowAt(x, y)))
  }
  const onMove = (event              ) => {
    if (hand === null ? !event.isPrimary : event.pointerId !== hand) return
    const mouse = event.pointerType === 'mouse'
    if (hand !== null && mouse && !(event.buttons & 1)) letGo()
    const batch = event.getCoalescedEvents?.() ?? []
    for (const e of batch.length ? batch : [event]) {
      world.pointerMove(e.clientX, e.clientY, moved ? (e.timeStamp - moved) / 1000 : 1)
      moved = e.timeStamp
    }
    if (mouse) hint(event.clientX, event.clientY)
  }
  const onDown = (event              ) => {
    const mouse = event.pointerType === 'mouse'
    if (hand !== null || !event.isPrimary || event.button !== 0 || (mouse && event.ctrlKey)) return
    if (!mouse) {
      world.pointerLeave()
      world.pointerMove(event.clientX, event.clientY, 1)
      moved = event.timeStamp
    }
    if (event.target.closest?.('a, button, dialog') || hooks.busy?.(event.clientX, event.clientY)) return
    if (!world.grab(event.clientX, event.clientY, mouse ? 0 : FINGER)) return
    hooks.grab?.(event.clientX, event.clientY)
    hand = event.pointerId
    event.preventDefault()
    event.stopPropagation()
    hint(event.clientX, event.clientY)
  }
  const letGo = () => {
    hand = null
    world.release()
  }
  const swallow = (click       ) => {
    click.preventDefault()
    click.stopPropagation()
  }
  const onUp = (event              ) => {
    if (hand !== null && event.pointerId !== hand) return
    const held = hand !== null
    letGo()
    if (event.pointerType !== 'mouse') return world.pointerLeave()
    hint(event.clientX, event.clientY)
    if (!held) return
    addEventListener('click', swallow, true)
    setTimeout(() => removeEventListener('click', swallow, true))
  }
  const onTouch = (event            ) => {
    const { clientX, clientY } = event.touches[0]
    const sweeping = world.options.control === 'touch' && !!world.snowAt(clientX, clientY, FINGER)
    if (world.pointer.held || (event.touches.length === 1 && sweeping)) event.preventDefault()
  }
  if (!still) {
    addEventListener('pointermove', onMove, { passive: true, signal })
    addEventListener('pointerdown', onDown, { capture: true, signal })
    addEventListener('pointerup', onUp, { signal })
    addEventListener('pointercancel', onUp, { signal })
    addEventListener('touchstart', onTouch, { passive: false, signal })
    root.addEventListener('pointerleave', () => { if (hand === null) world.pointerLeave() }, { signal })
  }
  addEventListener('resize', fit, { signal })
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()), { signal })
  const glance = () => { if (!document.hidden && follow()) paint() }
  const watch = still ? setInterval(glance, GLANCE) : 0
  if (still) addEventListener('scroll', glance, { capture: true, passive: true, signal })
  fit()
  start()
  return {
    world,
    setTheme(next) {
      sky.theme = snowpack.theme = next
      paint()
    },
    setControl(next) {
      letGo()
      world.options.control = next
    },
    setGiants(on) {
      world.options.giants = on
    },
    setSnowfall(on) {
      world.options.snowfall = on
    },
    shake: (strength, element, x) => {
      const surface = element && surfaces.get(element)
      if (!still && (surface || !element)) world.shake(strength, surface, x)
    },
    advance: (seconds) => {
      for (let left = seconds; left > 1e-6; left -= 1 / 60) advance(Math.min(left, 1 / 60))
    },
    pause() {
      paused = true
      stop()
    },
    resume() {
      paused = false
      start()
    },
    destroy() {
      stop()
      clearInterval(watch)
      events.abort()
      for (const canvas of layers) {
        canvas.width = canvas.height = 0
        canvas.remove()
      }
      css.remove()
      root.classList.remove('snow-grab', 'snow-grabbing')
    },
  }
}

export { createSnow }
