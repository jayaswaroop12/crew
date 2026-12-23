import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A big poster word whose letters can move one by one (see moveWord in lib/motion.ts). Only decoration, so screen readers skip it. */
export function FlyingWord({ word, className, ...props }: { word: string } & ComponentProps<'p'>) {
  return (
    <p
      aria-hidden="true"
      data-word
      className={cn('font-heading leading-[0.85] font-black whitespace-nowrap uppercase', className)}
      {...props}
    >
      {Array.from(word, (letter, i) => (
        <span key={i} className="inline-block whitespace-pre">
          {letter}
        </span>
      ))}
    </p>
  )
}
