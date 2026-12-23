/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { mountSpin } from '@/lib/crew-spin'
import { colours } from '@/lib/crew-spin-pictures'
import { shapes } from '@/lib/crew-spin-shapes'

const styles = readFileSync('src/index.css', 'utf8')

it('gives up without an error when the browser has no WebGL2', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const host = document.createElement('div')
  expect(mountSpin(host, { kind: 'friends', look: () => ({ at: 0, x: 0.5, y: 0.5, size: 1 }) })).toBeNull()
  expect(host).toBeEmptyDOMElement()
})

it.each(Object.entries(colours))('%s has the same colours in 3D and on the page', (theme, { background, shade, accent }) => {
  const block = styles.split(`[data-theme='${theme}'] {`)[1].split('}')[0]
  expect(block).toContain(`--color-background: ${background};`)
  expect(block).toContain(`--color-shade: ${shade};`)
  expect(block).toContain(`--color-primary: ${accent};`)
})

it.each(Object.entries(shapes))('the shape "%s" consists of complete triangles without broken numbers', (_, { corners }) => {
  expect(corners.length).toBeGreaterThan(0)
  expect(corners.length % 18).toBe(0) // 3 corners with 6 numbers each
  expect(corners.every(Number.isFinite)).toBe(true)
})
