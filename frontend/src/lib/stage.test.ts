import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cheer, joy, mainSlide, pageAt, rise, showArea, Stage } from '@/lib/stage'

// With less movement every slide is at once at its goal, so the tests need not wait
beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: true })))

afterEach(() => {
  showArea(0)
  rise.jump(0)
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

test('the friends stand in a circle, so the next one always comes the shortest way', () => {
  showArea(0)
  const home = mainSlide.goal
  showArea(4)
  expect(mainSlide.goal).toBe(home - 1)
  showArea(1)
  expect(mainSlide.goal).toBe(home + 1)
  expect(pageAt(-1)).toBe(4)
  expect(pageAt(5)).toBe(0)
})

test('a jump for joy ends where it started', () => {
  cheer()
  expect(joy.now).toBe(1)
})

test('the old page leaves as a copy, and is gone when the new page has arrived', () => {
  document.body.innerHTML = '<div id="root"><i data-word>AB</i><i data-panel></i><i data-photos></i><i data-page></i></div>'
  const stage = new Stage(document.getElementById('root')!)
  const photos = document.querySelector('[data-photos]')!
  const page = document.querySelector<HTMLElement>('[data-page]')!
  showArea(0)
  stage.show(mainSlide.goal, false)
  expect(page.style.transform).toBe('')

  const copy = document.createElement('div')
  stage.leave({ copy, left: 10, top: 20, width: 300, scroll: 0, theme: 'sage' })
  expect(photos).toContainElement(copy)
  stage.show(mainSlide.goal, true)
  expect(photos).toBeEmptyDOMElement()

  rise.jump(1)
  stage.draw()
  expect(document.querySelector<HTMLElement>('[data-panel]')).toHaveStyle({ visibility: 'visible' })
  expect(page.style.opacity).toBe('1')
})
