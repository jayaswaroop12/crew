import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router'
import { ColourWipe } from '@/components/colour-wipe'
import { themeOf } from '@/lib/themes'

/** Writes the theme of the open page on <html>, so that windows and lists above the page have its colours too. */
export function PageTheme() {
  const theme = themeOf(useLocation().pathname)
  // Before the browser draws the page, so that the old colour never flashes up
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  return <ColourWipe theme={theme} />
}
