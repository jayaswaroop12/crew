import type { Slide } from '@/lib/slide'

type Options = {
  slide: Slide
  /** How many pixels are one step. */
  step: () => number
  /** The first and the last place that a finger can reach. */
  range?: () => [number, number]
  /** False: this touch is not for us, for example because it starts in a text. */
  accepts?: (event: PointerEvent) => boolean
  /** The finger has let go near this place. */
  onEnd: (place: number) => void
}

const STARTS_AFTER = 8 // pixels: anything shorter is a tap and still presses the button under it
const QUICK = 0.35 // pixels per millisecond: a quick swipe goes one step, even when it was short

/** Lets people slide `element` with a finger or the mouse. Gives back a function that ends it. */
export function swipe(element: HTMLElement, { slide, step, range, accepts, onEnd }: Options) {
  const events = new AbortController()
  const { signal } = events
  let finger: number | null = null
  let sliding = false
  let from = { x: 0, place: 0 }
  let last = { x: 0, time: 0 }
  let speed = 0

  function begin(event: PointerEvent) {
    sliding = false
    if (event.button !== 0 || (accepts && !accepts(event))) return
    event.stopPropagation() // cards inside a page slide alone, without the page
    finger = event.pointerId
    from = { x: event.clientX, place: Math.round(slide.goal) }
    last = { x: event.clientX, time: event.timeStamp }
    speed = 0
  }

  function move(event: PointerEvent) {
    if (event.pointerId !== finger) return
    const distance = event.clientX - from.x
    if (!sliding && Math.abs(distance) > STARTS_AFTER) {
      sliding = true
      element.setPointerCapture(event.pointerId) // from now on all movements come to us, also outside the element
    }
    if (!sliding) return
    speed = (event.clientX - last.x) / Math.max(1, event.timeStamp - last.time)
    last = { x: event.clientX, time: event.timeStamp }
    const [low, high] = range?.() ?? [-Infinity, Infinity]
    slide.jump(Math.max(low - 0.35, Math.min(high + 0.35, from.place - distance / step())))
  }

  function end(event: PointerEvent) {
    if (event.pointerId !== finger) return
    finger = null
    if (!sliding) return
    const short = Math.abs(slide.now - from.place) < 0.6
    const place = short && Math.abs(speed) > QUICK ? from.place - Math.sign(speed) : Math.round(slide.now)
    const [low, high] = range?.() ?? [-Infinity, Infinity]
    onEnd(Math.max(low, Math.min(high, place)))
  }

  /** After sliding, the browser would also press the button where the finger let go. */
  function click(event: MouseEvent) {
    if (!sliding) return
    sliding = false
    event.preventDefault()
    event.stopPropagation()
  }

  element.addEventListener('pointerdown', begin, { signal })
  element.addEventListener('pointermove', move, { signal })
  element.addEventListener('pointerup', end, { signal })
  element.addEventListener('pointercancel', end, { signal })
  element.addEventListener('click', click, { signal, capture: true })
  element.addEventListener('dragstart', (event) => event.preventDefault(), { signal }) // links can be dragged too
  return () => events.abort()
}
