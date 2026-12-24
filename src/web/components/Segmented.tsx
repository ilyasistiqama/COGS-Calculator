import { cx } from '../ui'

export function Segmented<T extends string | number | boolean>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
}: {
  value: T | null
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  ariaLabel: string
  className?: string
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cx('flex rounded-xl bg-sunken p-1', className)}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={String(o.value)}
            role="radio"
            aria-checked={on}
            className={cx(
              'h-9 flex-1 rounded-[9px] px-3 text-[0.82rem] whitespace-nowrap transition',
              on ? 'bg-surface font-semibold text-ink shadow-sm' : 'text-muted hover:text-ink',
            )}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
