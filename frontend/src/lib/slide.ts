import { mayMove } from '@/lib/motion'

/**
 * A number that moves as if a soft spring pulled it: quick at first, slow at the end.
 * Letters, cards and the 3D friends watch the same number, so they always move together.
 */
export class Slide {
  /** Where it is at this moment. 1.5 is halfway between place 1 and place 2. */
  now: number
  /** Where it is going. */
  goal: number
  readonly #pull: number
  readonly #watchers = new Set<() => void>()
  #speed = 0
  #frame = 0
  #lastTime = 0

  /** A higher pull means a quicker spring. */
  constructor(start = 0, pull = 34) {
    this.now = this.goal = start
    this.#pull = pull
  }

  /** Slides to a new place. For people who want less movement it jumps there. */
  to(goal: number) {
    if (!mayMove()) return this.jump(goal)
    this.goal = goal
    if (this.#frame || goal === this.now) return
    this.#lastTime = 0
    this.#frame = requestAnimationFrame(this.#step)
  }

  /** Goes to a place at once. A finger that drags uses this for every small movement. */
  jump(place: number) {
    cancelAnimationFrame(this.#frame)
    this.#frame = this.#speed = 0
    this.now = this.goal = place
    this.#tell()
  }

  /** Calls `watcher` now and after every movement. Gives back a function that ends it. */
  watch(watcher: () => void) {
    this.#watchers.add(watcher)
    watcher()
    return () => void this.#watchers.delete(watcher)
  }

  /** The browser calls this before it draws the next picture, about 60 times a second. */
  #step = (time: number) => {
    const passed = this.#lastTime ? Math.min(0.25, (time - this.#lastTime) / 1000) : 1 / 60
    this.#lastTime = time
    // Many small steps instead of one big one, so that a slow computer shows fewer pictures but the same movement
    const steps = Math.ceil(passed / 0.02)
    const seconds = passed / steps
    for (let i = 0; i < steps; i++) {
      this.#speed += ((this.goal - this.now) * this.#pull - this.#speed * 1.92 * Math.sqrt(this.#pull)) * seconds
      this.now += this.#speed * seconds
    }
    const arrived = Math.abs(this.goal - this.now) < 0.0006 && Math.abs(this.#speed) < 0.004
    if (arrived) {
      this.now = this.goal
      this.#speed = 0
    }
    this.#frame = arrived ? 0 : requestAnimationFrame(this.#step)
    this.#tell()
  }

  #tell() {
    for (const watcher of this.#watchers) watcher()
  }
}
