export type Theme = 'sage' | 'blue' | 'olive' | 'rose'
export type Area = 'home' | 'events' | 'polls' | 'bills' | 'friends'

const areaThemes: Record<Area, Theme> = { home: 'sage', events: 'sage', polls: 'blue', bills: 'olive', friends: 'rose' }

/** Which menu item a page belongs to. A page of one community belongs to its topic: a poll to "Polls". */
export function areaOf(pathname: string): Area | undefined {
  const [first, , topic] = pathname.split('/').filter(Boolean)
  switch (first === 'communities' && topic !== undefined && topic !== 'members' ? topic : first) {
    case 'dashboard':
      return 'home'
    case 'events':
      return 'events'
    case 'polls':
      return 'polls'
    case 'expenses':
      return 'bills'
    case 'community':
    case 'communities':
    case 'join':
      return 'friends'
  }
}

/** The colours of a page. index.css has the values. */
export function themeOf(pathname: string): Theme {
  if (pathname.startsWith('/notifications')) return 'rose'
  const area = areaOf(pathname)
  return area ? areaThemes[area] : 'sage'
}
