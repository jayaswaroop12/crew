import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'

type ConfirmDialogProps = {
  open: boolean
  onClose: () => void
  title: string
  description: string
  confirmLabel: string
  onConfirm: () => void
  pending: boolean
  /** Red button, for actions that delete something. */
  danger?: boolean
}

/** Asks "are you sure?" before an action that is hard to undo. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { open, onClose, title, description, confirmLabel, onConfirm, pending, danger } = props
  return (
    <Dialog open={open} onOpenChange={onClose} title={title} description={description}>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          className={danger ? 'bg-destructive hover:bg-destructive/90' : undefined}
          disabled={pending}
          onClick={onConfirm}
        >
          {pending ? 'Please wait...' : confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
