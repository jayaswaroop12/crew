import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

/** "You are owed ₹500" in green, "You owe ₹200" in red, or "Settled up". */
export function MyBalance({ balance, className }: { balance: number; className?: string }) {
  if (balance === 0) return <p className={cn('text-muted-foreground', className)}>Settled up</p>
  return (
    <p className={cn('font-semibold wrap-anywhere', balance > 0 ? 'text-success' : 'text-destructive', className)}>
      {balance > 0 ? 'You are owed' : 'You owe'} {formatMoney(Math.abs(balance))}
    </p>
  )
}
