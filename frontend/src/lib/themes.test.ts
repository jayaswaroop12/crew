import { expect, it } from 'vitest'
import { areaOf, themeOf } from '@/lib/themes'

it.each([
  ['/dashboard', 'home', 'sage'],
  ['/events', 'events', 'sage'],
  ['/communities/7/events/5/edit', 'events', 'sage'],
  ['/polls', 'polls', 'blue'],
  ['/communities/7/polls/new', 'polls', 'blue'],
  ['/expenses', 'bills', 'olive'],
  ['/communities/7/expenses/3', 'bills', 'olive'],
  ['/community', 'friends', 'rose'],
  ['/communities/7', 'friends', 'rose'],
  ['/communities/7/members', 'friends', 'rose'],
  ['/join/abc', 'friends', 'rose'],
  ['/notifications', undefined, 'rose'],
  ['/auth', undefined, 'sage'],
  ['/', undefined, 'sage'],
])('%s belongs to %s and is %s', (path, area, theme) => {
  expect(areaOf(path)).toBe(area)
  expect(themeOf(path)).toBe(theme)
})
