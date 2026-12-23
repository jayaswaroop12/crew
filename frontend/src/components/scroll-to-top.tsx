import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/** A new page opens at its top. With "back" and "forward" the browser itself returns to the old place. */
export function ScrollToTop() {
  const { pathname } = useLocation()
  const kind = useNavigationType()
  const shown = useRef(pathname)
  useLayoutEffect(() => {
    if (shown.current !== pathname && kind !== 'POP') window.scrollTo(0, 0)
    shown.current = pathname
  }, [pathname, kind])
  return null
}
