'use client'

import { useState, type ComponentPropsWithoutRef, type ElementType } from 'react'

type Props<C extends ElementType> = {
  value: number
  min?: number
  max?: number
  onChange: (n: number) => void
  /** Render through another input component (e.g. the shadcn `Input`). */
  as?: C
} & Omit<ComponentPropsWithoutRef<C>, 'value' | 'onChange' | 'min' | 'max' | 'as' | 'type'>

/**
 * A number box you can clear and retype. Clamping or defaulting on every
 * keystroke made an empty box snap back (so phones couldn't type at all) and
 * turned typing 45 over 20 into 90. Valid in-range values save as you type;
 * anything else is clamped on blur, and an empty box keeps the last value.
 */
export function NumberField<C extends ElementType = 'input'>({ value, min = 0, max = Infinity, onChange, as, ...rest }: Props<C>) {
  const [draft, setDraft] = useState<string | null>(null)
  const Comp: ElementType = as ?? 'input'
  return (
    <Comp
      {...rest}
      type="number"
      inputMode="numeric"
      min={min}
      max={Number.isFinite(max) ? max : undefined}
      value={draft ?? value}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
        setDraft(e.target.value)
        const n = parseInt(e.target.value, 10)
        if (n >= min && n <= max) onChange(n)
      }}
      onBlur={() => {
        if (draft === null) return
        const n = parseInt(draft, 10)
        onChange(Number.isNaN(n) ? value : Math.min(max, Math.max(min, n)))
        setDraft(null)
      }}
    />
  )
}
