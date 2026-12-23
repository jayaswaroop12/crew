/** Sent to a 3D canvas that must draw at once, because its picture cannot be copied later. */
export const DRAW_NOW = 'draw-now'

/** A still copy of a part of the page, and where that part was on the screen. */
export type Photo = { copy: HTMLElement; left: number; top: number; width: number; scroll: number; theme?: string }

/**
 * Takes a "photo" of a part of the page: a copy that nobody can use, only look at.
 * It leaves slowly while the real page has already changed.
 */
export function takePhoto(page: HTMLElement): Photo {
  const copy = page.cloneNode(true) as HTMLElement
  const { transform } = page.style
  page.style.transform = 'none' // it may be on the move: we want its real place
  const { left, top, width } = page.getBoundingClientRect()
  page.style.transform = transform
  const canvases = copy.querySelectorAll('canvas')
  page.querySelectorAll('canvas').forEach((canvas, i) => {
    canvas.dispatchEvent(new Event(DRAW_NOW))
    canvases[i].width = canvas.width
    canvases[i].height = canvas.height
    canvases[i].getContext('2d')?.drawImage(canvas, 0, 0)
  })
  for (const element of copy.querySelectorAll('[id], [name]')) {
    element.removeAttribute('id') // an id may exist only once on a page
    element.removeAttribute('name')
  }
  for (const field of copy.querySelectorAll<HTMLInputElement>('input[type=password]')) field.value = ''
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  return { copy, left, top, width, scroll: window.scrollY, theme: document.documentElement.dataset.theme }
}
