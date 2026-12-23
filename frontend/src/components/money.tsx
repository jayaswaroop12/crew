import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

/** An amount in rupees. Always in Figtree, because the poster font has no rupee sign. */
export function Money({ amount, className }: { amount: number; className?: string }) {
  return <span className={cn('font-sans font-bold', className)}>{formatMoney(amount)}</span>
}
