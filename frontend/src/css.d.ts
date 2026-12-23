import 'react'

/** Lets a style contain our own CSS variables, such as { '--small': '20px' }. */
declare module 'react' {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined
  }
}
