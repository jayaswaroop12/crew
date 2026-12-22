import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { inviteLink } from '@/lib/invite'

export function CopyInviteButton({ code, label }: { code: string; label: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteLink(code))
      toast.success('Invite link copied')
    } catch {
      // The browser can refuse access to the clipboard, so show the link to copy by hand.
      toast.error(`Could not copy. The link is ${inviteLink(code)}`)
    }
  }
  return (
    <Button variant="outline" onClick={copy}>
      <Copy aria-hidden="true" />
      {label}
    </Button>
  )
}
