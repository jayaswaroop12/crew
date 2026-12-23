/**
 * False when the person asked their computer for less movement. Then nothing turns or slides: the new page or card
 * simply appears.
 */
export function mayMove() {
  return typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Keeps a number between two others. */
export const clamp = (x: number, low = 0, high = 1) => Math.max(low, Math.min(high, x))

/** The number between a and b: 0 gives a, 1 gives b, 0.5 the middle. */
export const mix = (a: number, b: number, part: number) => a + (b - a) * part

/** Slow, fast, slow: from 0 to 1. */
export function smooth(x: number) {
  const part = clamp(x)
  return part * part * (3 - 2 * part)
}

/** The shortest way in a circle of n places: from place 4 to place 0 of 5 it is one step forwards, not four back. */
export const wrap = (steps: number, n: number) => ((((steps + n / 2) % n) + n) % n) - n / 2

/** Puts the letters of a FlyingWord where they belong at this moment: away 1 is right of the screen, 0 in place, -1 left of the screen. */
export function moveWord(word: HTMLElement, away: number) {
  const seen = Math.abs(away) < 0.999
  word.style.visibility = seen ? '' : 'hidden'
  if (!seen) return
  const letters = Array.from(word.children) as HTMLElement[]
  letters.forEach((letter, i) => {
    const later = away > 0 ? i : letters.length - 1 - i // the letter that is further away comes later
    const x = clamp(away, -1, 1) * (105 + later * 22)
    letter.style.transform = away ? `translateX(${x}vw) rotate(${away * 24}deg)` : ''
  })
}
