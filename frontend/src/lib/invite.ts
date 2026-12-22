/** The link that friends open to join. */
export const inviteLink = (code: string) => `${window.location.origin}/join/${code}`

/** Accepts a code or a whole invite link, and returns the code. */
export function readInviteCode(text: string) {
  return text.trim().split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? ''
}
