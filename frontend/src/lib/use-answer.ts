import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { crewApi, keys, type CrewEvent, type RsvpStatus, type UpcomingEvent } from '@/lib/crew-api'
import { cheer } from '@/lib/stage'

/** Saves my answer to an event and shows it everywhere. */
export function useAnswer(communityId: number, eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (status: RsvpStatus) => crewApi.answer(communityId, eventId, status),
    onSuccess: (updated) => {
      cheer()
      // The backend returns the event with its new counts, so put it straight into the lists.
      queryClient.setQueryData<CrewEvent[]>(keys.events(communityId), (events) =>
        events?.map((old) => (old.id === updated.id ? updated : old)),
      )
      queryClient.setQueryData<UpcomingEvent[]>(keys.myEvents, (events) =>
        events?.map((old) => (old.id === updated.id ? { ...old, myRsvp: updated.myRsvp } : old)),
      )
      queryClient.setQueryData(keys.event(communityId, eventId), updated)
      void queryClient.invalidateQueries({ queryKey: keys.attendees(communityId, eventId) })
      void queryClient.invalidateQueries({ queryKey: keys.activity(communityId) })
      void queryClient.invalidateQueries({ queryKey: keys.myEvents })
    },
    onError: (error) => toast.error(error.message),
  })
}
