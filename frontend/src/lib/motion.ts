/** True when the person asked their computer for less movement. Then nothing turns and no circle runs. */
export function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}
