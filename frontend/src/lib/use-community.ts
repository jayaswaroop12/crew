import { useOutletContext } from 'react-router'
import type { Community } from '@/lib/crew-api'

/** The community that CommunityLayout loaded for the current page. */
export const useCommunity = () => useOutletContext<Community>()
