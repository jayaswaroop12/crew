import { clamp, moveWord, smooth, wrap } from '@/lib/motion'
import type { Photo } from '@/lib/photo'
import { Slide } from '@/lib/slide'
import type { Area } from '@/lib/themes'

/** The five main pages, in the order of the menu. They form a circle: after Friends comes Home again. */
export const mainPages: { area: Area; to: string; label: string; word: string; friend: string }[] = [
  { area: 'home', to: '/dashboard', label: 'Home', word: 'Hello', friend: '3D friend wearing a party hat' },
  { area: 'events', to: '/events', label: 'Events', word: 'Events', friend: '3D friend holding three balloons' },
  { area: 'polls', to: '/polls', label: 'Polls', word: 'Polls', friend: '3D friend holding a sign with a bar chart' },
  { area: 'bills', to: '/expenses', label: 'Bills', word: 'Bills', friend: '3D friend with gold coins circling around' },
  { area: 'friends', to: '/community', label: 'Friends', word: 'Friends', friend: '3D friend wearing a gold crown' },
]

/** Which main page is in front. 5 is Home after one full round, so the number can grow without end. */
export const mainSlide = new Slide()
/** 0: a main page. 1: a community has slid up. */
export const rise = new Slide()
/** From 0 to 1 is one jump for joy. */
export const joy = new Slide(1)
export const stageSlides = [mainSlide, rise, joy]

/** The page number of a place in the circle: 5 is 0 again, and -1 is 4. */
export const pageAt = (place: number) => ((Math.round(place) % mainPages.length) + mainPages.length) % mainPages.length

let started = false

/** Lets the friend of this area walk in, the shortest way round. The first one is simply there. */
export function showArea(index: number) {
  const place = Math.round(mainSlide.goal)
  const goal = place + wrap(index - place, mainPages.length)
  if (started) mainSlide.to(goal)
  else mainSlide.jump(goal)
  started = true
}

/** The friends jump for joy, for example after an answer or a vote. */
export function cheer() {
  joy.jump(0)
  joy.to(1)
}

type Layer = { element: HTMLElement; place: number; inside: boolean }

/** Moves everything on the stage of the main pages: words, pages, photos of old pages and the slanted panel. */
export class Stage {
  readonly #words: HTMLElement[]
  readonly #panel: HTMLElement
  readonly #photoPlace: HTMLElement
  readonly #page: Layer
  #photos: Layer[] = []

  constructor(root: HTMLElement) {
    const find = (selector: string) => root.querySelector<HTMLElement>(selector)!
    this.#words = Array.from(root.querySelectorAll<HTMLElement>('[data-word]'))
    this.#panel = find('[data-panel]')
    this.#photoPlace = find('[data-photos]')
    this.#page = { element: find('[data-page]'), place: 0, inside: false }
  }

  /** The place of the page that is shown now. */
  get place() {
    return this.#page.place
  }

  /** A new page has come. Where it stands in the circle, and whether it is the page of one community. */
  show(place: number, inside: boolean) {
    this.#page.place = place
    this.#page.inside = inside
    this.draw()
  }

  /** The old page leaves as a photo, from the place where it was. */
  leave({ copy, left, top, width }: Photo) {
    Object.assign(copy.style, { position: 'absolute', margin: '0', left: `${left}px`, top: `${top + window.scrollY}px`, width: `${width}px` })
    this.#photoPlace.append(copy)
    this.#photos.push({ ...this.#page, element: copy })
  }

  draw = () => {
    const up = smooth(rise.now)
    this.#words.forEach((word, i) => {
      moveWord(word, wrap(i - mainSlide.now, mainPages.length))
      word.style.opacity = String(1 - up)
    })
    this.#panel.style.visibility = up > 0.002 ? 'visible' : 'hidden'
    this.#panel.style.transform = `translateY(${(1 - up) * 100}%)`
    this.#move(this.#page, up)
    const arrived = mainSlide.now === mainSlide.goal && rise.now === rise.goal
    this.#photos = this.#photos.filter((photo) => {
      const gone = this.#move(photo, up) || arrived
      if (gone) photo.element.remove()
      return !gone
    })
  }

  /** Puts one page where it belongs. Says true when nobody can see it any more. */
  #move({ element: { style }, place, inside }: Layer, up: number) {
    if (inside) {
      style.transform = up < 1 ? `translateY(${(1 - up) * 80}vh)` : ''
      style.opacity = String(clamp(up * 1.6 - 0.4))
      style.setProperty('--up', String(up)) // the letters of the title use it
      return up < 0.02
    }
    const away = clamp(place - mainSlide.now, -1, 1)
    const moving = away !== 0 || up > 0
    style.transform = moving
      ? `perspective(1500px) translate3d(${away * window.innerWidth * 0.95}px, ${up * -90}px, ${Math.abs(away) * -420}px) rotateY(${away * -34}deg)`
      : ''
    style.opacity = String(1 - up)
    style.setProperty('--away', String(away)) // rows use it to come one after the other
    return Math.abs(away) > 0.98 || up > 0.98
  }
}
