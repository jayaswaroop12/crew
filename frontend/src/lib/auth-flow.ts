import { useLocation } from 'react-router'

/**
 * What the pages for visitors tell each other. It travels in the browser history and never in the URL,
 * because an email address in a URL would end up in log files.
 */
export type AuthFlowState = {
  from?: string // the page to open after logging in
  email?: string
  notice?: string // a green message for the Login tab
}

export function useAuthFlow(): AuthFlowState {
  return (useLocation().state as AuthFlowState | null) ?? {}
}
