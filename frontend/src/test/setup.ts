import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)

// How long a test waits for something to appear on the page. Each page is loaded when it is opened first.
configure({ asyncUtilTimeout: 5000 })

// The test browser (jsdom) lacks these, and the Select component needs them.
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.scrollIntoView ??= () => {}
// It cannot scroll, and would print an error for every page change.
window.scrollTo = () => {}
