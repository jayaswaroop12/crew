import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Tells tailwind-merge about our own token names, so it does not confuse sizes with colours.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['title', 'section', 'body', 'small'],
      radius: ['control', 'card', 'pill', 'hero'],
      shadow: ['card'],
    },
  },
})

/** Joins CSS classes; when two classes conflict, the last one wins. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** "Asha Rao" becomes "AR". */
export function initials(name: string) {
  const words = name.trim().split(/\s+/)
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]]
  return letters.map((word) => Array.from(word)[0] ?? '').join('').toUpperCase()
}
