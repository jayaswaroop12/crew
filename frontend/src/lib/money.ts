// Computers cannot store 0.1 exactly, so 0.1 + 0.2 is 0.30000000000000004. Whole paise are always exact.

/** "33.5" becomes 3350. Null if the text is not an amount with at most two decimals. */
export function toHundredths(text: string): number | null {
  const trimmed = text.trim()
  return /^\d{1,10}(\.\d{1,2})?$/.test(trimmed) ? Math.round(Number(trimmed) * 100) : null
}

export const sumMoney = (amounts: number[]) =>
  amounts.reduce((paise, amount) => paise + Math.round(amount * 100), 0) / 100
